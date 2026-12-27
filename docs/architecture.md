# API・DBと実装説明

## 構成

React（ハッシュによる画面遷移）→同一オリジンのLaravel Web API→Eloquent→PostgreSQL。

Viteのビルド成果物をLaravelのpublic/appで配信。開発中はViteが/apiをLaravelへプロキシします。追加のルーター、状態管理、アイコン、UIライブラリは使用していません。SVGアイコンはコード内に定義。

## 画面遷移

```mermaid
flowchart LR
  H[起動・条件変更] -->|自動更新| R[今やること1件]
  R -->|直接開始| D[取り組み中・完了操作]
  D -->|完了| S[完了画面]
  S --> H
  H --> N[登録]
  N --> D
  L[一覧・検索] --> D
  D --> E[編集]
  E --> D
  L --> T[タグ管理]
```

## データ

```mermaid
erDiagram
  TAGS ||--o{ TASKS : classifies
  TAGS {
    bigint id PK
    uuid owner_id
    varchar name
    timestamp created_at
    timestamp updated_at
  }
  TASKS {
    bigint id PK
    uuid owner_id
    bigint tag_id FK
    varchar title
    text notes
    timestamptz due_at
    smallint minutes
    smallint importance
    smallint weight
    varchar device
    boolean pinned
    varchar status
    timestamptz started_at
    timestamptz completed_at
  }
```

タグ名は所有者内で一意。タグ削除は外部キーのrestrictで保護。tasksには所有者・状態・締切の複合索引があります。Laravel標準のusers/cache/jobs等の初期テーブルは未使用。

タスクとタグのowner_idはサーバーのセッションから付与し、リクエストからは受け付けません。全取得・変更でowner_idを照合し、他のセッションのIDは404または422。レスポンスでowner_idは返しません。セッションはHttpOnly Cookieとファイルストレージ、CSRF保護はLaravel標準です。

時刻はISO 8601で通信。フォームのローカル日時をJavaScriptでUTCに変換し、PostgreSQLのtimestamptzへ保存。表示はブラウザのローカルタイムゾーンです。日本の端末では日本時間。

## API

最初に `GET /api/bootstrap` でセッションとCSRFトークンを取得。変更系には `X-CSRF-TOKEN` ヘッダーを付ける。Acceptはapplication/json。

| メソッド | パス | 用途 |
| --- | --- | --- |
| GET | /api/bootstrap | 初期タグ・csrf_token |
| GET | /api/tasks | 所有タスクを優先度順で全件 |
| POST | /api/tasks | 登録（201） |
| GET | /api/tasks/{id} | 詳細 |
| PATCH | /api/tasks/{id} | 部分更新・着手・完了・復帰 |
| DELETE | /api/tasks/{id} | 削除（204） |
| GET | /api/recommendation | 条件に合う1件、またはdata:null |
| POST | /api/tags | タグ作成 |
| PATCH | /api/tags/{id} | タグ改名 |
| DELETE | /api/tags/{id} | 未使用タグ削除 |
| POST | /api/demo | 空のワークスペースにのみサンプル4件追加 |
| GET | /up | 稼働確認 |

登録例：

```json
{"title":"日程に返信する","tag_id":1,"due_at":"2026-12-28T09:00:00+09:00","minutes":5,"importance":4,"weight":1,"device":"phone","notes":"候補日を確認する","pinned":false}
```

作成・詳細・更新は `{"data": {...}}`、一覧は `{"data": [...]}`。タスクにはtag・priority_score・reasonsを付加します。推荐のクエリはminutes=15、posture=standing|sitting、device=phone|pc、任意max_weight=1〜5、exclude[]=id。remainingは除外後の候補件数です。

入力不正422、非所有／存在しないID404、サンプル追加の競合409、CSRF不正419、レート超過429（1分120リクエスト）。

状態はtodo／in_progress／completed。初回開始時にstarted_at、完了時にcompleted_atを記録。未完了への復帰で完了日時を消去し、todoへ戻す場合は開始日時も消去します。ユーザーにタイマーは表示しません。

## 主なコードの読み方

- `App`：APIデータ、乗車条件、画面状態を持つ。`act`で変更中の連打を防ぎ、成功時だけ再取得する。
- `TaskForm`：入力を手元のstateに保持。選択・スライダー・入力例で登録の負担を減らす。キャンセルで破棄。
- `TagManager`：追加・名称変更・削除。失敗理由は共通バナーで表示。
- `api.js`：fetchをまとめ、CookieとCSRFを送る。419時はトークン更新後にユーザーへ再操作を促し、変更リクエストの自動再送をしない。
- `Workspace`：匿名ワークスペースIDの作成。`TaskController`：所有範囲・入力検証・CRUD・推薦候補の抽出。
- `TaskPriority`：候補ごとのスコアと理由を計算し、安定した順序で並べる。画面ごとに異なる式を持たせない。

## 開発時の注意

専用の認証アカウントはありません。ブラウザのセッションが利用者を識別します。ログイン、バックアップ／復旧、データエクスポート、ページネーション、タスク数増加時のSQL側ランキング、並行編集の競合解決は今後の課題です。

公式導入手順の確認先：[Laravel](https://laravel.com/docs/12.x/installation)、[Vite](https://vite.dev/guide/)、[Tailwind CSS](https://tailwindcss.com/docs/installation/using-vite)。

## 起動画面の自動提案

起動時・姿勢変更・時間変更・タスク更新・1分ごとの時刻更新で、Laravelの既存recommendation APIから1件を取得する。順位計算は引き続きサーバー側に集約し、クライアントで別のスコアを作らない。

取得条件とタスク更新世代をキーにし、古い条件の結果は開始できないよう即座に無効化。effectのcleanupで遅れて到着したレスポンスも破棄する。取得中・通信失敗・該当なしを別々に表示し、条件不一致のタスクや仮データで埋めない。

## 現行仕様への更新：タグ廃止と必須項目

現在のAPIはタグを返さず、/api/tagsの作成・更新・削除も提供しない。bootstrapはCSRFトークンのみ返す。旧tagsテーブルとtasks.tag_idは既存情報の保全のためだけに残す。新しい互換マイグレーションでtag_idをnullableにし、新規タスクはNULLで登録する。

登録時の必須はtitleとdue_atのみ。minutes=15、importance=3、weight=2、device=phone、pinned=falseを任意項目の初期値として使用。締切なしの登録は422。過去の本文中のタグ関連API・必須項目はこの現行仕様が優先する。
