<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $schema = Schema::connection('invites');
        if (! $schema->hasColumn('themes', 'soundtrack')) {
            $schema->table('themes', fn (Blueprint $t) => $t->string('soundtrack', 40)->nullable());
        }
    }

    public function down(): void
    {
        Schema::connection('invites')->table('themes', fn (Blueprint $t) => $t->dropColumn('soundtrack'));
    }
};
