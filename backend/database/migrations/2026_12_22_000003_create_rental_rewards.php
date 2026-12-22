<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_rewards', function (Blueprint $t) {
            $t->id();
            $t->string('kind', 12);
            $t->unsignedSmallInteger('minutes');
            $t->unsignedSmallInteger('cost');
            $t->unsignedSmallInteger('days');
            $t->boolean('active')->default(true);
            $t->unsignedInteger('version')->default(1);
        });
        DB::table('rental_rewards')->insert([
            ['kind' => 'bonus', 'minutes' => 30, 'cost' => 3, 'days' => 30],
            ['kind' => 'free', 'minutes' => 60, 'cost' => 5, 'days' => 30],
        ]);
        Schema::create('rental_vouchers', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('member_id');
            $t->unsignedBigInteger('reward_id');
            $t->uuid('request_key')->unique();
            $t->string('kind', 12);
            $t->unsignedSmallInteger('minutes');
            $t->unsignedSmallInteger('cost');
            $t->dateTime('expires');
            $t->dateTime('claimed');
            $t->unsignedBigInteger('booking_id')->nullable()->unique();
            $t->index(['member_id', 'expires']);
        });
        Schema::table('rental_bookings', function (Blueprint $t) {
            $t->unsignedBigInteger('member_id')->nullable();
            $t->unsignedBigInteger('voucher_id')->nullable();
            $t->unsignedSmallInteger('gift_minutes')->default(0);
            $t->index(['member_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('rental_bookings', function (Blueprint $t) {
            $t->dropIndex(['member_id', 'status']);
            $t->dropColumn(['member_id', 'voucher_id', 'gift_minutes']);
        });
        Schema::dropIfExists('rental_vouchers');
        Schema::dropIfExists('rental_rewards');
    }
};
