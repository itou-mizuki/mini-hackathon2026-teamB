<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Task extends Model
{
    protected $fillable = ['owner_id', 'title', 'notes', 'due_at', 'minutes', 'duration_over_60', 'importance', 'weight', 'device', 'pinned', 'status', 'started_at', 'completed_at'];

    protected $hidden = ['owner_id', 'tag_id'];

    protected function casts(): array
    {
        return ['due_at' => 'datetime', 'started_at' => 'datetime', 'completed_at' => 'datetime', 'pinned' => 'boolean', 'duration_over_60' => 'boolean', 'minutes' => 'integer', 'importance' => 'integer', 'weight' => 'integer'];
    }
}
