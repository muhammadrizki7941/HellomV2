<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Jobs\ProcessWccVideo;
use App\Models\WccVideo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;

class WccController extends BaseApiController
{
    private function item(WccVideo $video, bool $admin = false): array
    {
        $data = $video->only(['slug', 'title', 'collection', 'description', 'sort_order', 'is_featured', 'is_demo', 'duration_ms', 'cover_ms']);
        $data['media'] = [];
        if (in_array($video->status, ['ready', 'published', 'archived'], true)) {
            foreach (['poster', 'preview', 'play', 'lite'] as $kind) {
                $params = ['slug' => $video->slug, 'kind' => $kind, 'v' => $video->cover_ms];
                $data['media'][$kind] = $admin
                    ? URL::temporarySignedRoute('api.v1.hellom.wcc.media', now()->addMinutes(60), $params, false)
                    : route('api.v1.hellom.wcc.media', $params, false);
            }
        }

        return $admin ? $data + $video->only(['id', 'status', 'consent', 'bytes', 'received', 'error']) : $data;
    }

    public function gallery(Request $request)
    {
        $request->validate(['collection' => 'nullable|string|max:80', 'cursor' => 'nullable|string|max:1024', 'work' => 'nullable|string|max:180']);
        $query = WccVideo::visible();
        $collections = (clone $query)->distinct()->orderBy('collection')->pluck('collection');
        $work = $request->filled('work') ? (clone $query)->where('slug', $request->work)->first() : null;
        $page = $query->when($request->filled('collection'), fn ($q) => $q->where('collection', $request->collection))
            ->orderByDesc('is_featured')->orderBy('sort_order')->orderByDesc('id')->cursorPaginate(12);

        return $this->ok([
            'items' => array_map(fn ($v) => $this->item($v), $page->items()),
            'next' => $page->nextCursor()?->encode(), 'collections' => $collections, 'work' => $work ? $this->item($work) : null,
        ])->header('Cache-Control', 'no-store');
    }

    public function media(Request $request, string $slug, string $kind)
    {
        $names = ['poster' => 'poster.webp', 'preview' => 'preview.mp4', 'play' => 'play.mp4', 'lite' => 'lite.mp4'];
        abort_unless(isset($names[$kind]), 404);
        $video = WccVideo::where('slug', $slug)
            ->when(! $request->hasValidSignature(false), fn ($q) => $q->visible())
            ->whereIn('status', ['published', 'archived', 'ready'])->firstOrFail();
        $path = $video->path($names[$kind]);
        abort_unless(is_file($path), 404);

        return response()->file($path, [
            'Content-Type' => $kind === 'poster' ? 'image/webp' : 'video/mp4',
            'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store',
        ])->setPrivate();
    }

    public function index(Request $request)
    {
        $request->validate(['search' => 'nullable|string|max:120', 'page' => 'nullable|integer|min:1']);
        $page = WccVideo::query()->when($request->filled('search'), fn ($q) => $q->where('title', 'like', '%'.$request->search.'%'))
            ->orderBy('is_demo')->orderByDesc('id')->paginate(24);

        return $this->ok([
            'items' => array_map(fn ($v) => $this->item($v, true), $page->items()),
            'pages' => $page->lastPage(), 'collections' => WccVideo::distinct()->orderBy('collection')->pluck('collection'),
            'max' => config('wcc.max_bytes'), 'chunk' => config('wcc.chunk_bytes'),
        ])->header('Cache-Control', 'no-store');
    }

    public function start(Request $request)
    {
        $data = $request->validate(['title' => 'required|string|max:120', 'collection' => 'required|string|max:80',
            'bytes' => 'required|integer|min:1|max:'.config('wcc.max_bytes')]);
        $video = WccVideo::create($data + ['created_by' => $request->user()->id]);
        $this->adminAudit($request, 'wcc.upload_started', 'wcc_video', $video->id);

        return $this->ok($this->item($video->refresh(), true), 'Draf dibuat', 201);
    }

