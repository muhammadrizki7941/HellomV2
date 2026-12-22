<?php

namespace App\Services;

use Carbon\CarbonImmutable as Time;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RentalSchedule
{
    public const TZ = 'Asia/Jakarta';

    public const FORMAT = 'Y-m-d H:i';

    public const RULES = ['mode' => 'required|in:onsite,home', 'starts' => 'required|date_format:Y-m-d H:i', 'duration' => 'required|integer|between:1,14'];

    public static function now(): Time
    {
        return Time::now(self::TZ);
    }

    public static function referenceUsed(string $ref): bool
    {
        return DB::table('rental_bookings')->where('verified_ref', $ref)->exists()
            || (\Illuminate\Support\Facades\Schema::hasTable('invite_orders') && DB::table('invite_orders')->where('verified_ref', $ref)->exists())
            || (\Illuminate\Support\Facades\Schema::hasTable('rental_entries') && DB::table('rental_entries')->where('verified_ref', $ref)->exists());
    }

    public static function settings(bool $lock = false): object
    {
        // One scheduling mutex for the shop, including shared TVs and unit changes.
        return DB::table('rental_settings')->where('id', 1)->when($lock, fn ($q) => $q->lockForUpdate())->firstOrFail();
    }

    public static function units()
    {
        return DB::table('rental_units')->when(! app()->environment('local'), fn ($q) => $q->where('demo', false));
    }

    public static function start(array $data, bool $walkin = false): Time
    {
        $time = Time::parse($data['starts'], self::TZ);
        $earliest = self::now()->startOfMinute()->subMinutes($walkin ? 5 : 0);
        abort_if($time->lt($earliest) || $time->gt(self::now()->addDays(90)), 422, 'Pilih waktu mendatang dalam 90 hari ke depan.');

        return $time;
    }

    public static function end(Time $start, string $mode, int $duration): Time
    {
        return $start->addHours($duration * ($mode === 'home' ? 24 : 1));
    }

    public static function open(object $s, Time $start, Time $end, string $mode): bool
    {
        $days = explode(',', (string) $s->holidays);
        if (in_array($start->toDateString(), $days, true) || $start->hour < $s->opens || $start->hour >= $s->closes) {
            return false;
        }
        if ($mode === 'home') {
            return ! in_array($end->toDateString(), $days, true) && $end->hour >= $s->opens && $end->hour < $s->closes;
        }

        return $end->lte($start->startOfDay()->addHours($s->closes));
    }

    public static function first(object $s, string $mode, int $duration, int $bonus = 0): Time
    {
        $start = self::now()->addMinutes(45)->startOfHour()->addHour();
        for ($i = 0; $i < 2160; $i++,$start = $start->addHour()) {
            if (self::open($s, $start, self::end($start, $mode, $duration)->addMinutes($bonus), $mode)) {
                return $start;
            }
        }
        abort(422, 'Tidak ada jam operasional untuk durasi tersebut.');
    }

    public static function busy(?int $except = null): Collection
    {
        $now = self::now();

        return DB::table('rental_bookings')->when($except, fn ($q) => $q->where('id', '!=', $except))
            ->where(function ($q) use ($now) {
                $q->whereIn('status', ['review', 'confirmed', 'playing', 'block', 'returned'])
                    ->orWhere(fn ($q) => $q->where('status', 'held')->where('hold_until', '>', $now));
            })->where(fn ($q) => $q->where('release_at', '>', $now)->orWhere('status', 'playing'))
            ->get(['unit_id', 'station', 'starts', 'release_at', 'ends', 'status']);
    }

    public static function free(Collection $busy, object $unit, ?string $station, Time $start, Time $release): bool
    {
        foreach ($busy as $b) {
            if ($unit->id != $b->unit_id && (! $station || $station !== $b->station)) {
                continue;
            }
            if ($b->status === 'playing' && $b->ends <= self::now()->toDateTimeString()) {
                return false;
            }
            if ($b->starts < $release->toDateTimeString() && $b->release_at > $start->toDateTimeString()) {
                return false;
            }
        }

        return true;
    }

    public static function quote(object $unit, string $mode, int $duration): array
    {
        $rate = $mode === 'home' ? $unit->daily : $unit->hourly;
        $deposit = $mode === 'home' ? $unit->deposit : 0;

        return ['rate' => $rate, 'duration' => $duration, 'deposit' => $deposit, 'total' => $rate * $duration + $deposit];
    }

    public static function station(object $unit, string $mode): ?string
    {
        return $mode === 'onsite' ? $unit->station : null;
    }

    public static function status(object $b): string
    {
        return $b->status === 'held' && $b->hold_until <= self::now()->toDateTimeString() ? 'expired' : $b->status;
    }

    public static function notify(int $id, string $event, ?Time $due = null): void
    {
        DB::table('rental_notices')->insertOrIgnore(['booking_id' => $id, 'event' => $event, 'due' => $due ?? self::now(), 'created_at' => now(), 'updated_at' => now()]);
    }
}
