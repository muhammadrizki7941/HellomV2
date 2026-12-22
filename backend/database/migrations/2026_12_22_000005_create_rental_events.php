<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_events', function (Blueprint $t) {
            $t->id();
            $t->string('title', 120);
            $t->string('location', 200);
            $t->dateTime('starts')->index();
            $t->text('description');
            $t->text('rules')->nullable();
            $t->text('prizes')->nullable();
            $t->string('banner')->nullable();
            $t->unsignedInteger('capacity');
            $t->unsignedInteger('fee');
            $t->string('state', 16)->default('draft');
            $t->unsignedInteger('version')->default(1);
            $t->timestamps();
        });
        Schema::create('rental_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('event_id')->constrained('rental_events');
            $t->unsignedBigInteger('member_id')->nullable()->index();
            $t->string('number', 24)->unique();
            $t->string('token_hash', 64)->unique();
            $t->string('name', 100);
            $t->string('phone', 24);
            $t->string('email', 180)->nullable();
            $t->unsignedInteger('fee');
            $t->string('qr')->nullable();
            $t->string('merchant')->nullable();
            $t->string('status', 16);
            $t->dateTime('hold_until')->nullable();
            $t->string('reference', 100)->nullable();
            $t->string('verified_ref', 100)->nullable()->unique();
            $t->dateTime('registered');
            $t->dateTime('reported')->nullable();
            $t->string('note')->nullable();
            $t->index(['event_id', 'status', 'hold_until']);
            $t->index(['event_id', 'phone']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_entries');
        Schema::dropIfExists('rental_events');
    }
};
