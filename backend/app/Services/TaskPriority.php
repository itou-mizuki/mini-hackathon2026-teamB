<?php

namespace App\Services;

use App\Models\Task;

class TaskPriority
{
    public function describe(Task $task): array
    {
        $hours = now()->diffInHours($task->due_at, false);
        [$urgency, $reason] = match (true) {
            $hours < 0 => [100, '締切を過ぎています'],
            $hours <= 24 => [80, '24時間以内に締切です'],
            $hours <= 72 => [50, '3日以内に締切です'],
            $hours <= 168 => [20, '1週間以内に締切です'],
            default => [0, '先の予定を少しずつ進められます'],
        };

        return [...$task->toArray(), 'priority_score' => $urgency + $task->importance * 10 + ($task->pinned ? 15 : 0),
            'reasons' => array_values(array_filter([$reason, $task->importance >= 4 ? 'あなたの重要度が高いタスクです' : null, $task->pinned ? 'ピン留めしたタスクです' : null]))];
    }

    public function ordered($tasks)
    {
        return $tasks->map(fn ($task) => $this->describe($task))->sort(function ($a, $b) {
            return ($b['priority_score'] <=> $a['priority_score']) ?: (strcmp($a['due_at'], $b['due_at']) ?: ($a['id'] <=> $b['id']));
        })->values();
    }
}
