<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

final class RentalRewards
{
    public static function bookings()
    {
        return DB::table('rental_bookings')->whereNotNull('member_id')
            ->when(! app()->environment('local', 'testing'), fn ($q) => $q->where('demo', false));
    }

    public static function history(int $id)
    {
        return self::bookings()->where('member_id', $id);
    }

    public static function stamps(int $id): array
    {
        $stats = self::summaries([$id])[$id];

        return array_intersect_key($stats, array_flip(['earned', 'manual', 'spent', 'balance']));
    }

    // Aggregate the three ledgers separately for the requested page. Joining raw rows
    // would multiply a member's booking totals by their number of vouchers.
    public static function summaries(array $ids): array
    {
        if (! $ids) {
            return [];
        }
        $rentals = self::bookings()->whereIn('member_id', $ids)->groupBy('member_id')
            ->selectRaw("member_id, COUNT(*) AS bookings,
                SUM(CASE WHEN status = 'returned' AND total > 0 AND payment IN ('verified','cash') THEN 1 ELSE 0 END) AS earned,
                SUM(CASE WHEN status = 'returned' AND payment IN ('verified','cash','voucher') THEN total - deposit + extra ELSE 0 END) AS revenue")
            ->get()->keyBy('member_id');
        $manual = DB::table('rental_stamp_grants')->whereIn('member_id', $ids)->groupBy('member_id')
            ->selectRaw('member_id, SUM(amount) AS amount')->pluck('amount', 'member_id');
        $vouchers = DB::table('rental_vouchers')->whereIn('member_id', $ids)->groupBy('member_id')
            ->selectRaw('member_id, COUNT(*) AS issued, SUM(cost) AS spent')->get()->keyBy('member_id');
        $out = [];
        foreach ($ids as $id) {
            $earned = (int) ($rentals[$id]->earned ?? 0);
            $added = (int) ($manual[$id] ?? 0);
            $spent = (int) ($vouchers[$id]->spent ?? 0);
            $out[$id] = ['bookings' => (int) ($rentals[$id]->bookings ?? 0), 'revenue' => (int) ($rentals[$id]->revenue ?? 0),
                'earned' => $earned, 'manual' => $added, 'spent' => $spent, 'issued' => (int) ($vouchers[$id]->issued ?? 0),
                'balance' => max(0, $earned + $added - $spent)];
        }

        return $out;
    }

    public static function wallet(int $id)
    {
        return DB::table('rental_vouchers as v')
            ->leftJoin('rental_bookings as b', 'v.booking_id', '=', 'b.id')
            ->where('v.member_id', $id)->where('v.expires', '>', RentalSchedule::now())
            ->where(function ($q) {
                $q->whereNull('v.booking_id')->orWhere('b.status', 'cancelled')
                    ->orWhere(fn ($q) => $q->where('b.status', 'held')->where('b.hold_until', '<=', RentalSchedule::now()));
            })->select(['v.id', 'v.kind', 'v.minutes', 'v.expires', 'v.cost']);
    }

    public static function voucher(array $data, ?int $member): ?object
    {
        if (empty($data['voucher_id'])) {
            return null;
        }
        abort_unless($member && $data['mode'] === 'onsite', 422, 'Voucher hanya berlaku untuk member yang main di tempat.');
        $v = self::wallet($member)->where('v.id', $data['voucher_id'])->first();
        abort_unless($v, 409, 'Voucher tidak tersedia. Periksa voucher di akunmu.');

        return $v;
    }

    public static function quote(object $unit, string $mode, int $duration, ?object $voucher): array
    {
        return RentalSchedule::quote($unit, $mode, $voucher?->kind === 'free' ? 0 : $duration)
            + ['gift_minutes' => $voucher?->minutes ?? 0];
    }
}
