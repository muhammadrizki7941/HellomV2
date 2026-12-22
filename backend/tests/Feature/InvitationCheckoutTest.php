<?php

namespace Tests\Feature;

use Database\Seeders\InvitationSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class InvitationCheckoutTest extends TestCase
{
    public function test_guest_can_register_and_place_order_with_the_returned_session(): void
    {
        $this->assertSame(':memory:', DB::connection()->getDatabaseName());
        config(['database.connections.invites' => ['driver' => 'sqlite', 'database' => ':memory:']]);
        $this->assertSame(':memory:', DB::connection('invites')->getDatabaseName());
        Queue::fake();
        Mail::fake();
        Http::fake();
        foreach (['create_users_table', 'create_organizations_table', 'create_organization_user_table',
            'create_categories_table', 'create_apps_table', 'create_plans_table', 'create_api_tokens_table',
            'create_audit_logs_table', 'create_ps_rental_tables', 'create_invitation_tables',
            'create_entitlements_table', 'add_business_profile_to_organizations', 'create_outlets_table',
            'create_pos_staff_management_tables'] as $migration) {
            (require glob(database_path('migrations/*_'.$migration.'.php'))[0])->up();
        }
        Schema::table('users', function ($table) {
            $table->string('role');
            $table->string('phone')->nullable();
            $table->string('username')->nullable();
            $table->unsignedBigInteger('current_organization_id')->nullable();
            $table->timestamp('last_login_at')->nullable();
        });
        Schema::table('categories', fn ($table) => $table->string('tenant_id'));
        (new InvitationSeeder)->run();

        $api = '/api/v1/hellom';
        $credentials = ['email' => 'pasangan@example.test', 'password' => 'demo-test-123'];
        $account = $credentials + ['name' => 'Ayu & Bima', 'organization_name' => 'Undangan Ayu & Bima'];
        $session = $this->postJson("$api/auth/register", $account)->assertCreated()->json('data');
        $this->postJson("$api/auth/register", $account)->assertUnprocessable()->assertJsonValidationErrors(['email']);
        $order = ['slug' => 'pendopo-senja', 'version' => 1, 'request_key' => Str::uuid()->toString(),
            'bride' => 'Ayu', 'groom' => 'Bima', 'assisted' => false];
        $url = "$api/invitations/orders";
        $this->withToken($session['token'])->getJson("$api/auth/me")->assertOk()->assertJsonPath('data.email', $credentials['email']);
        $id = $this->withToken($session['token'])->postJson($url, $order)->assertOk()->json('data.id');
        $this->withToken($session['token'])->postJson($url, $order)->assertOk()->assertJsonPath('data.id', $id);
        $this->assertDatabaseCount('invite_orders', 1);
        $this->assertDatabaseHas('invite_orders', ['id' => $id, 'owner' => $session['user']['id'], 'state' => 'pending']);
        $this->assertSame(['bride' => 'Ayu', 'groom' => 'Bima'], json_decode(DB::table('invite_orders')->value('brief'), true));

        $login = $this->postJson("$api/auth/login", ['identifier' => $credentials['email'], 'password' => $credentials['password']])->assertOk();
        $this->withToken($login->json('data.token'))->getJson($url)->assertOk()->assertJsonPath('data.0.id', $id)->assertJsonPath('data.0.theme.slug', 'pendopo-senja');
    }
}
