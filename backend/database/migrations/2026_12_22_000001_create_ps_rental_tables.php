<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_settings', function (Blueprint $t) {
            $t->id();
            $t->unsignedTinyInteger('opens')->default(9);
            $t->unsignedTinyInteger('closes')->default(22);
            $t->unsignedSmallInteger('buffer')->default(15);
            $t->text('holidays')->nullable();
            $t->text('terms');
            $t->string('merchant')->nullable();
            $t->string('qr')->nullable();
            $t->unsignedBigInteger('recipient')->nullable();
            $t->boolean('notify_new')->default(false);
        });
        DB::table('rental_settings')->insert(['id' => 1, 'terms' => 'Datang sesuai jadwal. Hubungi admin untuk pembatalan atau perubahan jadwal. Deposit dikembalikan setelah perlengkapan diperiksa.']);
        Schema::create('rental_units', function (Blueprint $t) {
            $t->id();
            $t->string('code', 40)->unique();
            $t->string('name', 80);
            $t->string('station', 60)->nullable();
            $t->string('equipment');
            $t->unsignedTinyInteger('pads');
            $t->unsignedInteger('hourly');
            $t->unsignedInteger('daily');
            $t->unsignedInteger('deposit');
            $t->boolean('active')->default(true);
            $t->boolean('demo')->default(false);
            $t->string('photo')->nullable();
        });
        Schema::create('rental_bookings', function (Blueprint $t) {
            $t->id();
            $t->foreignId('unit_id')->constrained('rental_units');
            $t->string('number', 30)->unique();
            $t->string('token_hash', 64)->nullable()->unique();
            $t->string('mode', 12);
            $t->string('unit_name', 80);
            $t->string('station', 60)->nullable();
            // Local wall clock timestamps in Asia/Jakarta, independent of the app timezone.
            foreach (['starts', 'ends', 'release_at', 'hold_until', 'reported', 'paid_at', 'returned'] as $field) {
                $t->dateTime($field)->nullable();
            }
            $t->index(['unit_id', 'starts', 'release_at']);
            $t->index(['station', 'starts', 'release_at']);
            $t->string('status', 20);
            $t->string('payment', 20);
            $t->string('name', 100)->nullable();
            $t->string('phone', 20)->nullable()->index();
            $t->string('email')->nullable();
            $t->unsignedInteger('rate')->default(0);
            $t->unsignedInteger('duration')->default(0);
            $t->unsignedInteger('deposit')->default(0);
            $t->unsignedInteger('total')->default(0);
            $t->unsignedInteger('extra')->default(0);
            $t->boolean('deposit_returned')->default(false);
            $t->text('terms')->nullable();
            $t->string('qr')->nullable();
            $t->string('merchant')->nullable();
            $t->string('reference', 100)->nullable();
            $t->string('verified_ref', 100)->nullable()->unique();
            $t->string('proof')->nullable();
            $t->string('note')->nullable();
            $t->boolean('demo')->default(false);
            $t->timestamps();
        });
        Schema::create('rental_notices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('booking_id')->constrained('rental_bookings');
            $t->string('event', 32);
            $t->unique(['booking_id', 'event']);
            $t->unsignedTinyInteger('attempts')->default(0);
            $t->string('status', 24)->default('pending');
            $t->dateTime('due');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['notices', 'bookings', 'units', 'settings'] as $table) {
            Schema::dropIfExists('rental_'.$table);
        }
    }
};
