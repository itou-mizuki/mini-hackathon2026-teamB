<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Services\TaskPriority;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TaskController extends Controller
{
    private function owner(Request $request): string
    {
        return $request->session()->get('workspace');
    }

    private function tasks(Request $request)
    {
        return Task::where('owner_id', $this->owner($request));
    }

    public function bootstrap(Request $request)
    {
        return ['csrf_token' => csrf_token()];
    }

    public function index(Request $request, TaskPriority $priority)
    {
        return ['data' => $priority->ordered($this->tasks($request)->get())];
    }

    public function show(Request $request, int $id, TaskPriority $priority)
    {
        return ['data' => $priority->describe($this->tasks($request)->findOrFail($id))];
    }

    private function rules(Request $request, ?Task $task = null): array
    {
        $required = $task ? 'sometimes' : 'required';
        $titleRules = [$required, 'required', 'string'];

        if ($task === null || $request->input('title') !== $task->title) {
            $titleRules[] = 'max:50';
        }

        return [
            'title' => $titleRules, 'notes' => ['nullable', 'string', 'max:5000'],
            'due_at' => [$required, 'required', 'date'], 'minutes' => ['sometimes', 'integer', Rule::in([5, 10, 15, 20, 30, 45, 60])],
            'importance' => ['sometimes', 'integer', 'between:1,5'], 'weight' => ['sometimes', 'integer', 'between:1,5'],
            'device' => ['sometimes', Rule::in(['phone', 'pc'])], 'pinned' => ['sometimes', 'boolean'],
            'duration_over_60' => ['sometimes', 'boolean'],
            'status' => ['sometimes', Rule::in(['todo', 'in_progress', 'completed'])],
        ];
    }

    public function store(Request $request, TaskPriority $priority)
    {
        $data = $request->validate($this->rules($request));
        $data['due_at'] = Carbon::parse($data['due_at'])->utc();
        unset($data['status']);
        if ($data['duration_over_60'] ?? false) {
            $data['minutes'] = 60;
        }
        $task = Task::create(['minutes' => 15, 'importance' => 3, 'weight' => 2, 'device' => 'phone', 'pinned' => false, ...$data, 'owner_id' => $this->owner($request)]);

        return response()->json(['data' => $priority->describe($task)], 201);
    }

    public function update(Request $request, int $id, TaskPriority $priority)
    {
        $task = $this->tasks($request)->findOrFail($id);
        $data = $request->validate($this->rules($request, $task));
        if (isset($data['due_at'])) {
            $data['due_at'] = Carbon::parse($data['due_at'])->utc();
        }
        if (isset($data['status'])) {
            $data['completed_at'] = $data['status'] === 'completed' ? ($task->completed_at ?? now()) : null;
            if ($data['status'] === 'in_progress') {
                $data['started_at'] = $task->started_at ?? now();
            }
            if ($data['status'] === 'todo') {
                $data['started_at'] = null;
            }
        }
        if ($data['duration_over_60'] ?? $task->duration_over_60) {
            $data['minutes'] = 60;
        }
        $task->update($data);

        return ['data' => $priority->describe($task->fresh())];
    }

    public function destroy(Request $request, int $id)
    {
        $this->tasks($request)->findOrFail($id)->delete();

        return response()->noContent();
    }

    public function recommend(Request $request, TaskPriority $priority)
    {
        $data = $request->validate(['minutes' => ['required', 'integer', 'between:1,180'], 'posture' => ['required', Rule::in(['standing', 'sitting'])], 'device' => ['required', Rule::in(['phone', 'pc'])], 'max_weight' => ['sometimes', 'integer', 'between:1,5'], 'exclude' => ['sometimes', 'array', 'max:500'], 'exclude.*' => ['integer', 'min:1']]);
        $limit = min($data['max_weight'] ?? 5, $data['posture'] === 'standing' ? 2 : 5);
        $query = $this->tasks($request)->where('status', '!=', 'completed')->where('duration_over_60', false)->where('minutes', '<=', $data['minutes'])->where('weight', '<=', $limit)->whereNotIn('id', $data['exclude'] ?? []);
        if ($data['posture'] === 'standing' || $data['device'] === 'phone') {
            $query->where('device', 'phone');
        }
        $items = $priority->ordered($query->get());
        $task = $items->first();
        if ($task) {
            $task['reasons'][] = $task['minutes'].'分で取り組めて、今の環境に合っています';
        }

        return ['data' => $task, 'remaining' => $items->count(), 'message' => $task ? null : '今の条件に合うタスクはありません。時間や環境を変更するか、タスクを追加しましょう。'];
    }

    public function demo(Request $request)
    {
        $owner = $this->owner($request);
        abort_if($this->tasks($request)->exists(), 409, 'タスクがあるため、サンプルは追加できません。');
        DB::transaction(function () use ($owner) {
            foreach ([
                ['サークルの練習日程に返信する', 5, 5, 1, 'phone', 6, 'グループの候補日を確認して、参加できる日を返信する。'],
                ['Instagram投稿の文章を考える', 15, 4, 2, 'phone', 30, '次回イベントの魅力が伝わる紹介文を下書きする。'],
                ['広報ミーティングの資料をつくる', 45, 4, 4, 'pc', 54, '前回の振り返りと、次月の広報スケジュールをまとめる。'],
                ['イベントの告知内容を確認する', 10, 3, 1, 'phone', 72, '日時・会場・申し込み方法の表記を確認する。'],
            ] as [$title,$minutes,$importance,$weight,$device,$hours,$notes]) {
                Task::create(['owner_id' => $owner, 'title' => $title, 'minutes' => $minutes, 'importance' => $importance, 'weight' => $weight, 'device' => $device, 'due_at' => now()->addHours($hours), 'notes' => $notes]);
            }
        });

        return response()->json(['message' => 'サンプルを追加しました'], 201);
    }
}
