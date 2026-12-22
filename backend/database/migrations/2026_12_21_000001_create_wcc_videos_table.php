<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wcc_videos', function (Blueprint $table) {
            $table->id();
            $table->uuid('asset')->unique();
            $table->string('slug')->unique();
            $table->string('title');
            $table->string('collection', 80);
            $table->text('description')->nullable();
            $table->unsignedInteger('sort_order')->default(100);
            $table->boolean('is_featured')->default(false);
            $table->boolean('is_demo')->default(false);
            $table->boolean('consent')->default(false);
            $table->string('status', 20)->default('uploading');
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedInteger('bytes');
            $table->unsignedInteger('received')->default(0);
            $table->unsignedInteger('duration_ms')->nullable();
            $table->unsignedInteger('cover_ms')->nullable();
            $table->string('error')->nullable();
            $table->timestamps();
            $table->index(['status', 'is_featured', 'sort_order', 'id']);
            $table->index(['status', 'collection']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wcc_videos');
    }
};
