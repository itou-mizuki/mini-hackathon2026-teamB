<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tags', function (Blueprint $table) {
            $table->id();
            $table->uuid('owner_id')->index();
            $table->string('name', 30);
            $table->timestamps();
            $table->unique(['owner_id', 'name']);
        });
        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->uuid('owner_id')->index();
            $table->foreignId('tag_id')->constrained()->restrictOnDelete();
            $table->string('title', 120);
            $table->text('notes')->nullable();
            $table->timestampTz('due_at');
            $table->unsignedSmallInteger('minutes');
            $table->unsignedSmallInteger('importance')->default(3);
            $table->unsignedSmallInteger('weight')->default(2);
            $table->string('device', 10)->default('phone');
            $table->boolean('pinned')->default(false);
            $table->string('status', 20)->default('todo');
            $table->timestampTz('started_at')->nullable();
            $table->timestampTz('completed_at')->nullable();
            $table->timestampsTz();
            $table->index(['owner_id', 'status', 'due_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
        Schema::dropIfExists('tags');
    }
};
