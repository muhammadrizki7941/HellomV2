<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Services\Invitation as I;
use App\Services\RentalSchedule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class InvitationController extends BaseApiController
{
    // Local review renders only. Never expose the reference library through this endpoint.
    public function motion(Request $r, string $design, string $file)
    {
        abort_unless(app()->environment('local', 'testing') && in_array($r->ip(), ['127.0.0.1', '::1'], true), 404);
        $path = Storage::disk('local')->path('invites/'.$design.'/'.$file);
        abort_unless(is_file($path), 404);

        return response()->file($path, [
            'Content-Type' => $file === 'journey.mp4' ? 'video/mp4' : 'image/webp',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=0, must-revalidate',
        ])->setPrivate();
    }

    private function result($data)
    {
        return $this->ok($data)->header('Cache-Control', 'private, no-store');
    }

    public function catalog(Request $r)
    {
        $admin = I::admin($r);
        $themes = I::table('themes')->when(! $admin, fn ($q) => $q->where('active', true))->orderBy('id')->get();
        foreach ($themes as $t) {
            if (! empty($t->soundtrack)) {
                $t->soundtrack_url = I::mediaUrl($t->soundtrack);
            }
            if ($t->cover) {
                $t->cover_url = I::mediaUrl($t->cover);
            }
        }
        $tracks = [];
        $items = [];
        if ($admin) {
            $tracks = I::table('media')->where('type', 'soundtrack')->whereNull('project_id')
                ->whereColumn('bytes', 'received')->orderByDesc('id')->get(['key', 'name']);
            foreach ($tracks as $track) {
                $track->url = I::mediaUrl($track->key);
            }
            $items = I::table('media')->where('type', 'reference')->whereColumn('bytes', 'received')->orderByDesc('id')->get(['id', 'key', 'name', 'notes', 'bytes']);
            foreach ($items as $m) {
                $m->url = I::mediaUrl($m->key);
            }
        }

        return $this->result(['themes' => $themes, 'references' => $items, 'tracks' => $tracks, 'demo' => app()->environment('local', 'testing')]);
    }

    public function theme(Request $r)
    {
        $d = $r->validate(['id' => 'nullable|integer', 'version' => 'required_with:id|integer',
            'name' => 'required|string|max:80', 'description' => 'required|string|max:240',
            'design' => 'required|in:seal,sky,meadow,heritage,palace', 'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'font' => 'required|in:script,serif', 'price' => 'required|integer|between:1000,100000000',
            'assistance' => 'required|integer|between:0,100000000', 'days' => 'required|integer|between:1,3650',
            'active' => 'required|boolean', 'sections' => 'required|array|min:2|max:7',
            'sections.*' => 'required|distinct|in:quote,couple,events,story,gallery,gift,rsvp',
            'soundtrack' => 'nullable|string|size:40', 'cover' => 'nullable|string|size:40']);
        abort_unless(in_array('couple', $d['sections']) && in_array('events', $d['sections']), 422, 'Bagian pasangan dan acara wajib ada.');
        if (! empty($d['cover'])) {
            abort_unless(I::table('media')->where('type', 'cover')->where('key', $d['cover'])->whereColumn('bytes', 'received')->exists(), 422);
        }
        if (! empty($d['soundtrack'])) {
            abort_unless(I::table('media')->whereNull('project_id')->where('type', 'soundtrack')
                ->where('key', $d['soundtrack'])->whereColumn('bytes', 'received')->exists(), 422, 'Lagu tema tidak tersedia.');
        }
        $d['sections'] = implode(',', $d['sections']);
        $d['updated_at'] = now();
        $id = $d['id'] ?? null;
        unset($d['id']);
        if ($id) {
            $version = $d['version']++;
            abort_unless(I::table('themes')->where('id', $id)->where('version', $version)->update($d), 409, 'Tema telah berubah. Muat ulang.');
        } else {
            unset($d['version']);
            $id = I::table('themes')->insertGetId($d + ['slug' => (Str::slug($d['name']) ?: 'tema').'-'.Str::lower(Str::random(6)), 'created_at' => now()]);
        }
        $this->adminAudit($r, 'invitation.theme', 'theme', $id, $d);

        return $this->result(['id' => $id]);
    }

    public function notes(Request $r, int $id)
    {
        $d = $r->validate(['notes' => 'nullable|string|max:2500']);
        I::table('media')->where('type', 'reference')->where('id', $id)->update($d);
        $this->adminAudit($r, 'invitation.notes', 'reference', $id);

        return $this->result(null);
    }

    public function order(Request $r)
    {
        $admin = I::admin($r);
        $d = $r->validate(['slug' => 'required|string|max:150', 'version' => 'required|integer', 'request_key' => 'required|uuid',
            'assisted' => 'required|boolean', 'bride' => 'required|string|max:80', 'groom' => 'required|string|max:80',
            'contact' => 'nullable|required_if:assisted,true|string|max:100', 'instructions' => 'nullable|string|max:1500',
            'date' => 'nullable|date_format:Y-m-d', 'venue' => 'nullable|string|max:240',
            'account' => $admin ? 'required|email|exists:users,email' : 'prohibited']);
        $owner = $admin ? DB::table('users')->where('email', $d['account'])->value('id') : $r->user()->id;
        abort_if($admin && ! $d['assisted'], 422);
        $theme = I::table('themes')->where('active', 1)->where('slug', $d['slug'])->firstOrFail();
        $id = DB::transaction(function () use ($r, $d, $owner, $theme, $admin) {
            $s = RentalSchedule::settings(true);
            $old = DB::table('invite_orders')->where('request_key', $d['request_key'])->first();
            if ($old) {
                abort_unless($old->owner == $owner, 409);

                return $old->id;
            }
            abort_if($theme->version != $d['version'], 409, 'Harga atau tema sudah berubah. Muat ulang katalog.');
            $demo = app()->environment('local', 'testing') && ! $s->qr;
            abort_unless($demo || $s->qr, 409, 'QRIS belum aktif.');
            $brief = collect($d)->only(['bride', 'groom', 'contact', 'instructions', 'venue', 'date'])->filter()->all();
            $id = DB::table('invite_orders')->insertGetId([
                'owner' => $owner, 'number' => 'INV-'.Str::upper(Str::random(12)), 'state' => 'pending', 'assisted' => $d['assisted'],
                'request_key' => $d['request_key'], 'theme' => json_encode($theme), 'total' => $theme->price + ($d['assisted'] ? $theme->assistance : 0),
                'qr' => $s->qr, 'merchant' => $s->merchant, 'demo' => $demo, 'brief' => json_encode($brief), 'created_at' => now(), 'updated_at' => now(),
            ]);
            if ($admin) {
                $this->adminAudit($r, 'invitation.assist', 'invite_order', $id);
            }

            return $id;
        });

        return $this->result(['id' => $id]);
    }

    public function orders(Request $r)
    {
        $admin = I::admin($r);
        $rows = DB::table('invite_orders as o')->join('users as u', 'u.id', '=', 'o.owner')->select('o.*', 'u.email as account')
            ->when(! $admin, fn ($q) => $q->where('o.owner', $r->user()->id))
            ->when(! app()->environment('local', 'testing'), fn ($q) => $q->where('o.demo', false))
            ->orderByDesc('o.id')->get();
        foreach ($rows as $o) {
            unset($o->qr,$o->request_key);
            $o->theme = json_decode($o->theme);
            $o->brief = json_decode($o->brief);
            if ($admin && ! $o->assisted) {
                unset($o->brief);
            }
        }

        return $this->result($rows);
    }

    public function qr(Request $r, int $id)
    {
        $o = I::order($r, $id);
        abort_unless($o->state === 'pending' && $o->qr, 404);
        $disk = Storage::disk('local');

        return $this->result('data:'.$disk->mimeType($o->qr).';base64,'.base64_encode($disk->get($o->qr)));
    }

    public function payment(Request $r, int $id)
    {
        $admin = I::admin($r);
        $d = $r->validate(['action' => ['required', Rule::in($admin ? ['verify', 'reject', 'retry'] : ['report', 'simulate'])],
            'reference' => ['nullable', 'required_if:action,verify', 'string', 'max:100', 'regex:/^[a-zA-Z0-9_.-]{4,100}$/'],
            'note' => 'nullable|required_if:action,reject|string|max:240']);
        $activate = DB::transaction(function () use ($d, $admin, $r, $id) {
            RentalSchedule::settings(true);
            $o = I::order($r, $id);
            if ($o->state === 'active') {
                return false;
            }
            if ($o->state === 'paid') {
                return true;
            }
            $action = $d['action'];
            $changes = [];
            if ($action === 'report') {
                if ($o->state === 'reported') {
                    return false;
                }
                abort_unless($o->state === 'pending', 409);
                $changes = ['state' => 'reported', 'reported_ref' => $d['reference'] ?? null];
            } elseif ($action === 'reject') {
                abort_unless($o->state === 'reported', 409);
                $changes = ['state' => 'pending', 'note' => $d['note']];
            } else {
                if ($action === 'simulate') {
                    abort_unless($o->demo && app()->environment('local', 'testing'), 403);
                    $ref = 'DEMO-'.$o->number;
                } else {
                    abort_unless($admin && $action === 'verify' && $o->state === 'reported', 409);
                    $ref = Str::upper($d['reference']);
                }
                abort_if(\App\Services\RentalSchedule::referenceUsed($ref), 409, 'Nomor transaksi sudah terpakai.');
                $changes = ['state' => 'paid', 'paid_at' => now(), 'verified_ref' => $ref];
            }
            DB::table('invite_orders')->where('id', $id)->update($changes + ['updated_at' => now()]);
            if ($admin) {
                $this->adminAudit($r, 'invitation.'.$action, 'invite_order', $id, $changes);
            }

            return $changes['state'] === 'paid';
        });
        if ($activate) {
            try {
                I::provision($id);
            } catch (\Throwable $e) {
                report($e);

                return $this->result(['state' => 'paid']);
            }
        }

        return $this->result(['state' => I::order($r, $id)->state]);
    }

    public function upload(Request $r)
    {
        $d = $r->validate(['type' => 'required|in:reference,cover,photo,music,soundtrack', 'order' => 'nullable|integer', 'name' => 'required|string|max:180',
            'key' => 'nullable|string|size:40', 'bytes' => 'required|integer|min:1', 'offset' => 'required|integer|min:0', 'part' => 'required|file|max:1024']);
        $type = $d['type'];
        if (in_array($type, ['reference', 'cover', 'soundtrack'])) {
            abort_unless(I::admin($r), 403);
            $pid = null;
        } else {
            $pid = I::project($r, (int) ($d['order'] ?? 0))->id;
        }
        $max = match ($type) {
            'reference' => 128, 'music', 'soundtrack' => 12, default => 5
        };
        abort_if($d['bytes'] > $max * 1048576, 422, "Maksimal $max MB.");

        return I::db()->transaction(function () use ($d, $r, $pid, $type) {
            $disk = Storage::disk('local');
            $disk->makeDirectory('invites');
            $uid = $r->user()->id;
            $key = $d['key'] ?? Str::random(40);
            if (empty($d['key'])) {
                abort_unless($d['offset'] == 0, 422);
                if ($pid) {
                    I::table('projects')->where('id', $pid)->lockForUpdate()->firstOrFail();
                    $used = I::table('media')->where('project_id', $pid)->sum('bytes');
                    abort_if($used + $d['bytes'] > 200 * 1048576, 422, 'Kuota media 200 MB terlampaui.');
                }
                I::table('media')->insert(['key' => $key, 'creator' => $uid, 'project_id' => $pid, 'type' => $type, 'name' => $d['name'], 'bytes' => $d['bytes'], 'created_at' => now(), 'updated_at' => now()]);
            }
            $m = I::table('media')->where('key', $key)->where('creator', $uid)->where('type', $type)->where('project_id', $pid)->lockForUpdate()->firstOrFail();
            abort_unless($m->bytes == $d['bytes'] && $m->received == $d['offset'] && $m->received < $m->bytes, 409);
            $part = $r->file('part');
            $count = $part->getSize();
            $n = $m->received + $count;
            abort_if(! $count || $n > $m->bytes, 422);
            $path = $disk->path('invites/'.$key);
            $out = fopen($path, $m->received ? 'r+b' : 'wb');
            try {
                abort_unless(fseek($out, $m->received) === 0 && fwrite($out, $part->get()) === $count && ftruncate($out, $n), 500);
            } finally {
                fclose($out);
            }
            if ($n == $m->bytes) {
                $mime = mime_content_type($path);
                $valid = match ($type) {
                    'reference' => in_array($mime, ['video/mp4', 'video/quicktime', 'video/webm']),
                    'music', 'soundtrack' => in_array($mime, ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/ogg']),
                    default => in_array($mime, ['image/jpeg', 'image/png', 'image/webp']) && ($info = @getimagesize($path)) && $info[0] * $info[1] <= 30000000,
                };
                if (! $valid) {
                    $disk->delete('invites/'.$key);
                    I::table('media')->where('id', $m->id)->delete();

                    return $this->fail('Format media tidak didukung atau resolusi terlalu besar.', null, 422);
                }
            }
            I::table('media')->where('id', $m->id)->update(['received' => $n, 'updated_at' => now()]);

            return $this->result(['key' => $key, 'received' => $n, 'url' => $n == $m->bytes ? I::mediaUrl($key) : null]);
        });
    }

    public function media(Request $r, string $key)
    {
        abort_unless($r->hasValidSignature(false), 404);
        $m = I::table('media')->where('key', $key)->whereColumn('received', 'bytes')->firstOrFail();
        $path = Storage::disk('local')->path('invites/'.$m->key);
        if ($m->type === 'reference' && is_file($path.'.preview.mp4')) {
            $path .= '.preview.mp4';
        }
        abort_unless(is_file($path), 404);

        return response()->file($path, ['X-Content-Type-Options' => 'nosniff', 'Content-Type' => mime_content_type($path), 'Cache-Control' => 'private, no-store'])->setPrivate();
    }
}
