<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Services\RentalRewards as R;
use App\Services\RentalSchedule as S;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RentalDirectoryController extends BaseApiController
{
    public function index(Request $request)
    {
        $d = $request->validate(['q' => 'nullable|string|max:255', 'page' => 'sometimes|integer|between:1,1000000']);
        $term = trim($d['q'] ?? '');
        $members = R::bookings()->select('member_id')
            ->union(DB::table('rental_vouchers')->select('member_id'))
            ->union(DB::table('rental_stamp_grants')->select('member_id'));
        $query = DB::table('users')->select(['id', 'name', 'email'])->where(function ($q) use ($members, $term) {
            $q->whereIn('id', $members);
            if (filter_var($term, FILTER_VALIDATE_EMAIL)) {
                $q->orWhere('email', strtolower($term));
            }
        });
        if ($term !== '') {
            $like = '%'.strtr($term, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $query->where(function ($q) use ($term, $like) {
                $q->whereRaw("name LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!'", [$like, $like]);
                if (preg_match('/^#?([0-9]+)$/D', $term, $m)) {
                    $q->orWhere('id', $m[1]);
                }
            });
        }
        $page = $query->orderBy('name')->orderBy('id')->paginate(20);
        $stats = R::summaries($page->pluck('id')->all());
        $rows = $page->map(fn ($user) => (array) $user + $stats[$user->id])->all();

        return $this->ok(['items' => $rows, 'total' => $page->total(), 'pages' => $page->lastPage()])->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, int $member)
    {
        $d = $request->validate(['history' => 'sometimes|in:vouchers,stamps,bookings', 'page' => 'sometimes|integer|between:1,1000000']);
        $user = DB::table('users')->where('id', $member)->firstOrFail(['id', 'name', 'email']);
        $history = $d['history'] ?? 'vouchers';
        $query = match ($history) {
            'stamps' => DB::table('rental_stamp_grants as g')->leftJoin('users as a', 'a.id', '=', 'g.admin_id')
                ->where('g.member_id', $member)->orderByDesc('g.id')
                ->select(['g.id', 'g.amount', 'g.reason', 'g.granted_at', 'g.admin_id', 'a.name as admin_name']),
            'bookings' => R::history($member)->orderByDesc('id')
                ->select(['id', 'number', 'unit_name', 'starts', 'status', 'hold_until', 'payment', 'total', 'deposit', 'extra', 'demo']),
            default => DB::table('rental_vouchers as v')->leftJoin('rental_bookings as b', 'v.booking_id', '=', 'b.id')
                ->where('v.member_id', $member)->orderByDesc('v.id')
                ->select(['v.id', 'v.kind', 'v.minutes', 'v.cost', 'v.claimed', 'v.expires', 'b.number', 'b.status', 'b.hold_until']),
        };
        $page = $query->paginate(10);
        foreach ($page as $item) {
            if ($history === 'bookings') {
                $item->status = S::status($item);
            }
            if ($history === 'vouchers') {
                $item->status = match ($item->status === null ? '' : S::status($item)) {
                    '', 'cancelled','expired' => $item->expires <= S::now()->toDateTimeString() ? 'expired' : 'available',
                    'returned','playing','noshow' => 'used',
                    default => 'reserved',
                };
            }
            unset($item->hold_until);
        }

        return $this->ok(['member' => (array) $user + R::summaries([$member])[$member],
            'history' => $history, 'items' => $page->items(), 'total' => $page->total(), 'pages' => $page->lastPage()])->header('Cache-Control', 'private, no-store');
    }

    public function grant(Request $request, int $member)
    {
        $d = $request->validate(['amount' => 'required|integer|between:1,100', 'reason' => 'required|string|min:3|max:255', 'request_key' => 'required|uuid']);

        return DB::transaction(function () use ($d, $member, $request) {
            S::settings(true);
            $admin = $request->user()->id;
            abort_unless(DB::table('users')->where('id', $member)->exists(), 404, 'Akun tidak ditemukan.');
            $row = DB::table('rental_stamp_grants')->where('request_key', $d['request_key'])->first();
            if ($row) {
                abort_unless($row->member_id == $member && $row->admin_id == $admin && $row->amount == $d['amount'] && $row->reason === $d['reason'], 409, 'Permintaan sudah dipakai untuk perubahan lain.');
            } else {
                $id = DB::table('rental_stamp_grants')->insertGetId($d + ['member_id' => $member, 'admin_id' => $admin, 'granted_at' => S::now()]);
                $this->adminAudit($request, 'rental.stamps', 'rental_stamp_grant', $id, ['member_id' => $member, 'amount' => (int) $d['amount'], 'reason' => $d['reason']]);
            }

            return $this->ok(R::stamps($member));
        }, 3);
    }
}
