<?php

namespace Tests\Feature;

use App\Models\Task;
use App\Services\TaskPriority;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class TaskFlowTest extends TestCase
{
    use RefreshDatabase;

    private string $owner = '00000000-0000-4000-8000-000000000001';

    private function workspace(): void
    {
        $this->withSession(['workspace' => $this->owner]);

    }

    private function payload(array $extra = []): array
    {
        return [...['title' => '返信する', 'due_at' => now()->addDay()->toIso8601String(), 'minutes' => 15, 'importance' => 3, 'weight' => 2, 'device' => 'phone'], ...$extra];
    }

    private function task(array $extra = []): Task
    {
        return Task::create(['owner_id' => $this->owner, ...$this->payload($extra)]);
    }

    public function test_registration_edit_start_complete_reopen_delete(): void
    {
        $this->workspace();
        $id = $this->postJson('/api/tasks', $this->payload())->assertCreated()->json('data.id');
        $this->patchJson("/api/tasks/$id", ['title' => '日程に返信'])->assertOk()->assertJsonPath('data.title', '日程に返信');
        $this->patchJson("/api/tasks/$id", ['status' => 'in_progress'])->assertOk()->assertJsonPath('data.status', 'in_progress');
        $this->assertNotNull(Task::find($id)->started_at);
        $this->patchJson("/api/tasks/$id", ['status' => 'completed'])->assertOk();
        $this->assertNotNull(Task::find($id)->completed_at);
        $this->patchJson("/api/tasks/$id", ['status' => 'todo'])->assertOk()->assertJsonPath('data.completed_at', null);
        $this->deleteJson("/api/tasks/$id")->assertNoContent();
        $this->assertDatabaseMissing('tasks', ['id' => $id]);
    }

    public function test_invalid_registration_is_rejected(): void
    {
        $this->workspace();
        $this->postJson('/api/tasks', $this->payload(['title' => '', 'minutes' => 8, 'importance' => 6, 'weight' => 0, 'due_at' => 'oops', 'device' => 'tablet']))->assertUnprocessable()->assertJsonValidationErrors(['title', 'minutes', 'importance', 'weight', 'due_at', 'device']);
        $this->assertDatabaseCount('tasks', 0);
    }

    public function test_new_and_changed_titles_are_limited_to_fifty_characters(): void
    {
        $this->workspace();
        $title = str_repeat('あ', 50);
        $this->postJson('/api/tasks', $this->payload(['title' => $title]))->assertCreated()->assertJsonPath('data.title', $title);
        $this->postJson('/api/tasks', $this->payload(['title' => $title.'い']))->assertUnprocessable()->assertJsonValidationErrors('title');

        $legacy = $this->task(['title' => $title.'う']);
        $this->patchJson("/api/tasks/$legacy->id", ['title' => $legacy->title, 'notes' => 'メモ'])->assertOk()->assertJsonPath('data.title', $legacy->title);
        $this->patchJson("/api/tasks/$legacy->id", ['title' => $title.'え'])->assertUnprocessable()->assertJsonValidationErrors('title');
        $this->patchJson("/api/tasks/$legacy->id", ['title' => $title])->assertOk()->assertJsonPath('data.title', $title);
    }

    public function test_another_workspace_cannot_access_or_assign_data(): void
    {
        $this->workspace();
        $task = $this->task();
        $this->withSession(['workspace' => '00000000-0000-4000-8000-000000000002']);
        $this->getJson('/api/tasks')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/tasks/$task->id")->assertNotFound();
        $this->patchJson("/api/tasks/$task->id", ['title' => '侵入'])->assertNotFound();
        $this->deleteJson("/api/tasks/$task->id")->assertNotFound();
        $created = $this->postJson('/api/tasks', $this->payload())->assertCreated();
        $this->assertSame('00000000-0000-4000-8000-000000000002', Task::find($created->json('data.id'))->owner_id);
    }

    public function test_standing_filters_heavy_pc_long_and_completed_tasks(): void
    {
        $this->workspace();
        $match = $this->task(['minutes' => 15]);
        foreach ([['weight' => 3], ['device' => 'pc'], ['minutes' => 20], ['status' => 'completed']] as $extra) {
            $this->task($extra);
        }
        $this->getJson('/api/recommendation?minutes=15&posture=standing&device=pc')->assertOk()->assertJsonPath('data.id', $match->id)->assertJsonPath('remaining', 1);
    }

    public function test_pc_requires_sitting_and_explicit_device(): void
    {
        $this->workspace();
        $task = $this->task(['device' => 'pc', 'weight' => 5, 'minutes' => 60]);
        $this->getJson('/api/recommendation?minutes=60&posture=sitting&device=phone')->assertJsonPath('data', null);
        $this->getJson('/api/recommendation?minutes=60&posture=sitting&device=pc')->assertJsonPath('data.id', $task->id);
    }

    public function test_priority_uses_deadline_importance_pin_and_stable_tie_break(): void
    {
        $this->travelTo(now()->startOfDay());
        $this->workspace();
        $later = $this->task(['due_at' => now()->addDays(8), 'importance' => 5]);
        $urgent = $this->task(['due_at' => now()->subHour(), 'importance' => 1]);
        $this->getJson('/api/recommendation?minutes=15&posture=standing&device=phone')->assertJsonPath('data.id', $urgent->id);
        $this->patchJson("/api/tasks/$urgent->id", ['status' => 'completed']);
        $pinned = $this->task(['due_at' => $later->due_at, 'importance' => 5, 'pinned' => true]);
        $this->getJson('/api/tasks')->assertJsonPath('data.0.id', $urgent->id);
        $this->getJson('/api/recommendation?minutes=15&posture=standing&device=phone')->assertJsonPath('data.id', $pinned->id);
    }

    public function test_skip_light_filter_empty_and_invalid_conditions(): void
    {
        $this->workspace();
        $task = $this->task();
        $this->getJson("/api/recommendation?minutes=15&posture=standing&device=phone&exclude[]=$task->id")->assertOk()->assertJsonPath('data', null);
        $this->getJson('/api/recommendation?minutes=15&posture=standing&device=phone&max_weight=1')->assertJsonPath('data', null);
        $this->getJson('/api/recommendation?minutes=0&posture=flying&device=phone')->assertUnprocessable();
    }

    public function test_registration_and_bootstrap_do_not_require_or_expose_tags(): void
    {
        $this->workspace();
        $this->getJson('/api/bootstrap')->assertOk()->assertJsonMissingPath('tags');
        $response = $this->postJson('/api/tasks', $this->payload())->assertCreated()->assertJsonMissingPath('data.tag_id')->assertJsonMissingPath('data.tag');
        $this->assertNull(Task::find($response->json('data.id'))->getRawOriginal('tag_id'));
        $this->postJson('/api/tags', ['name' => 'unused'])->assertNotFound();
    }

    public function test_legacy_task_is_preserved_when_tag_is_optional(): void
    {
        $this->workspace();
        $tagId = DB::table('tags')->insertGetId(['owner_id' => $this->owner, 'name' => '旧分類']);
        $task = $this->task();
        DB::table('tasks')->where('id', $task->id)->update(['tag_id' => $tagId]);
        $this->patchJson("/api/tasks/$task->id", ['title' => '分類なしで編集'])->assertOk()->assertJsonMissingPath('data.tag_id')->assertJsonMissingPath('data.tag');
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'tag_id' => $tagId, 'title' => '分類なしで編集']);
        $this->getJson('/api/recommendation?minutes=15&posture=standing&device=phone')->assertOk()->assertJsonPath('data.id', $task->id);
    }

    public function test_demo_is_opt_in_and_never_overwrites_tasks(): void
    {
        $this->workspace();
        $this->assertDatabaseCount('tasks', 0);
        $this->postJson('/api/demo')->assertCreated();
        $this->assertDatabaseCount('tasks', 4);
        $this->postJson('/api/demo')->assertStatus(409);
        $this->assertDatabaseCount('tasks', 4);
    }

    public function test_deadline_thresholds_and_tie_break(): void
    {
        $this->travelTo(now()->startOfDay());
        $this->workspace();
        $priority = new TaskPriority;
        foreach ([[-1, 130], [0, 110], [24, 110], [25, 80], [72, 80], [73, 50], [168, 50], [169, 30]] as [$hours, $score]) {
            $task = $this->task(['due_at' => now()->addHours($hours)]);
            $this->assertSame($score, $priority->describe($task)['priority_score']);
        }
        $first = $this->task(['due_at' => now()->addHours(2)]);
        $second = $this->task(['due_at' => now()->addHours(2)]);
        $this->assertSame($first->id, $priority->ordered(collect([$second, $first]))->first()['id']);
    }

    public function test_deadline_timezone_offsets_are_normalized_on_create_and_edit(): void
    {
        $this->workspace();
        $response = $this->postJson('/api/tasks', $this->payload(['due_at' => '2026-12-28T09:00:00+09:00']))->assertCreated();
        $this->assertSame('2026-12-28T00:00:00.000000Z', $response->json('data.due_at'));
        $id = $response->json('data.id');
        $this->patchJson("/api/tasks/$id", ['due_at' => '2026-12-29T12:30:00+09:00'])->assertOk()->assertJsonPath('data.due_at', '2026-12-29T03:30:00.000000Z');
    }

    public function test_only_title_and_deadline_are_required_and_optional_values_have_defaults(): void
    {
        $this->workspace();
        $due = now()->addDay()->toIso8601String();
        $this->postJson('/api/tasks', ['title' => '返信する', 'due_at' => $due])->assertCreated()
            ->assertJsonPath('data.minutes', 15)->assertJsonPath('data.importance', 3)
            ->assertJsonPath('data.weight', 2)->assertJsonPath('data.device', 'phone')->assertJsonPath('data.pinned', false);
        $this->postJson('/api/tasks', ['title' => '締切なし'])->assertUnprocessable()->assertJsonValidationErrors('due_at');
        $this->postJson('/api/tasks', ['due_at' => $due])->assertUnprocessable()->assertJsonValidationErrors('title');
        $this->postJson('/api/tasks', ['title' => '', 'due_at' => ''])->assertUnprocessable()->assertJsonValidationErrors(['title', 'due_at']);
    }

    public function test_open_ended_duration_is_saved_and_excluded_from_commute_recommendations(): void
    {
        $this->workspace();
        $response = $this->postJson('/api/tasks', $this->payload(['duration_over_60' => true]))->assertCreated()
            ->assertJsonPath('data.minutes', 60)->assertJsonPath('data.duration_over_60', true);
        $id = $response->json('data.id');
        $this->getJson('/api/recommendation?minutes=180&posture=sitting&device=pc')->assertJsonPath('data', null);
        $this->patchJson("/api/tasks/$id", ['title' => '時間未確定のタスク'])->assertOk()->assertJsonPath('data.duration_over_60', true);
        $this->patchJson("/api/tasks/$id", ['duration_over_60' => false, 'minutes' => 60])->assertOk()->assertJsonPath('data.duration_over_60', false);
        $this->getJson('/api/recommendation?minutes=60&posture=sitting&device=phone')->assertJsonPath('data.id', $id);
    }
}
