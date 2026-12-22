<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Services\RentalRewards as R;
use App\Services\RentalSchedule as S;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class RentalController extends BaseApiController
{
    public function availability(Request $request)
    {
        $d = $request->validate(['starts' => 'nullable|date_format:Y-m-d H:i', 'voucher_id' => 'nullable|integer|min:1'] + S::RULES);
        $voucher = R::voucher($d, $request->user()?->id);
        $bonus = $voucher?->minutes ?? 0;
        $s = S::settings();
        $mode = $d['mode'];
        $duration = $voucher?->kind === 'free' ? 0 : (int) $d['duration'];
        $start = empty($d['starts']) ? S::first($s, $mode, $duration, $bonus) : S::start($d);
        $end = S::end($start, $mode, $duration)->addMinutes($bonus);
        $busy = S::busy();
        $units = S::units()->where('active', true)->where($mode === 'home' ? 'daily' : 'hourly', '>', 0)->orderBy('id')->get();
        $units = $units->map(function ($unit) use ($mode, $duration, $start, $s, $busy, $bonus, $voucher) {
            $station = S::station($unit, $mode);
            $available = function ($time) use ($unit, $mode, $duration, $s, $busy, $station, $bonus) {
                $end = S::end($time, $mode, $duration)->addMinutes($bonus);

                return S::open($s, $time, $end, $mode) && S::free($busy, $unit, $station, $time, $end->addMinutes($s->buffer));
            };
            $free = $available($start);
            $alternatives = [];
            if (! $free) {
                for ($i = 1; $i <= 168 && count($alternatives) < 3; $i++) {
                    $time = $start->addHours($i);
                    if ($available($time)) {
                        $alternatives[] = $time->format(S::FORMAT);
                    }
                }
            }

            return Arr::only((array) $unit, ['id', 'name', 'pads', 'equipment', 'demo']) + R::quote($unit, $mode, $duration, $voucher) + [
                'photo' => $unit->photo ? basename($unit->photo) : null,
                'station' => $station, 'available' => $free, 'alternatives' => $alternatives,
            ];
        });

        return $this->ok(['units' => $units, 'starts' => $start->format(S::FORMAT), 'ends' => $end->format(S::FORMAT),
            'opens' => $s->opens, 'closes' => $s->closes, 'terms' => $s->terms, 'today' => S::now()->toDateString(),
            'payment_ready' => (bool) $s->qr, 'now' => S::now()->format(S::FORMAT)])->header('Cache-Control', 'no-store');
    }

    public function create(Request $request)
    {
        return $this->reserve($request, false);
    }

    public function walkin(Request $request)
    {
        return $this->reserve($request, true);
    }

    public function member(Request $request)
    {
        return $this->reserve($request, false, $request->user()->id);
    }

    private function reserve(Request $request, bool $admin, ?int $member = null)
    {
        $d = $request->validate(['duration' => $member ? 'required|integer|between:0,14' : S::RULES['duration']] + S::RULES + [
            'voucher_id' => $member ? 'nullable|integer|min:1' : 'prohibited',
            'member_email' => $admin ? 'nullable|email|max:255' : 'prohibited',
            'unit_id' => 'required|integer', 'name' => 'required|string|max:100', 'email' => 'nullable|email|max:180',
            'phone' => ['required', 'string', 'max:25', 'regex:/^(\+62|0)8[0-9 -]+$/'],
            'token' => 'required|string|size:64|alpha_num:ascii', 'total' => 'required|integer', 'agree' => 'accepted',
        ]);
        $phone = preg_replace('/^0/', '62', preg_replace('/\D/', '', $d['phone']));
        abort_unless(preg_match('/^628\d{8,11}$/', $phone), 422, 'Nomor HP tidak valid. Gunakan 08 atau +628.');
        $hash = hash('sha256', $d['token']);

        return DB::transaction(function () use ($d, $admin, $request, $phone, $hash, $member) {
            $s = S::settings(true);
            if ($admin && ! empty($d['member_email'])) {
                $member = DB::table('users')->where('email', strtolower($d['member_email']))->value('id');
                abort_unless($member, 422, 'Email akun member tidak ditemukan.');
            }
            $existing = DB::table('rental_bookings')->where('token_hash', $hash)->first();
            if ($existing) {
                abort_unless($existing->member_id == $member, 409);

                return $this->receipt($existing);
            }
            $unit = S::units()->where('active', true)->where('id', $d['unit_id'])->lockForUpdate()->firstOrFail();
            $mode = $d['mode'];
            $voucher = R::voucher($d, $member);
            $free = $voucher?->kind === 'free';
            abort_unless($free || $d['duration'] > 0, 422, 'Durasi sewa minimal satu jam.');
            $quote = R::quote($unit, $mode, $d['duration'], $voucher);
            abort_unless($quote['rate'] > 0 && $quote['total'] == $d['total'], 409, 'Tarif berubah. Periksa jadwal dan total kembali.');
            $start = S::start($d, $admin);
            $end = S::end($start, $mode, $quote['duration'])->addMinutes($quote['gift_minutes']);
            $release = $end->addMinutes($s->buffer);
            $station = S::station($unit, $mode);
            abort_unless(S::open($s, $start, $end, $mode) && S::free(S::busy(), $unit, $station, $start, $release), 409, 'Jadwal tidak tersedia. Pilih waktu atau unit lain.');
            if (! $admin) {
                abort_unless($free || $unit->demo || $s->qr, 409, 'QRIS belum diaktifkan. Hubungi admin untuk memesan.');
                $held = DB::table('rental_bookings')->where('phone', $phone)->where(function ($q) {
                    $q->where(fn ($q) => $q->where('status', 'held')->where('hold_until', '>', S::now()))
                        ->orWhereIn('status', ['review', 'conflict']);
                })->count();
                abort_if($held >= 2, 429, 'Selesaikan pesanan sebelumnya terlebih dahulu.');
            }
            $id = DB::table('rental_bookings')->insertGetId($quote + [
                'number' => 'PS-'.strtoupper(Str::random(10)), 'unit_id' => $unit->id, 'mode' => $mode, 'station' => $station,
                'starts' => $start, 'ends' => $end, 'release_at' => $release, 'unit_name' => $unit->name, 'demo' => $unit->demo,
                'member_id' => $member, 'voucher_id' => $voucher?->id,
                'status' => ($admin || $free) ? 'confirmed' : 'held', 'payment' => $free ? 'voucher' : ($admin ? 'cash' : 'waiting'),
                'hold_until' => ($admin || $free) ? null : S::now()->addMinutes(15), 'terms' => $s->terms, 'token_hash' => $hash,
                'merchant' => $unit->demo ? null : $s->merchant, 'qr' => $unit->demo ? null : $s->qr,
                'name' => $d['name'], 'phone' => $phone, 'email' => $d['email'] ?? null, 'created_at' => now(), 'updated_at' => now(),
            ]);
            if ($voucher) {
                DB::table('rental_vouchers')->where('id', $voucher->id)->update(['booking_id' => $id]);
            }
            if ($admin) {
                $this->adminAudit($request, 'rental.walkin', 'rental_booking', $id);
            }
            if ($s->notify_new) {
                S::notify($id, 'new');
            }
            if (! empty($d['email'])) {
                S::notify($id, 'customer_created');
            }

            return $this->receipt(DB::table('rental_bookings')->find($id));
        }, 3);
    }

    private function find(Request $request): object
    {
        if ($id = $request->route('booking')) {
            return R::history($request->user()->id)->where('id', $id)->firstOrFail();
        }
        $d = $request->validate(['token' => 'required|string|size:64|alpha_num:ascii']);

        return DB::table('rental_bookings')->where('token_hash', hash('sha256', $d['token']))->firstOrFail();
    }

    public function status(Request $request)
    {
        return $this->receipt($this->find($request));
    }

    private function receipt(object $b)
    {
        $status = S::status($b);
        $data = Arr::only((array) $b, ['number', 'starts', 'ends', 'mode', 'station', 'unit_name', 'payment', 'hold_until', 'total', 'deposit', 'rate', 'duration', 'demo', 'terms', 'merchant', 'extra', 'deposit_returned', 'reported']);
        $data['status'] = $status;
        $data['gift_minutes'] = $b->gift_minutes;
        $data['remaining'] = $status === 'held' ? max(0, strtotime($b->hold_until.' Asia/Jakarta') - S::now()->getTimestamp()) : 0;
        $data['qr'] = $status === 'held' && $b->qr ? self::image($b->qr) : null;

        return $this->ok($data)->header('Cache-Control', 'private, no-store');
    }

    protected static function image(string $path): string
    {
        $disk = Storage::disk('local');

        return 'data:'.$disk->mimeType($path).';base64,'.base64_encode($disk->get($path));
    }

    public function report(Request $request)
    {
        $d = $request->validate(['paid_at' => 'required|date_format:Y-m-d H:i', 'reference' => 'nullable|string|max:100',
            'proof' => 'nullable|image|mimes:jpeg,png,webp|max:1536|dimensions:max_width=4096,max_height=4096']);

        return DB::transaction(function () use ($request, $d) {
            S::settings(true);
            $b = $this->find($request);
            if ($b->reported) {
                return $this->receipt($b);
            }
            abort_unless($b->status === 'held' && $b->payment === 'waiting', 409, 'Pesanan tidak menunggu pembayaran.');
            $paid = \Carbon\CarbonImmutable::parse($d['paid_at'], S::TZ);
            abort_if($paid->gt(S::now()->addMinutes(2)) || $paid->lt(\Carbon\CarbonImmutable::parse($b->created_at, 'UTC')->subMinutes(5)) || S::now()->subDays(2)->gt($b->ends), 422, 'Periksa waktu pembayaran atau hubungi admin.');
            $late = S::status($b) === 'expired';
            if ($late && $b->voucher_id) {
                abort_unless(DB::table('rental_vouchers')->where('id', $b->voucher_id)->where('booking_id', $b->id)->exists(), 409, 'Voucher sudah digunakan kembali. Hubungi admin dengan kode booking untuk pemeriksaan pembayaran.');
            }
            $changes = ['payment' => 'reported', 'reported' => S::now(), 'paid_at' => $paid, 'status' => $late ? 'conflict' : 'review',
                'reference' => $d['reference'] ?? null, 'hold_until' => S::now()->addMinutes(30), 'updated_at' => now()];
            if ($request->hasFile('proof')) {
                $changes['proof'] = $request->file('proof')->store('rental/proofs', 'local') ?: abort(500);
            }
            DB::table('rental_bookings')->where('id', $b->id)->update($changes);
            S::notify($b->id, 'reported');
            S::notify($b->id, 'reminder', S::now()->addMinutes(30));

            return $this->receipt(DB::table('rental_bookings')->find($b->id));
        });
    }
}
