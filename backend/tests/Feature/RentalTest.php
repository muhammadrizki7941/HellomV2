<?php

namespace Tests\Feature;

use App\Services\RentalSchedule as S;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class RentalTest extends TestCase
{
    private const ADMIN = '/api/v1/hellom/admin/rental';

    private const PUB = '/api/v1/hellom/public/rental';

    private const MEMBER = '/api/v1/hellom/rental';

    private array $order;

    private array $unit;

    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame(':memory:', DB::connection()->getDatabaseName());
        Storage::fake('local');
        $this->travelTo(\Carbon\Carbon::parse('2027-01-05 08:00:00', 'Asia/Jakarta'));
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('role');
            $table->string('name')->default('Pelanggan');
            $table->string('password');
            $table->string('email');
            $table->dateTime('email_verified_at');
        });
        foreach (['create_api_tokens_table', 'create_audit_logs_table', 'create_ps_rental_tables', 'create_rental_rewards', 'create_rental_stamp_grants', 'create_rental_events'] as $migration) {
            (require glob(database_path("migrations/*_{$migration}.php"))[0])->up();
        }
        foreach (['user', 'super_admin'] as $role) {
            $id = DB::table('users')->insertGetId(['role' => $role, 'password' => Hash::make('test-only'), 'email' => $role.'@example.test', 'email_verified_at' => now()]);
            DB::table('api_tokens')->insert(['user_id' => $id, 'token_hash' => hash('sha256', $role)]);
        }
        $this->unit = ['name' => 'PS 3', 'station' => 'TV A', 'pads' => 2, 'equipment' => 'HDMI', 'code' => 'R01', 'hourly' => 8000, 'daily' => 65000, 'deposit' => 50000, 'active' => 1];
        $this->withToken('super_admin')->postJson(self::ADMIN.'/units', $this->unit)->assertOk();
        $this->order = ['mode' => 'onsite', 'unit_id' => 1, 'starts' => '2027-01-05 10:00', 'duration' => 2, 'total' => 16000, 'token' => Str::random(64),
            'name' => 'Test', 'phone' => '081234567890', 'agree' => true];
        $this->withoutToken();
    }

    private function sampleEvent(): array
    {
        return ['title' => 'Liga PS', 'location' => 'Ruang A', 'starts' => '2027-01-06 09:00', 'description' => 'Kompetisi 1 vs 1', 'rules' => 'Sportif', 'prizes' => 'Medali', 'capacity' => 1, 'fee' => 0, 'state' => 'open'];
    }

    public function test_free_event_publication_capacity_and_private_member_ticket(): void
    {
        $admin = self::ADMIN.'/events';
        $pub = self::PUB.'/events';
        $e = $this->sampleEvent();
        $this->withToken('user')->postJson($admin, $e)->assertForbidden();
        $this->getJson($admin.'/1/participants')->assertForbidden();
        $this->withToken('super_admin')->post($admin, ['state' => 'draft', 'banner' => UploadedFile::fake()->image('main.jpg', 640, 360)] + $e, ['Accept' => 'application/json'])->assertOk();
        $this->getJson($pub)->assertJsonCount(0, 'data');
        $this->get($pub.'/1/banner')->assertNotFound();
        $this->getJson($admin.'/1/banner')->assertOk();
        $this->postJson($admin, ['id' => 1, 'version' => 1] + $e)->assertOk();
        $this->get($pub.'/1/banner')->assertOk();
        $this->getJson($pub)->assertJsonPath('data.0.rules', 'Sportif')->assertJsonPath('data.0.prizes', 'Medali');
        $join = ['version' => 2, 'fee' => 99000] + $this->order;
        $this->withToken('user')->postJson(self::MEMBER.'/events/1/join', $join)->assertJsonPath('data.status', 'confirmed')->assertJsonPath('data.fee', 0);
        $this->postJson(self::MEMBER.'/events/1/join', $join)->assertJsonPath('data.entry_id', 1);
        $this->getJson(self::MEMBER.'/events')->assertJsonCount(1, 'data')->assertJsonPath('data.0.event_id', 1);
        $this->getJson(self::MEMBER.'/entries/1')->assertOk();
        $this->withoutToken()->postJson($pub.'/1/join', ['phone' => '081223456789', 'token' => Str::random(64)] + $join)->assertConflict();
        $this->postJson($pub.'/ticket', ['token' => Str::random(64)])->assertNotFound();
        $this->getJson($pub)->assertJsonPath('data.0.taken', 1)->assertJsonMissingPath('data.0.phone');
        $this->withToken('super_admin')->getJson(self::MEMBER.'/entries/1')->assertNotFound();
        $this->getJson($admin.'/1/participants?q=Test')->assertJsonPath('data.total', 1)->assertJsonMissingPath('data.items.0.token_hash');
        $this->getJson($admin.'/1/participants?filter=expired')->assertJsonPath('data.total', 0)->assertJsonPath('data.taken', 1)->assertJsonPath('data.reviews', 0);
        $this->postJson($admin, ['id' => 1, 'version' => 2, 'state' => 'draft'] + $e)->assertConflict();
        $this->postJson(self::ADMIN.'/entries/1/action', ['action' => 'attend'])->assertJsonPath('data.status', 'attended');
        $this->assertDatabaseCount('rental_bookings', 0);
    }

    public function test_paid_event_holds_qris_verification_duplicates_and_refund(): void
    {
        $admin = self::ADMIN.'/events';
        $pub = self::PUB.'/events';
        $e = ['fee' => 15000] + $this->sampleEvent();
        $this->withToken('super_admin')->postJson($admin, $e)->assertUnprocessable();
        $this->activate();
        $this->withToken('super_admin')->postJson($admin, $e)->assertOk();
        $join = ['version' => 1, 'fee' => 0] + $this->order;
        $this->withoutToken()->postJson($pub.'/1/join', $join)->assertJsonPath('data.status', 'waiting')->assertJsonPath('data.fee', 15000)->assertJsonPath('data.merchant', 'A');
        $this->travel(31)->minutes();
        $this->postJson($pub.'/report', ['reference' => 'too-late'] + $join)->assertConflict();
        $this->getJson($pub)->assertJsonPath('data.0.taken', 0);
        $verify = ['action' => 'verify', 'reference' => 'GOPAY01'];
        foreach ([2, 3] as $id) {
            $join['token'] = Str::random(64);
            $this->withoutToken()->postJson($pub.'/1/join', $join)->assertOk();
            $this->postJson($pub.'/report', ['reference' => 'GOPAY01'] + $join)->assertJsonPath('data.status', 'review')->assertJsonPath('data.qr', null);
            $action = self::ADMIN.'/entries/'.$id.'/action';
            $this->withToken('super_admin')->getJson($admin.'/1/participants?filter=review')->assertJsonPath('data.total', 1)->assertJsonPath('data.reviews', 1);
            if ($id === 2) {
                $this->postJson($action, $verify)->assertJsonPath('data.status', 'confirmed');
                $this->postJson($action, ['action' => 'cancel', 'note' => 'test'])->assertConflict();
                $this->postJson($action, ['action' => 'refund', 'note' => 'sudah kembali'])->assertJsonPath('data.status', 'refunded');
            } else {
                $this->postJson($action, $verify)->assertConflict();
                $this->postJson($action, ['action' => 'reject', 'note' => 'duplikat'])->assertOk();
            }
        }
    }

    public function test_event_changes_duplicates_and_shared_qris_references(): void
    {
        $this->activate();
        $admin = self::ADMIN.'/events';
        $pub = self::PUB.'/events';
        $e = ['fee' => 20000, 'capacity' => 4] + $this->sampleEvent();
        $this->withToken('super_admin')->postJson($admin, $e)->assertOk();
        $this->postJson($admin, ['id' => 1, 'version' => 1, 'state' => 'closed'] + $e)->assertOk();
        $join = ['version' => 1] + $this->order;
        $this->withoutToken()->postJson($pub.'/1/join', $join)->assertConflict();
        $this->withToken('super_admin')->postJson($admin, ['id' => 1, 'version' => 2] + $e)->assertOk();
        $this->withoutToken()->postJson($pub.'/1/join', $join)->assertConflict();
        $join['version'] = 3;
        $this->postJson($pub.'/1/join', $join)->assertOk()->assertJsonMissingPath('data.entry_id');
        $this->postJson($pub.'/1/join', ['token' => Str::random(64), 'phone' => '+6281234567890'] + $join)->assertConflict();
        $this->postJson($pub.'/report', ['reference' => 'TX001'] + $join)->assertOk();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/entries/1/action', ['action' => 'verify', 'reference' => 'TX001'])->assertOk();
        $this->withoutToken()->postJson(self::PUB.'/book', $this->order)->assertOk();
        $this->postJson(self::PUB.'/report', ['paid_at' => '2027-01-05 08:00', 'token' => $this->order['token']])->assertOk();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/1/action', ['action' => 'verify', 'reference' => 'tx001'])->assertConflict();
    }

    private function activate(string $merchant = 'A'): void
    {
        $this->withToken('super_admin')->post(self::ADMIN.'/qr', [
            'password' => 'test-only', 'merchant' => $merchant, 'verified' => 1, 'qr' => UploadedFile::fake()->image('qr.png', 200, 200),
        ], ['Accept' => 'application/json'])->assertOk();
        $this->withoutToken();
    }

    public function test_directory_requires_super_admin_and_manual_stamps_are_audited_and_spendable(): void
    {
        $path = self::ADMIN.'/members';
        $add = ['amount' => 3, 'reason' => 'Bonus pelanggan lama', 'request_key' => Str::uuid()->toString()];
        $this->getJson($path)->assertUnauthorized();
        $this->withToken('user')->getJson($path)->assertForbidden();
        $this->getJson($path.'/1')->assertForbidden();
        $this->postJson($path.'/1/stamps', $add)->assertForbidden();
        $this->withToken('super_admin')->getJson($path)->assertJsonCount(0, 'data.items');
        $this->getJson($path.'?q=user%40example.test')->assertOk()->assertJsonPath('data.items.0.balance', 0)->assertJsonMissingPath('data.items.0.password');
        $this->postJson($path.'/999/stamps', $add)->assertNotFound();
        foreach ([['amount' => 0], ['amount' => -1], ['amount' => 101], ['amount' => 1.5], ['reason' => ' ']] as $bad) {
            $this->postJson($path.'/1/stamps', $bad + $add)->assertUnprocessable();
        }
        $this->postJson($path.'/1/stamps', $add)->assertOk()->assertJsonPath('data.balance', 3);
        $this->postJson($path.'/1/stamps', $add)->assertOk()->assertJsonPath('data.balance', 3);
        $this->postJson($path.'/1/stamps', ['amount' => 5] + $add)->assertConflict();
        $this->postJson($path.'/2/stamps', $add)->assertConflict();
        $this->assertDatabaseCount('rental_stamp_grants', 1);
        $this->assertDatabaseHas('audit_logs', ['action' => 'rental.stamps', 'user_id' => 2]);
        $this->getJson($path.'/1?history=stamps')->assertJsonPath('data.items.0.admin_id', 2)->assertJsonPath('data.items.0.reason', $add['reason']);
        $this->withToken('user')->getJson(self::MEMBER)->assertJsonPath('data.balance', 3)->assertJsonMissingPath('data.reason');
        $this->postJson(self::MEMBER.'/claim', ['reward_id' => 1, 'version' => 1, 'request_key' => Str::uuid()->toString()])->assertOk();
        $this->withToken('super_admin')->getJson($path.'?q=Pelang')->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.spent', 3)->assertJsonPath('data.items.0.balance', 0);
        $this->getJson($path.'/1')->assertJsonPath('data.items.0.status', 'available')->assertJsonPath('data.items.0.cost', 3);
        $this->travel(31)->days();
        $this->getJson($path.'/1')->assertJsonPath('data.items.0.status', 'expired')->assertJsonPath('data.member.balance', 0);
    }

    public function test_member_totals_exclude_deposits_and_cancelled_bookings_and_do_not_multiply_with_gifts(): void
    {
        $path = self::ADMIN.'/members';
        $order = ['mode' => 'home', 'duration' => 1, 'total' => 115000, 'member_email' => 'user@example.test'] + $this->order;
        $this->withToken('super_admin')->postJson(self::ADMIN.'/walkin', $order)->assertOk();
        $this->postJson(self::ADMIN.'/1/action', ['action' => 'cancel', 'note' => 'Jadwal berubah'])->assertOk();
        $this->postJson(self::ADMIN.'/walkin', ['token' => Str::random(64)] + $order)->assertOk();
        $this->travel(2)->hours();
        $this->postJson(self::ADMIN.'/2/action', ['action' => 'start'])->assertOk();
        $this->postJson(self::ADMIN.'/2/action', ['action' => 'extend', 'add' => 1])->assertOk();
        $this->postJson(self::ADMIN.'/2/action', ['action' => 'finish'])->assertOk();
        foreach ([1, 2] as $id) {
            $this->postJson(self::ADMIN.'/grant', ['email' => 'user@example.test', 'reward_id' => $id, 'version' => 1, 'request_key' => Str::uuid()->toString()])->assertOk();
            $this->postJson($path.'/1/stamps', ['amount' => $id, 'reason' => 'Loyalitas', 'request_key' => Str::uuid()->toString()])->assertOk();
        }
        $this->getJson($path.'?q=%231')->assertJsonPath('data.items.0.revenue', 130000)->assertJsonPath('data.items.0.earned', 1)->assertJsonPath('data.items.0.issued', 2)->assertJsonPath('data.items.0.balance', 4);
        $this->getJson($path.'/1?history=bookings')->assertJsonCount(2, 'data.items')->assertJsonPath('data.items.1.status', 'cancelled')->assertJsonMissingPath('data.items.0.token_hash');
    }

    public function test_paid_member_visits_claim_once_and_free_time_obeys_schedule(): void
    {
        $base = self::MEMBER;
        $claim = ['reward_id' => 2, 'version' => 1, 'request_key' => Str::uuid()->toString()];
        $this->getJson($base)->assertUnauthorized();
        $this->withToken('user')->postJson(self::ADMIN.'/grant', $claim)->assertForbidden();
        $this->postJson($base.'/claim', $claim)->assertConflict();
        $this->postJson($base.'/book', ['duration' => 0, 'total' => 0] + $this->order)->assertUnprocessable();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/rewards', [
            'id' => 2, 'version' => 1, 'kind' => 'free', 'minutes' => 45, 'days' => 7, 'cost' => 1, 'active' => true,
        ])->assertOk();
        $this->postJson(self::ADMIN.'/walkin', ['member_email' => 'user@example.test'] + $this->order)->assertOk();
        $this->withToken('user')->getJson($base)->assertJsonPath('data.balance', 0);
        $this->travel(2)->hours();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/1/action', ['action' => 'start'])->assertOk();
        $this->travel(2)->hours();
        $this->postJson(self::ADMIN.'/1/action', ['action' => 'finish'])->assertOk();
        $this->withToken('user')->getJson($base)->assertOk()->assertJsonPath('data.balance', 1);
        $this->postJson($base.'/claim', $claim)->assertConflict();
        $claim['version'] = 2;
        $this->postJson($base.'/claim', $claim)->assertOk();
        $this->postJson($base.'/claim', $claim)->assertOk();
        $this->assertDatabaseCount('rental_vouchers', 1);
        $this->getJson($base)->assertJsonPath('data.balance', 0)->assertJsonPath('data.vouchers.0.minutes', 45);
        $free = ['starts' => '2027-01-05 13:00', 'token' => Str::random(64), 'voucher_id' => 1, 'duration' => 0, 'total' => 0] + $this->order;
        $this->withoutToken()->postJson(self::PUB.'/book', ['duration' => 1] + $free)->assertUnprocessable();
        $this->withToken('super_admin')->postJson($base.'/book', $free)->assertConflict();
        $this->withToken('user')->postJson($base.'/book', ['mode' => 'home'] + $free)->assertUnprocessable();
        $this->postJson($base.'/book', ['starts' => '2027-01-05 21:30'] + $free)->assertConflict();
        $this->getJson($base.'/availability?mode=onsite&duration=1&voucher_id=1')->assertOk()->assertJsonPath('data.units.0.total', 0);
        $this->postJson($base.'/book', $free)->assertOk()->assertJsonPath('data.payment', 'voucher')->assertJsonPath('data.status', 'confirmed')->assertJsonPath('data.ends', '2027-01-05 13:45:00');
        $this->withToken('super_admin')->getJson(self::ADMIN.'/members/1')->assertJsonPath('data.items.0.status', 'reserved');
        $this->withToken('user');
        $this->postJson($base.'/book', ['token' => Str::random(64), 'starts' => '2027-01-06 15:00'] + $free)->assertConflict();
        $this->getJson($base.'/bookings/2')->assertOk();
        $this->withToken('super_admin')->getJson($base.'/bookings/2')->assertNotFound();
        $this->postJson(self::ADMIN.'/2/action', ['action' => 'reschedule', 'starts' => '2027-01-05 14:00', 'unit_id' => 1])->assertOk();
        $this->assertDatabaseHas('rental_bookings', ['id' => 2, 'ends' => '2027-01-05 14:45:00']);
        $this->travel(2)->hours();
        $this->postJson(self::ADMIN.'/2/action', ['action' => 'start'])->assertOk();
        $this->postJson(self::ADMIN.'/2/action', ['action' => 'finish'])->assertOk();
        $this->withToken('user')->getJson($base)->assertJsonPath('data.balance', 0)->assertJsonCount(0, 'data.vouchers');
        $this->withToken('super_admin')->getJson(self::ADMIN.'/members/1')->assertJsonPath('data.items.0.status', 'used')->assertJsonPath('data.member.earned', 1);
    }

    public function test_bonus_holds_release_without_allowing_double_use(): void
    {
        $this->activate();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/grant', ['email' => 'user@example.test', 'reward_id' => 1, 'version' => 1, 'request_key' => Str::uuid()->toString()])->assertOk();
        $base = self::MEMBER;
        $bonus = ['voucher_id' => 1] + $this->order;
        $this->withToken('user')->postJson($base.'/book', $bonus)->assertOk()->assertJsonPath('data.ends', '2027-01-05 12:30:00')->assertJsonPath('data.total', 16000);
        $this->getJson($base)->assertJsonCount(0, 'data.vouchers');
        $this->getJson(self::PUB.'/availability?mode=onsite&duration=1&starts=2027-01-05%2012:15')->assertJsonPath('data.units.0.available', false);
        $this->travel(16)->minutes();
        $this->getJson($base)->assertJsonCount(1, 'data.vouchers');
        $this->postJson($base.'/book', ['token' => Str::random(64)] + $bonus)->assertOk();
        $this->postJson($base.'/bookings/1/report', ['paid_at' => '2027-01-05 08:15'])->assertConflict();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/2/action', ['action' => 'cancel', 'note' => 'Pelanggan membatalkan'])->assertOk();
        $this->withToken('user')->getJson($base)->assertJsonCount(1, 'data.vouchers');
        $this->travel(31)->days();
        $this->getJson($base)->assertJsonCount(0, 'data.vouchers');
    }

    public function test_admin_only_settings_and_private_status(): void
    {
        $this->getJson(self::ADMIN)->assertUnauthorized();
        $this->withToken('user')->getJson(self::ADMIN)->assertForbidden();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/settings', ['opens' => 9, 'closes' => 23, 'terms' => 'Testing', 'notify_new' => false,
            'buffer' => 15, 'recipient' => 2, 'holidays' => ['2027-01-06']])->assertOk();
        $this->withToken('super_admin')->post(self::ADMIN.'/qr', ['password' => 'incorrect', 'merchant' => 'A', 'verified' => 1, 'qr' => UploadedFile::fake()->image('test.png', 200, 200)], ['Accept' => 'application/json'])->assertForbidden();
        $this->withoutToken()->postJson(self::PUB.'/book', $this->order)->assertConflict();
        $this->activate();
        $this->postJson(self::PUB.'/book', ['starts' => '2027-01-06 10:00'] + $this->order)->assertConflict();
        $this->postJson(self::PUB.'/book', ['phone' => ''] + $this->order)->assertUnprocessable();
        $this->postJson(self::PUB.'/book', ['total' => 1] + $this->order)->assertConflict();
        $this->postJson(self::PUB.'/book', $this->order)->assertOk()->assertJsonPath('data.remaining', 900)->assertJsonMissingPath('data.phone');
        $this->postJson(self::PUB.'/book', $this->order)->assertOk();
        $this->assertDatabaseCount('rental_bookings', 1);
        $this->assertDatabaseHas('rental_bookings', ['phone' => '6281234567890', 'email' => null]);
        $this->activate('B');
        $this->postJson(self::PUB.'/status', ['token' => $this->order['token']])->assertJsonPath('data.merchant', 'A');
        $this->postJson(self::PUB.'/status', ['token' => Str::random(64)])->assertNotFound();
        $this->withToken('super_admin')->getJson(self::ADMIN)->assertOk()->assertJsonMissingPath('data.bookings.0.token_hash');
    }

    public function test_shared_station_buffers_both_modes_and_service(): void
    {
        $this->activate();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/units', ['code' => 'R02'] + $this->unit)->assertOk();
        $this->withoutToken()->postJson(self::PUB.'/book', $this->order)->assertOk();
        $other = ['token' => Str::random(64), 'phone' => '+628555555555'];
        $this->postJson(self::PUB.'/book', $other + $this->order)->assertConflict();
        $this->postJson(self::PUB.'/book', $other + ['unit_id' => 2] + $this->order)->assertConflict();
        $this->postJson(self::PUB.'/book', $other + ['starts' => '2027-01-05 12:00'] + $this->order)->assertConflict();
        $this->postJson(self::PUB.'/book', $other + ['starts' => '2027-01-05 12:15', 'mode' => 'home', 'duration' => 1, 'total' => 115000] + $this->order)->assertOk()
            ->assertJsonPath('data.ends', '2027-01-06 12:15:00');
        $this->getJson(self::PUB.'/availability?mode=onsite&duration=1&starts=2027-01-05%2015:00')->assertJsonPath('data.units.0.available', false)
            ->assertJsonCount(3, 'data.units.0.alternatives')->assertJsonMissingPath('data.units.0.code')->assertJsonPath('data.units.1.available', true);
        $this->withToken('super_admin')->postJson(self::ADMIN.'/block', ['unit_id' => 1, 'starts' => '2027-01-05 15:00', 'ends' => '2027-01-05 16:00', 'note' => 'Service'])->assertConflict();
        $this->postJson(self::ADMIN.'/2/action', ['action' => 'cancel', 'note' => 'Request'])->assertOk();
        $this->postJson(self::ADMIN.'/block', ['unit_id' => 1, 'starts' => '2027-01-05 15:00', 'ends' => '2027-01-05 16:00', 'note' => 'Service'])->assertOk();
        $this->postJson(self::ADMIN.'/walkin', ['token' => Str::random(64), 'starts' => '2027-01-05 15:00'] + $this->order)->assertConflict();
    }

    public function test_review_and_duplicate_reference(): void
    {
        $this->activate();
        $this->postJson(self::PUB.'/book', $this->order)->assertOk();
        $report = ['token' => $this->order['token'], 'paid_at' => S::now()->format(S::FORMAT), 'reference' => '1234'];
        $this->post(self::PUB.'/report', $report + ['proof' => UploadedFile::fake()->image('proof.png')], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.status', 'review');
        $this->postJson(self::PUB.'/report', $report)->assertOk();
        $this->assertDatabaseCount('rental_notices', 2);
        $this->travel(35)->minutes();
        $other = ['token' => Str::random(64)];
        $this->postJson(self::PUB.'/book', $other + $this->order)->assertConflict();
        $this->artisan('rental:mail')->assertSuccessful();
        $this->assertDatabaseHas('rental_notices', ['status' => 'simulated']);
        $this->withToken('super_admin')->getJson(self::ADMIN.'/1/proof')->assertOk();
        $this->getJson(self::ADMIN)->assertJsonPath('data.bookings.0.overdue', true);
        $verify = ['action' => 'verify', 'reference' => 'TRX-1234'];
        $this->postJson(self::ADMIN.'/1/action', $verify)->assertOk();
        $this->postJson(self::ADMIN.'/1/action', $verify)->assertConflict();
        $this->withoutToken()->postJson(self::PUB.'/book', $other + ['starts' => '2027-01-05 14:00'] + $this->order)->assertOk();
        $this->postJson(self::PUB.'/report', $other + ['paid_at' => S::now()->format(S::FORMAT)])->assertOk();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/2/action', $verify)->assertConflict();
        $this->assertDatabaseHas('rental_bookings', ['id' => 1, 'payment' => 'verified', 'status' => 'confirmed']);
    }

    public function test_late_money_preserves_other_booking_and_can_be_moved(): void
    {
        $this->activate();
        $this->postJson(self::PUB.'/book', $this->order)->assertOk();
        $this->travel(16)->minutes();
        $this->postJson(self::PUB.'/status', $this->order)->assertJsonPath('data.status', 'expired');
        $this->postJson(self::PUB.'/book', ['token' => Str::random(64)] + $this->order)->assertOk();
        $this->postJson(self::PUB.'/report', ['token' => $this->order['token'], 'paid_at' => '2027-01-05 08:10'])->assertOk();
        $this->withToken('super_admin')->postJson(self::ADMIN.'/1/action', ['action' => 'verify', 'reference' => 'PAID-1'])->assertOk();
        $this->assertDatabaseHas('rental_bookings', ['id' => 1, 'status' => 'conflict', 'payment' => 'verified']);
        $this->assertDatabaseHas('rental_bookings', ['id' => 2, 'status' => 'held']);
        $this->postJson(self::ADMIN.'/1/action', ['action' => 'reschedule', 'unit_id' => 1, 'starts' => '2027-01-05 15:00'])->assertOk();
        $this->assertDatabaseHas('rental_bookings', ['id' => 1, 'status' => 'confirmed']);
    }

    public function test_notifications_use_verified_admin_and_do_not_repeat(): void
    {
        $this->activate();
        $this->postJson(self::PUB.'/book', $this->order)->assertOk();
        $this->postJson(self::PUB.'/report', ['token' => $this->order['token'], 'paid_at' => S::now()->format(S::FORMAT)])->assertOk();
        DB::table('rental_settings')->update(['recipient' => 2]);
        // Only the memory mail transport is allowed in this test.
        config(['mail.default' => 'array']);
        $transport = \Illuminate\Support\Facades\Mail::mailer('array')->getSymfonyTransport();
        $this->assertInstanceOf(\Illuminate\Mail\Transport\ArrayTransport::class, $transport);
        $this->app['env'] = 'testing-mail';
        $this->artisan('rental:mail')->assertSuccessful();
        $this->artisan('rental:mail')->assertSuccessful();
        $this->assertCount(1, $transport->messages());
        $mail = $transport->messages()->first()->getOriginalMessage();
        $this->assertSame('super_admin@example.test', $mail->getTo()[0]->getAddress());
        $this->assertStringContainsString('/admin/rental?order=PS-', $mail->getTextBody());
        $this->assertStringNotContainsString($this->order['token'], $mail->getTextBody());
        $this->assertStringNotContainsString('6281234567890', $mail->getTextBody());
        $this->travel(31)->minutes();
        $this->artisan('rental:mail')->assertSuccessful();
        $this->assertCount(2, $transport->messages());
    }

    public function test_cash_extension_across_midnight_and_return(): void
    {
        $this->withToken('super_admin')->postJson(self::ADMIN.'/walkin', ['starts' => '2027-01-05 20:00'] + $this->order)->assertOk();
        $this->travel(12)->hours();
        $this->postJson(self::ADMIN.'/1/action', ['action' => 'start'])->assertOk();
        $this->postJson(self::ADMIN.'/1/action', ['action' => 'extend', 'add' => 3])->assertOk();
        $this->assertDatabaseHas('rental_bookings', ['extra' => 24000, 'ends' => '2027-01-06 01:00:00']);
        $this->postJson(self::ADMIN.'/1/action', ['action' => 'finish'])->assertOk();
        $this->assertDatabaseHas('rental_bookings', ['status' => 'returned']);
    }
}
