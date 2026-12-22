<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $db = Schema::connection('invites');
        if (! $db->hasTable('themes')) {
            $db->create('themes', function (Blueprint $t) {
                $t->id();
                $t->string('slug')->unique();
                $t->string('name', 80);
                $t->string('design', 24);
                $t->string('color', 7);
                $t->string('font', 20);
                $t->string('description');
                $t->string('sections');
                $t->string('cover')->nullable();
                $t->unsignedInteger('price');
                $t->unsignedInteger('assistance');
                $t->unsignedSmallInteger('days');
                $t->unsignedInteger('version')->default(1);
                $t->boolean('active')->default(false);
                $t->timestamps();
            });
        }
        if (! $db->hasTable('projects')) {
            $db->create('projects', function (Blueprint $t) {
                $t->id();
                $t->unsignedBigInteger('order_id')->unique();
                $t->unsignedBigInteger('owner')->index();
                $t->string('slug')->unique();
                $t->unsignedInteger('revision')->default(1);
                $t->json('draft');
                $t->json('published')->nullable();
                $t->boolean('private')->default(false);
                $t->boolean('rsvp')->default(true);
                $t->dateTime('expires_at');
                $t->timestamps();
            });
        }
        if (! $db->hasTable('revisions')) {
            $db->create('revisions', function (Blueprint $t) {
                $t->id();
                $t->unsignedBigInteger('project_id');
                $t->unsignedBigInteger('editor');
                $t->unsignedInteger('revision');
                $t->json('data');
                $t->timestamp('created_at');
                $t->unique(['project_id', 'revision']);
            });
        }
        if (! $db->hasTable('guests')) {
            $db->create('guests', function (Blueprint $t) {
                $t->id();
                $t->unsignedBigInteger('project_id')->index();
                $t->string('name', 100);
                $t->string('secret', 64)->unique();
                $t->boolean('revoked')->default(false);
                $t->timestamps();
            });
        }
        if (! $db->hasTable('responses')) {
            $db->create('responses', function (Blueprint $t) {
                $t->id();
                $t->unsignedBigInteger('project_id')->index();
                $t->unsignedBigInteger('guest_id')->nullable()->unique();
                $t->string('name', 100);
                $t->string('attendance', 12);
                $t->unsignedTinyInteger('people');
                $t->text('message')->nullable();
                $t->boolean('approved')->default(false);
                $t->timestamps();
            });
        }
        if (! $db->hasTable('media')) {
            $db->create('media', function (Blueprint $t) {
                $t->id();
                $t->unsignedBigInteger('project_id')->nullable()->index();
                $t->string('key', 64)->unique();
                $t->string('type', 20);
                $t->string('name');
                $t->text('notes')->nullable();
                $t->unsignedInteger('bytes');
                $t->unsignedInteger('received')->default(0);
                $t->unsignedBigInteger('creator')->nullable();
                $t->timestamps();
            });
        }
        Schema::create('invite_orders', function (Blueprint $t) {
            $t->id();
            $t->string('number', 32)->unique();
            $t->uuid('request_key')->unique();
            $t->unsignedBigInteger('owner')->index();
            $t->boolean('assisted');
            $t->json('theme');
            $t->json('brief')->nullable();
            $t->unsignedInteger('total');
            $t->string('state', 20)->index();
            $t->string('merchant')->nullable();
            $t->string('qr')->nullable();
            $t->string('reported_ref', 100)->nullable();
            $t->string('verified_ref', 100)->nullable()->unique();
            $t->dateTime('paid_at')->nullable();
            $t->string('note')->nullable();
            $t->boolean('demo')->default(false);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invite_orders');
        foreach (['media', 'responses', 'guests', 'revisions', 'projects', 'themes'] as $name) {
            Schema::connection('invites')->dropIfExists($name);
        }
    }
};
