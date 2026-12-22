<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Services\RentalSchedule as S;
use Carbon\CarbonImmutable as Time;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RentalAdminController extends RentalController
{
    private function recipients()
    {
        return DB::table('users')->where('role', 'super_admin')->whereNotNull('email_verified_at');
    }

    public function dashboard(Request $request)
    {
        $d = $request->validate(['date' => 'nullable|date_format:Y-m-d', 'search' => 'nullable|string|max:30']);
        $day = Time::parse($d['date'] ?? 'today', S::TZ)->startOfDay();
        $s = S::settings();
        $units = S::units()->orderBy('id')->get();
        $orders = DB::table('rental_bookings')->whereIn('unit_id', $units->pluck('id'))->where(function ($q) use ($d, $day) {
            $q->where(fn ($q) => $q->where('starts', '<', $day->addDays(7))->where('ends', '>', $day))
                ->orWhereIn('status', ['review', 'conflict', 'playing']);
            if (! empty($d['search'])) {
                $q->orWhere('number', $d['search']);
            }
        })->orderBy('starts')->orderBy('reported')->get();
        $notices = DB::table('rental_notices')->whereIn('booking_id', $orders->pluck('id'))->get()->groupBy('booking_id');
        foreach ($orders as $b) {
            $b->status = S::status($b);
            $b->late = $b->status === 'playing' && $b->ends <= S::now()->toDateTimeString();
            if ($b->late) {
                $b->affected = DB::table('rental_bookings')->where('id', '!=', $b->id)
                    ->where(fn ($q) => $q->where('unit_id', $b->unit_id)
                        ->when($b->station, fn ($q) => $q->orWhere('station', $b->station)))
                    ->whereIn('status', ['confirmed', 'review', 'block'])->where('ends', '>', S::now())
                    ->orderBy('starts')->first(['number', 'starts']);
            }
            $b->overdue = in_array($b->status, ['review', 'conflict']) && $b->hold_until < S::now()->toDateTimeString();
            $b->notices = $notices->get($b->id, []);
            $b->proof = (bool) $b->proof;
            unset($b->token_hash,$b->qr);
        }
        $s->qr = $s->qr ? self::image($s->qr) : null;

        return $this->ok(['settings' => $s, 'units' => $units, 'bookings' => $orders, 'date' => $day->toDateString(),
            'rewards' => DB::table('rental_rewards')->orderBy('id')->get(),
            'recipients' => $this->recipients()->get(['id', 'email']), 'local' => app()->environment('local', 'testing'),
            'now' => S::now()->format(S::FORMAT)])->header('Cache-Control', 'private, no-store');
    }

    public function unit(Request $request)
    {
        $d = $request->validate(['id' => 'nullable|integer', 'code' => ['required', 'string', 'max:40', Rule::unique('rental_units')->ignore((int) $request->input('id'))],
            'name' => 'required|string|max:80', 'equipment' => 'required|string|max:255', 'station' => 'nullable|required_unless:hourly,0|string|max:60',
            'pads' => 'required|integer|min:1|max:8', 'hourly' => 'required|integer|min:0|max:10000000', 'daily' => 'required|integer|min:0|max:10000000',
            'deposit' => 'required|integer|min:0|max:100000000', 'active' => 'required|boolean', 'photo' => 'nullable|image|mimes:jpeg,png,webp|max:1536|dimensions:max_width=4096,max_height=4096']);
        abort_unless($d['hourly'] || $d['daily'], 422, 'Isi setidaknya satu tarif.');

        return DB::transaction(function () use ($d, $request) {
            S::settings(true);
            $id = $d['id'] ?? null;
            unset($d['id'],$d['photo']);
            $d['station'] = isset($d['station']) ? Str::upper(Str::squish($d['station'])) : null;
            if ($request->hasFile('photo')) {
                $d['photo'] = $request->file('photo')->store('rental/photos', 'local') ?: abort(500);
            }
            if ($id) {
                $unit = S::units()->where('id', $id)->firstOrFail();
                if ($unit->station !== $d['station'] || ! $d['active']) {
                    abort_if(S::busy()->contains('unit_id', $id), 409, 'Masih ada jadwal aktif. Pindahkan atau selesaikan terlebih dahulu.');
                }
                DB::table('rental_units')->where('id', $id)->update($d);
            } else {
                $id = DB::table('rental_units')->insertGetId($d);
            }
            $this->adminAudit($request, 'rental.unit', 'rental_unit', $id);

            return $this->ok(null);
        });
    }

    public function photo(int $id)
    {
        $unit = S::units()->where('id', $id)->firstOrFail();
        abort_unless($unit->photo, 404);

        return response()->file(\Illuminate\Support\Facades\Storage::disk('local')->path($unit->photo), ['X-Content-Type-Options' => 'nosniff']);
    }

    public function settings(Request $request)
    {
        $d = $request->validate(['opens' => 'required|integer|min:0|max:23', 'closes' => 'required|integer|gt:opens|max:24',
            'buffer' => 'required|integer|min:0|max:240', 'terms' => 'required|string|max:1500', 'holidays' => 'nullable|array|max:365',
            'holidays.*' => 'date_format:Y-m-d', 'recipient' => 'nullable|integer', 'notify_new' => 'required|boolean']);
        $d['holidays'] = implode(',', $d['holidays'] ?? []);
        if (! empty($d['recipient'])) {
            abort_unless($this->recipients()->where('id', $d['recipient'])->exists(), 422, 'Pilih Super Admin terverifikasi.');
        }
        DB::transaction(function () use ($request, $d) {
            S::settings(true);
            DB::table('rental_settings')->where('id', 1)->update($d);
            $this->adminAudit($request, 'rental.settings', 'rental_settings', 1, $d);
        });

        return $this->ok(null);
    }

    public function qr(Request $request)
    {
        $d = $request->validate(['password' => 'required|string', 'merchant' => 'required|string|max:100', 'verified' => 'accepted',
            'qr' => 'required|image|mimes:png,jpeg,webp|max:1536|dimensions:min_width=180,min_height=180,max_width=4096,max_height=4096']);
        abort_unless(Hash::check($d['password'], $request->user()->password), 403, 'Kata sandi tidak cocok.');
        DB::transaction(function () use ($request, $d) {
            S::settings(true);
            $values = ['qr' => $request->file('qr')->store('rental/qr', 'local') ?: abort(500), 'merchant' => $d['merchant']];
            DB::table('rental_settings')->where('id', 1)->update($values);
            $this->adminAudit($request, 'rental.qris', 'rental_settings', 1, $values);
        });

        return $this->ok(null);
    }

    public function proof(int $id)
    {
        $b = DB::table('rental_bookings')->where('id', $id)->firstOrFail();
        abort_unless($b->proof, 404);

        return $this->ok(self::image($b->proof))->header('Cache-Control', 'private, no-store');
    }

    public function block(Request $request)
    {
        $d = $request->validate(['unit_id' => 'required|integer', 'starts' => 'required|date_format:Y-m-d H:i', 'ends' => 'required|date_format:Y-m-d H:i|after:starts', 'note' => 'required|string|max:255']);

        return DB::transaction(function () use ($request, $d) {
            S::settings(true);
            $unit = S::units()->where('id', $d['unit_id'])->firstOrFail();
            $start = Time::parse($d['starts'], S::TZ);
            $end = Time::parse($d['ends'], S::TZ);
            abort_if($end->isPast() || ! S::free(S::busy(), $unit, null, $start, $end), 409, 'Blokir bentrok dengan jadwal aktif atau sudah lewat.');
            $id = DB::table('rental_bookings')->insertGetId($d + ['release_at' => $end, 'unit_name' => $unit->name, 'status' => 'block', 'payment' => 'none',
                'mode' => 'service', 'number' => 'SV-'.Str::upper(Str::random(10)), 'created_at' => now(), 'updated_at' => now(), 'demo' => $unit->demo]);
            $this->adminAudit($request, 'rental.block', 'rental_booking', $id, $d);

            return $this->ok(null);
        });
    }

    public function action(Request $request, int $id)
    {
        $d = $request->validate(['action' => 'required|in:verify,clarify,reject,refund,cancel,noshow,start,finish,extend,reschedule,deposit,recover',
            'reference' => ['nullable', 'required_if:action,verify', 'string', 'regex:/^[a-zA-Z0-9._-]{4,100}$/'],
            'note' => 'nullable|required_if:action,clarify,reject,cancel,refund,noshow|string|max:255',
            'add' => 'required_if:action,extend|integer|between:1,14',
            'unit_id' => 'required_if:action,reschedule|integer', 'starts' => 'required_if:action,reschedule|date_format:Y-m-d H:i']);

        return DB::transaction(function () use ($request, $id, $d) {
            $s = S::settings(true);
            $b = DB::table('rental_bookings')->where('id', $id)->lockForUpdate()->firstOrFail();
            $unit = S::units()->where('id', $b->unit_id)->firstOrFail();
            $status = S::status($b);
            $review = in_array($b->payment, ['reported', 'clarify']);
            $paid = in_array($b->payment, ['verified', 'cash', 'voucher']);
            $action = $d['action'];
            $now = S::now();
            $changes = [];
            $token = null;
            $check = fn ($valid) => abort_unless($valid, 409, 'Tindakan tidak sesuai status atau jadwal saat ini.');
            switch ($action) {
                case 'verify':
                    $check($review);
                    $ref = Str::upper($d['reference']);
                    abort_if(S::referenceUsed($ref), 409, 'Referensi transaksi sudah dipakai.');
                    $free = $unit->active && $b->ends > $now->toDateTimeString() && S::free(S::busy($id), $unit, $b->station, Time::parse($b->starts, S::TZ), Time::parse($b->release_at, S::TZ));
                    if ($status === 'conflict') {
                        $free = $free && $b->station === S::station($unit, $b->mode) && S::open($s, Time::parse($b->starts, S::TZ), Time::parse($b->ends, S::TZ), $b->mode);
                    }
                    $changes = ['verified_ref' => $ref, 'payment' => 'verified', 'status' => $free ? 'confirmed' : 'conflict'];
                    if ($b->email) {
                        S::notify($id, 'customer_verified');
                    }
                    break;
                case 'clarify':
                    $check($review);
                    $changes = ['payment' => 'clarify', 'note' => $d['note']];
                    break;
                case 'reject':
                    $check($review);
                    $changes = ['payment' => 'rejected', 'status' => 'cancelled', 'note' => $d['note']];
                    break;
                case 'refund':
                    $check($paid && $b->payment !== 'voucher' && in_array($status, ['conflict', 'confirmed', 'cancelled', 'noshow']));
                    $changes = ['payment' => 'refunded', 'status' => 'cancelled', 'note' => $d['note'], 'deposit_returned' => true];
                    break;
                case 'cancel':
                case 'noshow':
                    $check(in_array($status, ['confirmed', 'held', 'block']) && ($action !== 'noshow' || ($status === 'confirmed' && $b->starts <= $now->toDateTimeString())));
                    $changes = ['status' => $action === 'cancel' ? 'cancelled' : 'noshow', 'note' => $d['note']];
                    break;
                case 'start':
                    $check($status === 'confirmed' && $paid && $b->starts <= $now->toDateTimeString() && $b->ends > $now->toDateTimeString());
                    $check(S::free(S::busy($id), $unit, $b->station, $now, Time::parse($b->release_at, S::TZ)));
                    $changes = ['status' => 'playing'];
                    break;
                case 'finish':
                    $check($status === 'playing');
                    $changes = ['status' => 'returned', 'returned' => $now, 'release_at' => $now->addMinutes($s->buffer)];
                    break;
                case 'deposit':
                    $check($paid && $b->deposit > 0 && ! $b->deposit_returned && in_array($status, ['returned', 'cancelled', 'noshow']));
                    $changes = ['deposit_returned' => true];
                    break;
                case 'extend':
                    $check(in_array($status, ['confirmed', 'playing']) && $b->duration + $d['add'] <= 60);
                    $end = S::end(Time::parse($b->ends, S::TZ), $b->mode, $d['add']);
                    $release = $end->addMinutes($s->buffer);
                    $check($end->isFuture() && S::free(S::busy($id), $unit, $b->station, Time::parse($b->starts, S::TZ), $release));
                    $changes = ['ends' => $end, 'release_at' => $release, 'duration' => $b->duration + $d['add'], 'extra' => $b->extra + $d['add'] * $b->rate];
                    break;
                case 'reschedule':
                    $check($paid && in_array($status, ['confirmed', 'conflict']));
                    $unit = S::units()->where('active', true)->where('id', $d['unit_id'])->firstOrFail();
                    $start = S::start($d);
                    $end = S::end($start, $b->mode, $b->duration)->addMinutes($b->gift_minutes);
                    $release = $end->addMinutes($s->buffer);
                    $station = S::station($unit, $b->mode);
                    $check($unit->demo == $b->demo && S::quote($unit, $b->mode, 1)['rate'] && S::open($s, $start, $end, $b->mode) && S::free(S::busy($id), $unit, $station, $start, $release));
                    $changes = ['starts' => $start, 'ends' => $end, 'release_at' => $release, 'station' => $station, 'unit_id' => $unit->id, 'unit_name' => $unit->name, 'status' => 'confirmed'];
                    break;
                case 'recover':
                    $check($b->mode !== 'service');
                    $token = Str::random(64);
                    $changes = ['token_hash' => hash('sha256', $token)];
                    break;
            }
            DB::table('rental_bookings')->where('id', $id)->update($changes + ['updated_at' => now()]);
            $this->adminAudit($request, 'rental.'.$action, 'rental_booking', $id, Arr::except($changes, ['token_hash']));

            return $this->ok(['token' => $token])->header('Cache-Control', 'private, no-store');
        }, 3);
    }
}
