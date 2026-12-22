<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Services\RentalRewards as R;
use App\Services\RentalSchedule as S;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RentalMemberController extends BaseApiController
{
    public function index(Request $request)
    {
        $id = $request->user()->id;
        $history = R::history($id)->orderByDesc('id')->limit(30)
            ->get(['id', 'number', 'unit_name', 'station', 'starts', 'ends', 'status', 'payment', 'mode', 'total', 'extra', 'gift_minutes', 'demo', 'hold_until']);
        foreach ($history as $booking) {
            $booking->status = S::status($booking);
        }

        return $this->ok(R::stamps($id) + [
            'bookings' => $history,
            'vouchers' => R::wallet($id)->orderBy('expires')->get(),
            'offers' => DB::table('rental_rewards')->where('active', true)->orderBy('cost')->get(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function claim(Request $request)
    {
        return $this->issue($request, false);
    }

    public function grant(Request $request)
    {
        return $this->issue($request, true);
    }

    private function issue(Request $request, bool $gift)
    {
        $d = $request->validate(['reward_id' => 'required|integer', 'version' => 'required|integer',
            'request_key' => 'required|uuid', 'email' => $gift ? 'required|email|max:255' : 'prohibited']);

        return DB::transaction(function () use ($d, $request, $gift) {
            // Same lock order as bookings. Two claims cannot spend the same stamps.
            S::settings(true);
            $member = $gift ? DB::table('users')->where('email', strtolower($d['email']))->value('id') : $request->user()->id;
            abort_unless($member, 422, 'Email akun member tidak ditemukan.');
            $old = DB::table('rental_vouchers')->where('request_key', $d['request_key'])->first();
            if ($old) {
                abort_unless($old->member_id == $member && $old->reward_id == $d['reward_id'], 409);

                return $this->ok(['id' => $old->id]);
            }
            $offer = DB::table('rental_rewards')->where('id', $d['reward_id'])->where('active', true)->first();
            abort_unless($offer && $offer->version == $d['version'], 409, 'Pilihan voucher berubah. Segarkan dan coba lagi.');
            $cost = $gift ? 0 : $offer->cost;
            abort_if($cost > 0 && R::stamps($member)['balance'] < $cost, 409, 'Stempel belum cukup.');
            $now = S::now();
            $id = DB::table('rental_vouchers')->insertGetId(['member_id' => $member, 'request_key' => $d['request_key'],
                'reward_id' => $offer->id, 'kind' => $offer->kind, 'minutes' => $offer->minutes,
                'cost' => $cost, 'claimed' => $now, 'expires' => $now->addDays($offer->days)]);
            if ($gift) {
                $this->adminAudit($request, 'rental.grant', 'rental_voucher', $id, ['member_id' => $member, 'reward_id' => $offer->id]);
            }

            return $this->ok(['id' => $id]);
        }, 3);
    }

    public function save(Request $request)
    {
        $d = $request->validate(['id' => 'nullable|integer', 'version' => 'required_with:id|integer',
            'kind' => 'required|in:free,bonus', 'minutes' => 'required|integer|between:1,240',
            'cost' => 'required|integer|between:1,100', 'days' => 'required|integer|between:1,365', 'active' => 'required|boolean']);

        return DB::transaction(function () use ($request, $d) {
            S::settings(true);
            $id = $d['id'] ?? null;
            unset($d['id']);
            if ($id) {
                $offer = DB::table('rental_rewards')->where('id', $id)->firstOrFail();
                abort_if($offer->version != $d['version'], 409, 'Voucher sudah diubah. Silakan segarkan.');
                $d['version'] = $offer->version + 1;
                DB::table('rental_rewards')->where('id', $id)->update($d);
            } else {
                unset($d['version']);
                $id = DB::table('rental_rewards')->insertGetId($d);
            }
            $this->adminAudit($request, 'rental.reward', 'rental_reward', $id, $d);

            return $this->ok(['id' => $id]);
        });
    }
}
