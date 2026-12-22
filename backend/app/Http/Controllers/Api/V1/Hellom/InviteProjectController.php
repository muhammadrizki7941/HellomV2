<?php

namespace App\Http\Controllers\Api\V1\Hellom;

use App\Services\Invitation as I;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class InviteProjectController extends BaseApiController
{
    private function result($data)
    {
        return $this->ok($data)->header('Cache-Control', 'private, no-store');
    }

    private function owner(Request $r, int $id): object
    {
        $p = I::project($r, $id);
        abort_if(I::admin($r) || $p->owner != $r->user()->id, 403);

        return $p;
    }

    private function detail(object $p, bool $admin): array
    {
        $draft = I::decorate(json_decode($p->draft, true));

        return $draft + [
            'revision' => $p->revision, 'slug' => $p->slug, 'published' => (bool) $p->published,
            'private' => (bool) $p->private, 'rsvp' => (bool) $p->rsvp, 'expires' => $p->expires_at,
            'history' => I::table('revisions')->where('project_id', $p->id)->orderByDesc('revision')->limit(80)->get(['revision', 'created_at']),
            'guests' => $admin ? [] : I::table('guests')->where('project_id', $p->id)->where('revoked', false)->get(['id', 'name']),
            'responses' => $admin ? [] : I::table('responses')->where('project_id', $p->id)->orderByDesc('id')->get(),
        ];
    }

    public function show(Request $r, int $id)
    {
        return $this->result($this->detail(I::project($r, $id), I::admin($r)));
    }

    private function fields(Request $r, int $pid): array
    {
        $rules = [];
        foreach (['bride', 'groom', 'brideParents', 'groomParents', 'venue', 'venue2', 'dress', 'gift', 'bank', 'accountName'] as $key) {
            $rules[$key] = 'nullable|string|max:240';
        }
        $d = $r->validate($rules + [
            'date' => 'nullable|date_format:Y-m-d', 'date2' => 'nullable|date_format:Y-m-d',
            'time' => 'nullable|date_format:H:i', 'time2' => 'nullable|date_format:H:i',
            'zone' => 'nullable|in:WIB,WITA,WIT', 'story' => 'nullable|string|max:3000', 'quote' => 'nullable|string|max:1400',
            'map' => 'nullable|url:https|max:1000', 'map2' => 'nullable|url:https|max:1000',
            'music' => 'nullable|string|size:40', 'portrait' => 'nullable|string|size:40', 'photos' => 'nullable|array|max:12', 'photos.*' => 'distinct|string|size:40',
        ]);
        foreach (['photo' => array_filter([$d['portrait'] ?? null, ...($d['photos'] ?? [])]), 'music' => array_filter([$d['music'] ?? null])] as $type => $keys) {
            $keys = array_unique($keys);
            if ($keys) {
                abort_unless(I::table('media')->where('project_id', $pid)->where('type', $type)->whereColumn('received', 'bytes')->whereIn('key', $keys)->count() === count($keys), 422, 'Media tidak valid.');
            }
        }

        return $d;
    }

    public function update(Request $r, int $id)
    {
        $p = I::project($r, $id);
        $d = $r->validate(['revision' => 'required|integer', 'action' => 'required|in:save,restore,publish,hide,settings,upgrade',
            'restore' => 'required_if:action,restore|integer', 'private' => 'required_if:action,settings|boolean',
            'rsvp' => 'required_if:action,settings|boolean', 'approved' => 'required_if:action,publish|accepted_if:action,publish',
            'theme_version' => 'required_if:action,upgrade|integer']);
        $action = $d['action'];
        $admin = I::admin($r);
        abort_if($admin && ! in_array($action, ['save', 'restore']), 403);
        $row = I::db()->transaction(function () use ($p, $r, $d, $action) {
            $row = I::table('projects')->where('id', $p->id)->lockForUpdate()->firstOrFail();
            abort_if($row->revision != $d['revision'], 409, 'Ada versi lebih baru. Muat ulang sebelum melanjutkan.');
            $data = json_decode($row->draft, true);
            $changes = [];
            switch ($action) {
                case 'save':
                    $data['fields'] = $this->fields($r, $p->id);
                    break;
                case 'restore':
                    $rev = I::table('revisions')->where('project_id', $p->id)->where('revision', $d['restore'])->firstOrFail();
                    $data = json_decode($rev->data, true);
                    break;
                case 'upgrade':
                    $theme = I::table('themes')->where('slug', $data['theme']['slug'])->where('version', $d['theme_version'])->where('active', true)->firstOrFail();
                    $data['theme'] = (array) $theme;
                    break;
                case 'publish':
                    abort_if(now()->gte($row->expires_at), 409, 'Masa aktif telah berakhir.');
                    foreach (['bride', 'groom', 'date', 'time', 'zone', 'venue'] as $key) {
                        abort_if(empty($data['fields'][$key]), 422, 'Lengkapi nama pasangan, tanggal, jam, zona waktu dan lokasi.');
                    }
                    $changes['published'] = $row->draft;
                    break;
                case 'hide': $changes['published'] = null;
                    break;
                case 'settings': $changes = ['private' => $d['private'], 'rsvp' => $d['rsvp']];
                    break;
            }
            $changes += ['draft' => json_encode($data, JSON_THROW_ON_ERROR), 'revision' => $row->revision + 1, 'updated_at' => now()];
            I::table('projects')->where('id', $row->id)->update($changes);
            I::table('revisions')->insert(['project_id' => $row->id, 'revision' => $changes['revision'], 'data' => $changes['draft'], 'editor' => $r->user()->id, 'created_at' => now()]);

            return I::table('projects')->find($row->id);
        });
        if ($admin) {
            $this->adminAudit($r, 'invitation.'.$action, 'invitation_project', $p->id, ['version' => $row->revision]);
        }

        return $this->result($this->detail($row, $admin));
    }

    public function guest(Request $r, int $id)
    {
        $p = $this->owner($r, $id);
        $d = $r->validate(['name' => 'required|string|max:100']);
        $token = Str::random(48);
        $gid = I::table('guests')->insertGetId(['project_id' => $p->id, 'name' => $d['name'], 'secret' => hash('sha256', $token), 'created_at' => now(), 'updated_at' => now()]);

        return $this->result(['token' => $token, 'id' => $gid]);
    }

    public function moderate(Request $r, int $id)
    {
        $p = $this->owner($r, $id);
        $d = $r->validate(['id' => 'required|integer', 'action' => 'required|in:revoke,approve,hide']);
        $revoke = $d['action'] === 'revoke';
        $q = I::table($revoke ? 'guests' : 'responses')->where('project_id', $p->id)->where('id', $d['id']);
        $q->firstOrFail();
        $q->update(($revoke ? ['revoked' => true] : ['approved' => $d['action'] === 'approve']) + ['updated_at' => now()]);

        return $this->result(null);
    }

    private function access(Request $r, string $slug, bool $lock = false): array
    {
        $r->validate(['token' => 'nullable|string|size:48']);
        $p = I::table('projects')->where('slug', $slug)->whereNotNull('published')->where('expires_at', '>', now())->when($lock, fn ($q) => $q->lockForUpdate())->firstOrFail();
        $g = null;
        if ($p->private || $r->filled('token')) {
            $g = I::table('guests')->where('project_id', $p->id)->where('revoked', false)->where('secret', hash('sha256', (string) $r->input('token')))->firstOrFail();
        }

        return [$p, $g];
    }

    public function view(Request $r, string $slug)
    {
        [$p,$g] = $this->access($r, $slug);
        $snapshot = json_decode($p->published, true);
        $sections = explode(',', $snapshot['theme']['sections']);
        // Versions can hide previously filled sections. Only sign media and expose fields guests can see.
        foreach (['gift' => ['gift', 'bank', 'accountName'], 'gallery' => ['photos'], 'story' => ['story'], 'quote' => ['quote']] as $section => $keys) {
            if (! in_array($section, $sections, true)) {
                $snapshot['fields'] = array_diff_key($snapshot['fields'], array_flip($keys));
            }
        }
        if (empty($snapshot['fields']['bank'])) {
            unset($snapshot['fields']['accountName']);
        }
        if (empty($snapshot['fields']['time2'])) {
            unset($snapshot['fields']['map2'], $snapshot['fields']['venue2'], $snapshot['fields']['date2']);
        }
        $data = I::decorate($snapshot);
        $hasRsvp = in_array('rsvp', $sections, true);

        return $this->result($data + ['guest' => $g?->name, 'rsvp' => $hasRsvp && $p->rsvp,
            'wishes' => $hasRsvp ? I::table('responses')->where('project_id', $p->id)->where('approved', true)->whereNotNull('message')->latest('updated_at')->limit(50)->get(['name', 'message']) : []]);
    }

    public function respond(Request $r, string $slug)
    {
        return I::db()->transaction(function () use ($r, $slug) {
            [$p,$g] = $this->access($r, $slug, true);
            abort_unless($p->rsvp && in_array('rsvp', explode(',', json_decode($p->published)->theme->sections)), 409, 'RSVP ditutup.');
            $d = $r->validate(['name' => 'required|string|max:100', 'attendance' => 'required|in:yes,no,maybe', 'people' => 'required|integer|between:1,8', 'message' => 'nullable|string|max:600']);
            if ($d['attendance'] === 'no') {
                $d['people'] = 0;
            }
            $d += ['project_id' => $p->id, 'updated_at' => now(), 'approved' => false];
            if ($g) {
                $d['name'] = $g->name;
                I::table('responses')->updateOrInsert(['guest_id' => $g->id], $d + ['created_at' => now()]);
            } else {
                I::table('responses')->insert($d + ['created_at' => now()]);
            }

            return $this->result(null);
        });
    }
}
