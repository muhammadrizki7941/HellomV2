<?php

namespace Tests\Feature;

use App\Services\Invitation as I;
use Database\Seeders\InvitationSeeder;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class InvitationTest extends TestCase
{
    private const A = '/api/v1/hellom/admin/invitations';

    private const P = '/api/v1/hellom/public/wedding';

    private const U = '/api/v1/hellom/invitations';

    private array $fields = ['bride' => 'Ayu', 'groom' => 'Bima', 'venue' => 'Lampung', 'time' => '10:00', 'date' => '2028-03-04', 'zone' => 'WIB'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame(':memory:', DB::connection()->getDatabaseName());
        config(['database.connections.invites' => ['driver' => 'sqlite', 'database' => ':memory:']]);
        $this->assertSame(':memory:', I::db()->getDatabaseName());
        Storage::fake('local');
        Schema::create('users', function (Blueprint $t) {
            $t->id();
            $t->string('email');
            $t->string('role');
        });
        foreach (['create_api_tokens_table', 'create_audit_logs_table', 'create_ps_rental_tables', 'create_invitation_tables', 'add_soundtrack_to_invitation_themes'] as $name) {
            (require glob(database_path('migrations/*_'.$name.'.php'))[0])->up();
        }
        foreach (['owner', 'stranger', 'admin'] as $name) {
            $id = DB::table('users')->insertGetId(['role' => $name === 'admin' ? 'super_admin' : 'user', 'email' => $name.'@example.test']);
            DB::table('api_tokens')->insert(['user_id' => $id, 'token_hash' => hash('sha256', $name)]);
        }
        (new InvitationSeeder)->run();
    }

    private function buy(bool $assisted = false, string $slug = 'langit-asmara'): int
    {
        $d = ['request_key' => (string) Str::uuid(), 'assisted' => $assisted, 'slug' => $slug, 'version' => 1, 'contact' => 'test', 'total' => 1] + $this->fields;
        if ($assisted) {
            $d['account'] = 'owner@example.test';
        }
        $path = ($assisted ? self::A : self::U).'/orders';
        $id = $this->withToken($assisted ? 'admin' : 'owner')->postJson($path, $d)->assertOk()->json('data.id');
        $this->postJson($path, $d)->assertJsonPath('data.id', $id);

        return $id;
    }

    private function activate(int $id): void
    {
        $this->withToken('owner')->postJson(self::U."/orders/$id/payment", ['action' => 'simulate'])->assertOk()->assertJsonPath('data.state', 'active');
    }

    public function test_motion_preview_supports_scrubbing_and_is_local_only(): void
    {
        $source = self::P.'/langit-asmara/';
        Storage::disk('local')->put('invites/langit-asmara/journey.mp4', '0123456789');
        Storage::disk('local')->put('invites/langit-asmara/source.mp4', 'original');
        $this->get($source.'journey.mp4', ['Range' => 'bytes=2-6'])->assertStatus(206)
            ->assertHeader('Content-Range', 'bytes 2-6/10')->assertHeader('Content-Type', 'video/mp4');
        $this->get($source.'source.mp4')->assertNotFound();
        $this->get($source.'scene-6.webp')->assertNotFound();
        foreach (['pendopo-senja', 'puspa-jawi', 'piknik-berdua'] as $design) {
            Storage::disk('local')->put("invites/$design/journey.mp4", '0123456789');
            Storage::disk('local')->put("invites/$design/scene-0.webp", 'poster');
            $this->get(self::P."/$design/journey.mp4", ['Range' => 'bytes=1-4'])->assertStatus(206);
            $this->get(self::P."/$design/scene-0.webp")->assertOk()->assertHeader('Content-Type', 'image/webp');
        }
        Storage::disk('local')->put('invites/private/journey.mp4', 'source');
        $this->get(self::P.'/private/journey.mp4')->assertNotFound();
        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.10'])->get($source.'journey.mp4')->assertNotFound();
    }

    public function test_pricing_assistance_and_duplicate_activation(): void
    {
        $this->getJson(self::P)->assertOk()->assertJsonCount(5, 'data.themes');
        $this->getJson(self::A)->assertUnauthorized();
        $this->withToken('owner')->getJson(self::A)->assertForbidden();
        $x = $this->buy();
        $y = $this->buy(true, 'surat-mawar');
        $this->assertDatabaseHas('invite_orders', ['id' => $x, 'owner' => 1, 'total' => 189000]);
        $this->assertDatabaseHas('invite_orders', ['id' => $y, 'owner' => 1, 'total' => 179000]);
        $this->withToken('stranger')->postJson(self::U."/orders/$x/payment", ['action' => 'simulate'])->assertNotFound();
        $this->activate($x);
        $this->activate($x);
        $this->activate($y);
        $this->assertSame(2, I::table('projects')->count());
        $this->withToken('admin')->getJson(self::A."/projects/$x")->assertForbidden();
        $this->getJson(self::A."/projects/$y")->assertOk()->assertJsonPath('data.fields.bride', 'Ayu');
        $this->putJson(self::A."/projects/$y", ['action' => 'save', 'revision' => 1] + $this->fields)->assertOk();
        $this->putJson(self::A."/projects/$y", ['action' => 'publish', 'revision' => 2, 'approved' => true])->assertForbidden();
        $this->withToken('owner')->putJson(self::U."/projects/$y", ['action' => 'save', 'revision' => 1] + $this->fields)->assertConflict();
        $this->withToken('stranger')->getJson(self::U."/projects/$y")->assertNotFound();
    }

    public function test_manual_payment_theme_version_and_reconciliation(): void
    {
        Storage::disk('local')->put('rental/qr/test', 'test');
        DB::table('rental_settings')->update(['qr' => 'rental/qr/test', 'merchant' => 'Test']);
        $x = $this->buy();
        $payment = self::U."/orders/$x/payment";
        $this->postJson($payment, ['action' => 'simulate'])->assertForbidden();
        $this->postJson($payment, ['action' => 'report', 'reference' => '1234'])->assertOk();
        $this->withToken('admin')->postJson(self::A."/orders/$x/payment", ['action' => 'verify', 'reference' => 'ABC123'])->assertOk();
        $theme = $this->getJson(self::A)->json('data.themes.0');
        $theme['price'] = 90000;
        $theme['sections'] = explode(',', $theme['sections']);
        $this->postJson(self::A.'/themes', $theme)->assertOk();
        $this->postJson(self::A.'/themes', $theme)->assertConflict();
        $this->withToken('owner')->getJson(self::U."/projects/$x")->assertJsonPath('data.theme.price', 189000);
        $this->putJson(self::U."/projects/$x", ['action' => 'upgrade', 'theme_version' => 2, 'revision' => 1])->assertJsonPath('data.theme.price', 90000);
        $this->putJson(self::U."/projects/$x", ['action' => 'restore', 'restore' => 1, 'revision' => 2])->assertJsonPath('data.theme.price', 189000);
        $this->assertDatabaseHas('invite_orders', ['id' => $x, 'total' => 189000]);
        $y = $this->buy(false, 'surat-mawar');
        $this->postJson(self::U."/orders/$y/payment", ['action' => 'report'])->assertOk();
        $this->withToken('admin')->postJson(self::A."/orders/$y/payment", ['action' => 'verify', 'reference' => 'ABC123'])->assertConflict();
        DB::table('invite_orders')->where('id', $y)->update(['state' => 'paid']);
        $this->artisan('invites:reconcile')->assertSuccessful();
        $this->artisan('invites:reconcile')->assertSuccessful();
        $this->assertSame(2, I::table('projects')->count());
    }

    public function test_hidden_sections_never_leak_into_guest_response(): void
    {
        I::table('themes')->where('slug', 'langit-asmara')->update(['sections' => 'couple,events']);
        $x = $this->buy();
        $this->activate($x);
        $path = self::U."/projects/$x";
        $draft = $this->putJson($path, ['action' => 'save', 'revision' => 1, 'bank' => 'example', 'venue2' => 'private', 'story' => 'private'] + $this->fields);
        $draft->assertOk()->assertJsonPath('data.fields.bank', 'example');
        $this->putJson($path, ['action' => 'publish', 'revision' => 2, 'approved' => true])->assertOk();
        $this->withoutToken()->postJson(self::P.'/events/'.$draft->json('data.slug'))->assertOk()
            ->assertJsonMissingPath('data.fields.bank')->assertJsonMissingPath('data.fields.venue2')
            ->assertJsonMissingPath('data.fields.story')->assertJsonPath('data.rsvp', false);
    }

    public function test_guest_privacy_publication_permissions_moderation(): void
    {
        $x = $this->buy();
        $this->activate($x);
        $path = self::U."/projects/$x";
        $event = self::P.'/events/'.$this->getJson($path)->json('data.slug');
        $this->postJson($event)->assertNotFound();
        $this->putJson($path, ['action' => 'save', 'revision' => 1, 'map' => 'javascript:alert(1)'] + $this->fields)->assertUnprocessable();
        $this->putJson($path, ['action' => 'save', 'revision' => 1] + $this->fields)->assertOk();
        $this->putJson($path, ['action' => 'publish', 'revision' => 2])->assertUnprocessable();
        $this->putJson($path, ['action' => 'publish', 'revision' => 2, 'approved' => true])->assertOk();
        $this->putJson($path, ['action' => 'save', 'revision' => 3, 'bride' => 'Unpublished'] + $this->fields)->assertOk();
        $this->postJson($event)->assertJsonPath('data.fields.bride', 'Ayu');
        $this->putJson($path, ['action' => 'settings', 'revision' => 4, 'private' => true, 'rsvp' => true])->assertOk();
        $this->postJson($event)->assertNotFound();
        $guest = $this->postJson($path.'/guests', ['name' => 'Tamu 1'])->assertOk()->json('data');
        $this->withToken('stranger')->postJson($path.'/guests', ['name' => 'Other'])->assertNotFound();
        $this->withoutToken()->postJson($event, $guest)->assertOk()->assertJsonPath('data.guest', 'Tamu 1')->assertJsonMissingPath('data.responses');
        $response = $guest + ['attendance' => 'yes', 'people' => 2, 'name' => 'Alias', 'message' => 'Selamat'];
        $this->postJson($event.'/rsvp', $response)->assertOk();
        $this->postJson($event.'/rsvp', $response)->assertOk();
        $this->postJson($event, $guest)->assertJsonCount(0, 'data.wishes');
        $this->assertSame(1, I::table('responses')->count());
        $this->withToken('owner')->postJson($path.'/moderate', ['id' => 1, 'action' => 'approve'])->assertOk();
        $this->postJson($event, $guest)->assertJsonPath('data.wishes.0.name', 'Tamu 1');
        $this->putJson($path, ['action' => 'settings', 'revision' => 5, 'private' => true, 'rsvp' => false])->assertOk();
        $this->postJson($event.'/rsvp', $response)->assertConflict();
        $this->postJson($path.'/moderate', ['id' => 1, 'action' => 'revoke'])->assertOk();
        $this->postJson($event, $guest)->assertNotFound();
        $this->putJson($path, ['action' => 'hide', 'revision' => 6])->assertOk();
        $this->assertNull(I::table('projects')->value('published'));
    }

    public function test_admin_can_upload_in_parts_and_publish_then_archive_a_new_theme(): void
    {
        $bytes = UploadedFile::fake()->image('cover.png', 80, 160)->get();
        $data = ['type' => 'cover', 'bytes' => strlen($bytes), 'name' => 'cover.png'];
        $part = function ($chunk, $offset, $key = null) use ($data) {
            return $this->post(self::A.'/upload', $data + [
                'offset' => $offset, 'key' => $key,
                'part' => UploadedFile::fake()->createWithContent('part.bin', $chunk),
            ], ['Accept' => 'application/json']);
        };
        $this->withToken('admin');
        $key = $part(substr($bytes, 0, 25), 0)->assertOk()->assertJsonPath('data.received', 25)->assertJsonPath('data.url', null)->json('data.key');
        $part(substr($bytes, 25), 24, $key)->assertConflict();
        $url = $part(substr($bytes, 25), 25, $key)->assertOk()->json('data.url');
        $this->get($url)->assertOk();
        $theme = ['name' => 'Senja', 'description' => 'Tema uji', 'design' => 'seal',
            'color' => '#451922', 'font' => 'serif', 'days' => 180, 'price' => 93000,
            'assistance' => 0, 'active' => true, 'sections' => ['couple', 'events'], 'cover' => $key];
        $id = $this->postJson(self::A.'/themes', $theme)->assertOk()->json('data.id');
        $this->getJson(self::P)->assertJsonCount(6, 'data.themes')->assertJsonPath('data.themes.5.price', 93000);
        $this->postJson(self::A.'/themes', ['id' => $id, 'version' => 1, 'cover' => null, 'active' => false] + $theme)->assertOk();
        $this->getJson(self::P)->assertJsonCount(5, 'data.themes');
        $this->getJson(self::A)->assertJsonPath('data.themes.5.version', 2)->assertJsonPath('data.themes.5.cover', null);
    }

    public function test_soundtrack_is_admin_only_and_updates_existing_invitations(): void
    {
        $id = $this->buy();
        $this->activate($id);
        $path = self::U."/projects/$id";
        $slug = $this->getJson($path)->json('data.slug');
        $this->putJson($path, ['action' => 'save', 'revision' => 1] + $this->fields)->assertOk();
        $this->putJson($path, ['action' => 'publish', 'revision' => 2, 'approved' => true])->assertOk();
        $upload = fn ($body) => ['type' => 'soundtrack', 'name' => 'lagu.mp3', 'bytes' => strlen($body),
            'offset' => 0, 'part' => UploadedFile::fake()->createWithContent('part.bin', $body)];
        $headers = ['Accept' => 'application/json'];
        $mp3 = str_repeat("\xff\xfb\x90\x64".str_repeat("\0", 413), 5);
        $this->post(self::U.'/upload', $upload($mp3), $headers)->assertForbidden();
        $this->withToken('admin')->post(self::A.'/upload', $upload('not music'), $headers)->assertUnprocessable();
        $key = $this->post(self::A.'/upload', $upload($mp3), $headers)->assertOk()->json('data.key');
        $theme = $this->getJson(self::A)->assertJsonCount(1, 'data.tracks')->json('data.themes.0');
        $theme['sections'] = explode(',', $theme['sections']);
        $theme['soundtrack'] = Str::random(40);
        $this->postJson(self::A.'/themes', $theme)->assertUnprocessable();
        $theme['soundtrack'] = $key;
        $this->postJson(self::A.'/themes', $theme)->assertOk();
        $this->withoutToken()->getJson(self::P)->assertJsonCount(0, 'data.tracks')
            ->assertJsonPath('data.themes.0.soundtrack', $key);
        $event = self::P."/events/$slug";
        $url = $this->postJson($event)->assertOk()->json('data.theme.soundtrack_url');
        $this->get($url)->assertOk();
        $this->get(strtok($url, '?'))->assertNotFound();
        $theme['soundtrack'] = null;
        $theme['version']++;
        $this->withToken('admin')->postJson(self::A.'/themes', $theme)->assertOk();
        $this->withoutToken()->postJson($event)->assertOk()->assertJsonMissingPath('data.theme.soundtrack_url');
    }

    public function test_media_ownership_and_signed_access(): void
    {
        $x = $this->buy();
        $this->activate($x);
        $file = UploadedFile::fake()->image('cover.png', 300, 400);
        $body = ['type' => 'photo', 'order' => $x, 'name' => 'cover.png', 'bytes' => $file->getSize(), 'offset' => 0, 'part' => $file];
        $this->post(self::U.'/upload', ['type' => 'reference'] + $body, ['Accept' => 'application/json'])->assertForbidden();
        $data = $this->post(self::U.'/upload', $body, ['Accept' => 'application/json'])->assertOk()->json('data');
        $this->get($data['url'])->assertOk();
        $this->getJson(strtok($data['url'], '?'))->assertNotFound();
        $y = $this->buy();
        $this->activate($y);
        $this->putJson(self::U."/projects/$y", ['revision' => 1, 'action' => 'save', 'portrait' => $data['key']])->assertUnprocessable();
    }
}
