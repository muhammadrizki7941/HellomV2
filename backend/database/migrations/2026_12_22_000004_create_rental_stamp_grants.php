<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rental_stamp_grants', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('member_id');
            $table->unsignedBigInteger('admin_id');
            $table->unsignedSmallInteger('amount');
            $table->string('reason');
            $table->uuid('request_key')->unique();
            $table->dateTime('granted_at');
            $table->index(['member_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rental_stamp_grants');
    }
};
