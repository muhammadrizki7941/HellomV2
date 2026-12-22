<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

class Invitation
{
    public static function db()
    {
        return DB::connection('invites');
    }

    public static function table(string $name)
    {
        return self::db()->table($name);
    }

    public static function admin(Request $request): bool
    {
        return $request->routeIs('*.admin.invitations.*') && $request->user()->role === 'super_admin';
    }

    public static function order(Request $request, int $id, bool $edit = false): object
    {
        $o = DB::table('invite_orders')->where('id', $id)->firstOrFail();
        if (! self::admin($request)) {
            abort_unless($o->owner == $request->user()->id, 404);
        } elseif ($edit) {
            abort_unless($o->assisted, 403, 'Editor admin hanya untuk pesanan dibantu.');
        }
        abort_if($o->demo && ! app()->environment('local', 'testing'), 404);

        return $o;
    }

    public static function provision(int $id): void
    {
        // The committed paid order is also the durable retry record. Never charge on retry.
        DB::transaction(function () use ($id) {
            $o = DB::table('invite_orders')->where('id', $id)->lockForUpdate()->firstOrFail();
            if ($o->state !== 'paid') {
                return;
            }
            self::db()->transaction(function () use ($o) {
                if (self::table('projects')->where('order_id', $o->id)->exists()) {
                    return;
                }
                $theme = json_decode($o->theme);
                $brief = json_decode($o->brief, true) ?? [];
                unset($brief['contact'],$brief['instructions']);
                $data = json_encode(['theme' => $theme, 'fields' => $brief], JSON_THROW_ON_ERROR);
                $pid = self::table('projects')->insertGetId([
                    'owner' => $o->owner, 'order_id' => $o->id, 'slug' => Str::lower(Str::random(22)),
                    'draft' => $data, 'expires_at' => now()->addDays($theme->days), 'created_at' => now(), 'updated_at' => now(),
                ]);
                self::table('revisions')->insert(['project_id' => $pid, 'editor' => $o->owner, 'revision' => 1, 'data' => $data, 'created_at' => now()]);
            });
            DB::table('invite_orders')->where('id', $id)->update(['state' => 'active', 'updated_at' => now()]);
        }, 3);
    }

    public static function project(Request $request, int $order): object
    {
        $o = self::order($request, $order, true);
        abort_unless($o->state === 'active', 409, 'Pesanan belum aktif.');

        return self::table('projects')->where('order_id', $order)->where('owner', $o->owner)->firstOrFail();
    }

    public static function mediaUrl(string $key): string
    {
        return URL::temporarySignedRoute('api.v1.hellom.invitation.media', now()->addMinutes(60), ['key' => $key], false);
    }

    public static function decorate(array $data): array
    {
        $fields = $data['fields'];
        // Keep the purchased terms frozen, but resolve the theme's current song on each visit.
        unset($data['theme']['soundtrack'], $data['theme']['soundtrack_url']);
        $song = self::table('themes')->where('id', $data['theme']['id'])->value('soundtrack');
        if ($song) {
            $data['theme']['soundtrack_url'] = self::mediaUrl($song);
        }
        $keys = array_filter([$data['theme']['cover'] ?? null, $fields['music'] ?? null, $fields['portrait'] ?? null, ...($fields['photos'] ?? [])]);
        $data['urls'] = [];
        foreach ($keys as $key) {
            $data['urls'][$key] = self::mediaUrl($key);
        }

        return $data;
    }
}
