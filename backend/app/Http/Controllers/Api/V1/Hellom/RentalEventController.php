<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Services\RentalSchedule as S;
use Carbon\CarbonImmutable as Time;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class RentalEventController extends RentalController
{
    private function occupied()
    {
        return DB::table('rental_entries')->where(function ($q) {
            $q->whereIn('status', ['review', 'confirmed', 'attended'])
                ->orWhere(fn ($q) => $q->where('status', 'waiting')->where('hold_until', '>', S::now()));
        });
    }

    private function listing(bool $admin)
    {
        $counts = $this->occupied()->selectRaw("event_id, count(*) AS taken, sum(case when status = 'review' then 1 else 0 end) AS reviews")->groupBy('event_id');
        $events = DB::table('rental_events as e')->leftJoinSub($counts, 'c', 'c.event_id', '=', 'e.id')
            ->select('e.*', 'c.taken', 'c.reviews')
            ->when(! $admin, fn ($q) => $q->where('e.state', '!=', 'draft')->where('e.starts', '>', S::now()))
            ->orderByRaw('case when e.starts > ? then 0 else 1 end', [S::now()])->orderBy('e.starts')->get();
        foreach ($events as $e) {
            $e->banner = $e->banner ? basename($e->banner) : null;
            $e->taken = (int) $e->taken;
            $e->past = $e->starts <= S::now()->toDateTimeString();
            if (! $admin) {
                unset($e->reviews);
            } else {
                $e->reviews = (int) $e->reviews;
            }
        }

        return $this->ok($events)->header('Cache-Control', 'private, no-store');
    }

    public function events()
    {
        return $this->listing(false);
    }

    public function manage()
    {
        return $this->listing(true);
    }

    public function banner(int $event)
    {
        $e = DB::table('rental_events')->where('id', $event)->where('state', '!=', 'draft')->firstOrFail();
        abort_unless($e->banner, 404);

        return response()->file(Storage::disk('local')->path($e->banner), ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'public, max-age=300']);
    }

    public function preview(int $event)
    {
        $e = DB::table('rental_events')->find($event);
        abort_unless($e?->banner, 404);

        return $this->ok(self::image($e->banner))->header('Cache-Control', 'private, no-store');
    }

    public function saveEvent(Request $request)
    {
        $d = $request->validate([
            'id' => 'sometimes|integer|min:1', 'version' => 'required_with:id|integer|min:1',
            'title' => 'required|string|max:120', 'location' => 'required|string|max:200', 'starts' => 'required|date_format:Y-m-d H:i',
            'description' => 'required|string|max:5000', 'rules' => 'nullable|string|max:5000', 'prizes' => 'nullable|string|max:3000',
            'capacity' => 'required|integer|between:1,10000', 'fee' => 'required|integer|between:0,10000000',
            'state' => 'required|in:draft,open,closed', 'remove_banner' => 'sometimes|boolean',
            'banner' => 'nullable|image|mimes:jpeg,png,webp|max:4096|dimensions:max_width=6000,max_height=6000',
        ]);

        return DB::transaction(function () use ($request, $d) {
            $settings = S::settings(true);
            $id = $d['id'] ?? null;
            $old = $id ? DB::table('rental_events')->where('id', $id)->firstOrFail() : null;
            abort_if($old && $d['version'] != $old->version, 409, 'Event sudah berubah. Buka ulang formulir.');
            $d['starts'] = Time::parse($d['starts'], S::TZ);
            if ($d['state'] === 'open') {
                abort_if($d['starts']->isPast(), 422, 'Jadwal harus setelah waktu sekarang.');
                abort_if($d['fee'] > 0 && ! $settings->qr, 422, 'Aktifkan QRIS rental sebelum membuka event berbayar.');
            }
            if ($old && ($taken = $this->occupied()->where('event_id', $id)->count())) {
                abort_if($d['state'] === 'draft' || $d['capacity'] < $taken, 409, 'Masih ada peserta aktif. Tutup pendaftaran atau sesuaikan kuota.');
                abort_if($d['fee'] != $old->fee, 409, 'Biaya tidak bisa diubah selama ada peserta aktif.');
            }
            $d['banner'] = ! empty($d['remove_banner']) ? null : $old?->banner;
            if ($request->hasFile('banner')) {
                $d['banner'] = $request->file('banner')->store('rental/events', 'local') ?: abort(500);
            }
            unset($d['id'],$d['remove_banner']);
            $d['updated_at'] = now();
            $d['version'] = ($old?->version ?? 0) + 1;
            if ($id) {
                DB::table('rental_events')->where('id', $id)->update($d);
            } else {
                $id = DB::table('rental_events')->insertGetId($d + ['created_at' => now()]);
            }
            $this->adminAudit($request, 'rental.event.save', 'rental_event', $id, Arr::only($d, ['state', 'capacity', 'fee', 'version']));

            return $this->ok(['id' => $id]);
        });
    }

    public function joinGuest(Request $request, int $event)
    {
        return $this->registerEvent($request, $event, null);
    }

    public function joinMember(Request $request, int $event)
    {
        return $this->registerEvent($request, $event, $request->user()->id);
    }

    private function registerEvent(Request $request, int $event, ?int $member)
    {
        $d = $request->validate(['name' => 'required|string|max:100', 'email' => 'nullable|email|max:180',
            'phone' => 'required|string|max:24', 'token' => 'required|string|size:64|alpha_num:ascii',
            'version' => 'required|integer', 'agree' => 'accepted']);
        $phone = preg_replace('/^0/', '62', preg_replace('/[\s+-]/', '', $d['phone']));
        abort_unless(preg_match('/^628\d{8,11}$/D', $phone), 422, 'Gunakan nomor HP Indonesia yang valid.');
        $hash = hash('sha256', $d['token']);

        return DB::transaction(function () use ($d, $event, $member, $phone, $hash) {
            $s = S::settings(true);
            $prev = DB::table('rental_entries')->where('token_hash', $hash)->first();
            if ($prev) {
                abort_unless($prev->event_id == $event && $prev->member_id == $member, 409);

                return $this->eventReceipt($prev, $member !== null);
            }
            $e = DB::table('rental_events')->where('id', $event)->where('state', 'open')->where('starts', '>', S::now())->first();
            abort_unless($e, 409, 'Pendaftaran sudah ditutup.');
            abort_if($e->version != $d['version'], 409, 'Detail event berubah. Muat ulang sebelum mendaftar.');
            $active = $this->occupied()->where('event_id', $event);
            abort_if((clone $active)->where(fn ($q) => $q->where('phone', $phone)->when($member, fn ($q) => $q->orWhere('member_id', $member)))->exists(), 409, 'Nomor HP atau akun sudah terdaftar. Gunakan tiket sebelumnya atau hubungi admin.');
            abort_if($active->count() >= $e->capacity, 409, 'Kuota sudah penuh.');
            abort_if($e->fee && ! $s->qr, 409, 'QRIS belum tersedia. Hubungi admin.');
            $id = DB::table('rental_entries')->insertGetId([
                'event_id' => $event, 'member_id' => $member, 'token_hash' => $hash, 'number' => 'EV-'.Str::upper(Str::random(10)),
                'name' => $d['name'], 'phone' => $phone, 'email' => $d['email'] ?? null, 'registered' => S::now(),
                'fee' => $e->fee, 'status' => $e->fee ? 'waiting' : 'confirmed',
                'hold_until' => $e->fee ? S::now()->addMinutes(30)->min(Time::parse($e->starts, S::TZ)) : null,
                'qr' => $e->fee ? $s->qr : null, 'merchant' => $e->fee ? $s->merchant : null,
            ]);

            return $this->eventReceipt(DB::table('rental_entries')->find($id), $member !== null);
        }, 3);
    }

    private function entryState(object $r): string
    {
        return $r->status === 'waiting' && $r->hold_until <= S::now()->toDateTimeString() ? 'expired' : $r->status;
    }

    private function eventReceipt(object $r, bool $memberLink = false)
    {
        $e = DB::table('rental_events')->find($r->event_id);
        $status = $this->entryState($r);
        $out = Arr::only((array) $r, ['number', 'fee', 'hold_until', 'merchant', 'note', 'registered']);
        if ($memberLink) {
            $out['entry_id'] = $r->id;
        }
        $out += Arr::only((array) $e, ['title', 'starts', 'location', 'rules', 'prizes']);
        $out['status'] = $status;
        $out['qr'] = $status === 'waiting' ? self::image($r->qr) : null;

        return $this->ok($out)->header('Cache-Control', 'private, no-store');
    }

    private function entry(Request $request)
    {
        $q = DB::table('rental_entries');
        if ($id = $request->route('entry')) {
            return $q->where('member_id', $request->user()->id)->where('id', $id)->firstOrFail();
        }
        $d = $request->validate(['token' => 'required|string|size:64|alpha_num:ascii']);

        return $q->where('token_hash', hash('sha256', $d['token']))->firstOrFail();
    }

    public function ticket(Request $request)
    {
        return $this->eventReceipt($this->entry($request));
    }

    public function reportEvent(Request $request)
    {
        $d = $request->validate(['reference' => 'required|string|min:4|max:100']);

        return DB::transaction(function () use ($request, $d) {
            S::settings(true);
            $r = $this->entry($request);
            if ($r->reported) {
                return $this->eventReceipt($r);
            }
            abort_unless($this->entryState($r) === 'waiting', 409, 'Batas bayar sudah lewat. Jika sudah bayar, hubungi admin dengan kode tiket.');
            DB::table('rental_entries')->where('id', $r->id)->update(['reference' => $d['reference'], 'reported' => S::now(), 'status' => 'review']);

            return $this->eventReceipt(DB::table('rental_entries')->find($r->id));
        }, 3);
    }

    public function mine(Request $request)
    {
        $rows = DB::table('rental_entries as r')->join('rental_events as e', 'r.event_id', '=', 'e.id')
            ->where('r.member_id', $request->user()->id)->orderByDesc('r.id')
            ->get(['r.id', 'r.event_id', 'r.number', 'r.status', 'r.hold_until', 'e.title', 'e.starts']);
        foreach ($rows as $r) {
            $r->status = $this->entryState($r);
        }

        return $this->ok($rows)->header('Cache-Control', 'private, no-store');
    }

    public function participants(Request $request, int $event)
    {
        $d = $request->validate(['q' => 'nullable|string|max:180', 'filter' => 'nullable|in:waiting,expired,confirmed,review,attended,cancelled,rejected,refunded', 'page' => 'sometimes|integer|min:1|max:100000']);
        $q = DB::table('rental_entries')->where('event_id', $event);
        if ($search = $d['q'] ?? null) {
            $like = '%'.strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $q->whereRaw("(name LIKE ? ESCAPE '!' OR number LIKE ? ESCAPE '!' OR phone LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!')", [$like, $like, $like, $like]);
        }
        if ($state = $d['filter'] ?? null) {
            if (in_array($state, ['expired', 'waiting'])) {
                $q->where('status', 'waiting')->where('hold_until', $state === 'waiting' ? '>' : '<=', S::now());
            } else {
                $q->where('status', $state);
            }
        }
        $page = $q->orderByRaw("case when status='review' then 0 else 1 end")->orderByDesc('id')->paginate(20, [
            'id', 'number', 'name', 'phone', 'email', 'registered', 'fee', 'status', 'hold_until', 'merchant', 'reference', 'reported', 'verified_ref', 'note',
        ]);
        foreach ($page as $r) {
            $r->status = $this->entryState($r);
        }

        $counts = $this->occupied()->where('event_id', $event)
            ->selectRaw("count(*) as taken, sum(case when status = 'review' then 1 else 0 end) as reviews")->first();

        return $this->ok(['items' => $page->items(), 'pages' => $page->lastPage(), 'total' => $page->total(),
            'taken' => (int) $counts->taken, 'reviews' => (int) $counts->reviews])->header('Cache-Control', 'private, no-store');
    }

    public function changeEntry(Request $request, int $entry)
    {
        $d = $request->validate(['action' => 'required|in:verify,reject,cancel,attend,refund',
            'reference' => ['required_if:action,verify', 'nullable', 'string', 'regex:/^[a-zA-Z0-9._-]{4,100}$/'],
            'note' => 'required_if:action,reject,cancel,refund|nullable|string|max:255']);

        return DB::transaction(function () use ($request, $d, $entry) {
            S::settings(true);
            $r = DB::table('rental_entries')->where('id', $entry)->firstOrFail();
            $state = $this->entryState($r);
            $action = $d['action'];
            $new = match (true) {
                $state === 'review' && $action === 'verify' => 'confirmed',
                $state === 'review' && $action === 'reject' => 'rejected',
                $state === 'confirmed' && $action === 'attend' => 'attended',
                $state === 'confirmed' && $r->fee > 0 && $action === 'refund' => 'refunded',
                ($state === 'waiting' || ($state === 'confirmed' && ! $r->fee)) && $action === 'cancel' => 'cancelled',
                default => abort(409, 'Status sudah berubah atau tindakan tidak sesuai. Perbarui daftar.'),
            };
            $changes = ['status' => $new];
            if ($action === 'verify') {
                $ref = Str::upper($d['reference']);
                abort_if(S::referenceUsed($ref), 409, 'Nomor transaksi sudah dipakai.');
                $changes['verified_ref'] = $ref;
            }
            if (in_array($action, ['reject', 'cancel', 'refund'])) {
                $changes['note'] = $d['note'];
            }
            DB::table('rental_entries')->where('id', $entry)->update($changes);
            $this->adminAudit($request, 'rental.event.'.$action, 'rental_entry', $entry, ['event_id' => $r->event_id, 'status' => $new]);

            return $this->ok(['status' => $new]);
        }, 3);
    }
}
