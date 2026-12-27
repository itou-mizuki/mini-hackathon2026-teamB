<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Preserve existing tasks and classification data while removing its use.
        Schema::table('tasks', function (Blueprint $table) {
            $table->unsignedBigInteger('tag_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        // Keep nullable: restoring NOT NULL would break newly registered tasks.
    }
};
