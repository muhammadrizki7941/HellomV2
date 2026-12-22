<?php

namespace Tests\Feature;

use App\Models\WccVideo;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class WccTest extends TestCase
{
    private const ADMIN = '/api/v1/hellom/admin/showcase/wcc';

    private const PUBLIC_URL = '/api/v1/hellom/public/wcc';

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame(':memory:', DB::connection()->getDatabaseName());
        Storage::fake('local');
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('role');
        });
        foreach (['create_api_tokens', 'create_jobs', 'create_audit_logs', 'create_wcc_videos'] as $migration) {
            (require glob(database_path("migrations/*_{$migration}_table.php"))[0])->up();
        }
        foreach (['user', 'super_admin'] as $role) {
            $id = DB::table('users')->insertGetId(['role' => $role]);
            DB::table('api_tokens')->insert(['user_id' => $id, 'token_hash' => hash('sha256', $role)]);
        }
    }

    private function sendPart(int $id, int $offset, string $contents)
    {
        return $this->post(self::ADMIN."/$id/chunk", [
            'offset' => $offset,
            'part' => UploadedFile::fake()->createWithContent('part.bin', $contents),
        ], ['Accept' => 'application/json']);
    }

    public function test_only_super_admin_can_manage_files_and_invalid_uploads_stay_private(): void
    {
        $this->getJson(self::ADMIN)->assertUnauthorized();
        $this->withToken('user')->postJson(self::ADMIN)->assertForbidden();
        $this->withToken('super_admin')->postJson(self::ADMIN, ['bytes' => config('wcc.max_bytes') + 1, 'title' => 'B', 'collection' => 'A'])->assertUnprocessable();
        $id = $this->postJson(self::ADMIN, ['bytes' => 4, 'title' => 'A', 'collection' => 'A'])->assertCreated()->json('data.id');
        $this->sendPart($id, 0, '12345')->assertUnprocessable();
        $this->sendPart($id, 0, '1234')->assertOk()->assertJsonPath('data.status', 'processing');
        $this->artisan('queue:work wcc --once --queue=wcc')->assertSuccessful();
        $this->getJson(self::ADMIN)->assertJsonPath('data.items.0.status', 'failed');
        $this->getJson(self::PUBLIC_URL)->assertJsonCount(0, 'data.items');
        $this->postJson(self::ADMIN."/$id/retry")->assertOk();
        $this->artisan('queue:work wcc --once --queue=wcc')->assertSuccessful();
        $this->deleteJson(self::ADMIN."/$id")->assertOk();
        $this->assertDatabaseCount('wcc_videos', 0);
    }

    public function test_video_upload_to_publication_and_revocation(): void
    {
        if ((new Process([config('wcc.ffmpeg'), '-version']))->run() !== 0) {
            $this->markTestSkipped('Set WCC_FFMPEG to run the video pipeline.');
        }
        $file = Storage::disk('local')->path('sample.mp4');
        (new Process([config('wcc.ffmpeg'), '-f', 'lavfi', '-i', 'color=c=pink:s=180x320:r=24', '-t', '2', '-c:v', 'libx264', $file]))->mustRun();
        $bytes = file_get_contents($file);
        $film = $this->withToken('super_admin')->postJson(self::ADMIN, [
            'title' => 'Test', 'collection' => 'Akad', 'bytes' => strlen($bytes),
        ])->assertCreated()->json('data');
        $id = $film['id'];
        $this->sendPart($id, 0, substr($bytes, 0, 200))->assertOk()->assertJsonPath('data.received', 200);
        $this->sendPart($id, 0, substr($bytes, 0, 200))->assertOk()->assertJsonPath('data.received', 200);
        $this->assertDatabaseCount('jobs', 0);
        $this->sendPart($id, 200, substr($bytes, 200))->assertOk()->assertJsonPath('data.status', 'processing');
        $this->assertDatabaseCount('jobs', 1);
        $this->artisan('queue:work wcc --once --queue=wcc')->assertSuccessful();
        $this->assertDatabaseCount('failed_jobs', 0);
        $draft = $this->getJson(self::ADMIN)->assertJsonPath('data.items.0.status', 'ready')->json('data.items.0');
        $this->get($draft['media']['poster'])->assertOk();
        $public = self::PUBLIC_URL.'/'.$film['slug'];
        $this->getJson($public.'/play')->assertNotFound();
        $draft['status'] = 'published';
        $this->putJson(self::ADMIN."/$id", $draft)->assertUnprocessable();
        $draft['consent'] = true;
        $draft['cover_ms'] = 500;
        $draft['title'] = 'Pernikahan';
        $this->putJson(self::ADMIN."/$id", $draft)->assertOk();
        $this->withoutToken();
        $media = $this->getJson(self::PUBLIC_URL.'?collection=Akad')->assertJsonPath('data.items.0.title', 'Pernikahan')
            ->assertJsonMissingPath('data.items.0.id')->json('data.items.0.media');
        foreach ($media as $path) {
            $this->get($path)->assertOk();
        }
        $this->get($media['play'], ['Range' => 'bytes=0-99'])->assertStatus(206);
        $this->getJson($public.'/original')->assertNotFound();
        $draft['status'] = 'archived';
        $this->withToken('super_admin')->putJson(self::ADMIN."/$id", $draft)->assertOk();
        $this->withoutToken()->getJson(self::PUBLIC_URL.'?work='.$film['slug'])->assertJsonPath('data.work', null)->assertJsonCount(0, 'data.items');
        $this->getJson($media['play'])->assertNotFound();
        $this->assertDatabaseHas('audit_logs', ['action' => 'wcc.updated', 'entity_id' => $id]);
    }

    public function test_local_samples_do_not_mix_with_real_work(): void
    {
        $this->app['env'] = 'local';
        $fields = ['collection' => 'Akad', 'bytes' => 1, 'consent' => true, 'status' => 'published'];
        $demo = WccVideo::create(['title' => 'Contoh', 'is_demo' => true] + $fields);
        $this->getJson(self::PUBLIC_URL)->assertJsonPath('data.items.0.title', 'Contoh');
        WccVideo::create(['title' => 'Asli'] + $fields);
        $this->getJson(self::PUBLIC_URL.'?work='.$demo->slug)->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.title', 'Asli')->assertJsonPath('data.work', null);
    }

    public function test_pagination_filters_and_deep_links(): void
    {
        for ($i = 1; $i <= 21; $i++) {
            $last = WccVideo::create(['title' => "Film $i", 'collection' => $i === 21 ? 'Detail' : 'Akad', 'bytes' => 1, 'status' => 'published', 'consent' => true, 'sort_order' => $i]);
        }
        foreach (['is_demo' => true, 'consent' => false] as $key => $value) {
            WccVideo::create([$key => $value] + ['title' => 'Hidden', 'collection' => 'Hidden', 'bytes' => 1, 'consent' => true, 'status' => 'published', 'is_featured' => true]);
        }
        $next = $this->getJson(self::PUBLIC_URL.'?work='.$last->slug)->assertJsonCount(12, 'data.items')
            ->assertJsonPath('data.work.title', 'Film 21')->assertJsonCount(2, 'data.collections')->json('data.next');
        $this->getJson(self::PUBLIC_URL.'?cursor='.urlencode($next))->assertJsonCount(9,'data.items')->assertJsonPath('data.items.8.title','Film 21');
        $this->getJson(self::PUBLIC_URL.'?collection=Detail')->assertJsonCount(1,'data.items');
    }
}
