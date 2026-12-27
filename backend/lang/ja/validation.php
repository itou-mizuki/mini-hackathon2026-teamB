<?php

return [
    'required' => ':attributeを入力してください。', 'string' => ':attributeは文字列で入力してください。', 'date' => ':attributeに正しい日時を入力してください。', 'integer' => ':attributeは整数で入力してください。', 'boolean' => ':attributeの値が正しくありません。', 'in' => ':attributeを選択肢から選んでください。', 'exists' => '選択した:attributeが見つかりません。', 'unique' => 'その:attributeはすでにあります。', 'max' => ['string' => ':attributeは:max文字以内で入力してください。', 'array' => ':attributeは:max件以内で指定してください。'], 'between' => ['numeric' => ':attributeは:min〜:maxで指定してください。'], 'min' => ['numeric' => ':attributeは:min以上で指定してください。'],
    'attributes' => ['title' => 'やること', 'notes' => 'メモ', 'tag_id' => 'タグ', 'name' => 'タグ名', 'due_at' => '締切日時', 'minutes' => '時間', 'importance' => '重要度', 'weight' => 'タスクの重さ', 'device' => '必要な端末', 'pinned' => 'ピン留め', 'status' => '状態', 'posture' => '乗車環境', 'max_weight' => '重さの上限'],
];