    public function chunk(Request $request, int $id)
    {
        $request->validate(['offset' => 'required|integer|min:0', 'part' => 'required|file|max:'.(config('wcc.chunk_bytes') / 1024)]);

        return DB::transaction(function () use ($request, $id) {
            $video = WccVideo::lockForUpdate()->findOrFail($id);
            abort_unless($video->created_by == $request->user()->id, 403);
            if ($video->status !== 'uploading' || $request->integer('offset') !== $video->received) {
                return $this->ok($this->item($video, true));
            }
            $part = $request->file('part');
            $length = $part->getSize();
            abort_unless($length && $video->received + $length <= $video->bytes, 422);
            $disk = Storage::disk('local');
            if (! $video->received) {
                $disk->makeDirectory($video->directory());
            }
            $out = fopen($video->path('original'), $video->received ? 'r+b' : 'wb');
            try {
                // Rewriting the same offset is safe if a previous DB commit failed.
                if (fstat($out)['size'] < $video->received || fseek($out, $video->received) !== 0 ||
                    fwrite($out, $part->get()) !== $length || ! ftruncate($out, $video->received + $length)) {
                    throw new \RuntimeException('Gagal menyimpan bagian video.');
                }
            } finally {
                fclose($out);
            }
            $video->received += $length;
            if ($video->received === $video->bytes) {
                $video->status = 'processing';
                ProcessWccVideo::dispatch($video->id);
            }
            $video->save();

            return $this->ok($this->item($video, true));
        });
    }

    public function update(Request $request, int $id)
    {
        $data = $request->validate([
            'title' => 'required|string|max:120', 'collection' => 'required|string|max:80',
            'description' => 'nullable|string|max:1500', 'is_featured' => 'required|boolean',
            'sort_order' => 'required|integer|min:0|max:99999', 'consent' => 'required|boolean',
            'status' => ['required', Rule::in(['ready', 'published', 'archived'])],
            'cover_ms' => 'required|integer|min:0',
        ]);

        return DB::transaction(function () use ($request, $id, $data) {
            $video = WccVideo::lockForUpdate()->findOrFail($id);
            if (! in_array($video->status, ['ready', 'published', 'archived'], true)) {
                return $this->fail('Video belum siap.', null, 409);
            }
            if ($data['status'] === 'published' && ! $data['consent']) {
                return $this->fail('Izin klien diperlukan sebelum terbit.', null, 422);
            }
            if ($data['cover_ms'] != $video->cover_ms) {
                if ($data['cover_ms'] > $video->duration_ms - 150) {
                    return $this->fail('Pilih waktu sampul sebelum akhir video.', null, 422);
                }
                (new ProcessWccVideo($id))->cover($video, (int) $data['cover_ms']);
            }
            $video->update($data);
            $this->adminAudit($request, 'wcc.updated', 'wcc_video', $id, $video->only(['status', 'consent', 'is_featured', 'sort_order']));

            return $this->ok($this->item($video, true));
        });
    }

    public function retry(Request $request, int $id)
    {
        return DB::transaction(function () use ($request, $id) {
            $video = WccVideo::lockForUpdate()->findOrFail($id);
            if ($video->status !== 'failed') {
                return $this->fail('Hanya pemrosesan gagal yang bisa diulang.', null, 409);
            }
            $video->update(['status' => 'processing', 'error' => null]);
            ProcessWccVideo::dispatch($id);
            $this->adminAudit($request, 'wcc.retry', 'wcc_video', $id);

            return $this->ok(null);
        });
    }

    public function discard(Request $request, int $id)
    {
        return DB::transaction(function () use ($request, $id) {
            $video = WccVideo::lockForUpdate()->findOrFail($id);
            if (! in_array($video->status, ['uploading', 'failed'], true)) {
                return $this->fail('Gunakan arsip untuk video yang sudah selesai.', null, 409);
            }
            $this->adminAudit($request, 'wcc.discarded', 'wcc_video', $id);
            $video->delete();
            DB::afterCommit(fn () => Storage::disk('local')->deleteDirectory($video->directory()));

            return $this->ok(null);
        });
    }
}
