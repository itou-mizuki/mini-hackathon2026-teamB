# イマコレ 🚃

電車に乗ったら、もう迷わない。開いた時点で、今取り組めるタスクが1件表示されます。姿勢と使える時間を変えると、その場で候補が更新されます。

React + Vite + Tailwind CSS / Laravel 12 / PostgreSQL 17。

## まず動かす（Docker Desktopのみ）

GitとDocker Desktopを用意し、Docker Desktopを起動します。初回は実装のある `develop` ブランチを取得して実行します（現在の `main` には実装が入っていません）。Dockerで動かす場合、ホストへのPHP・Composer・Node.jsのインストールや `.env` の作成は不要です。

```sh
git clone --branch develop https://github.com/itou-mizuki/mini-hackathon2026-teamB.git
cd mini-hackathon2026-teamB
docker compose up -d --build
```

[http://localhost:8000](http://localhost:8000) を開きます。初回は「サンプルで試す」か「タスクを追加する」から始めてください。初回ビルドには数分かかります。

```sh
docker compose logs -f app   # 起動ログ
docker compose stop        # データを残して停止
docker compose up -d       # 再起動
```

DBとセッションはDockerボリュームに保存します。`docker compose down -v` は全データを消すので、通常の停止には使用しないでください。ポート8000と54329を使います。

各自のPCで起動して、そのPCのブラウザから開く手順です。別の人に自分の `localhost:8000` のURLを送ってもアクセスできません。スマートフォンや別のPCから共通URLでアクセスする公開環境は、まだ用意していません。初回ビルドにはインターネット接続が必要です。ポートの使用中エラーが出た場合は、8000または54329を使う別のアプリを停止してください。

## 開発する（ホストのPHP・Nodeを使う）

PHP 8.5（pdo_pgsql, mbstring, xml, dom等）、Composer 2、Node.js 22.12以上、Docker Desktopが必要です。依存バージョンはcomposer.lockとpackage-lock.jsonに固定しています。

```sh
docker compose up -d db
cd backend
composer install
cp .env.example .env   # 初回のみ。既存の.envは上書きしない
php artisan key:generate
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

別ターミナルで実行します。

```sh
cd frontend
npm ci
npm run dev
```

開発画面は [http://localhost:5173/app/](http://localhost:5173/app/) 。ViteからLaravelの `/api` にプロキシします。`npm run build` で `backend/public/app` に出力され、Laravel単独でも画面を表示できます。

**DockerのappとホストのLaravelは同時に起動しないでください。** ポート8000が重複します。ホスト開発に切り替える場合は `docker compose stop app` を実行します。

## できること

- 乗車環境・移動時間の選択、前回条件の保存
- 締切・重要度による自動優先順位と、残り時間・重要度を大きく表示する1件のおすすめ
- 立ち姿・時間・端末・重さに合うタスクだけ抽出
- 別候補／もっと軽い候補、ピン留め
- タスクの登録・一覧・並び替え・編集・削除
- 着手／完了／未完了に戻す、完了タスクの確認
- 3項目を中心にした簡易登録、今日／明日の締切選択、日本語エラー表示
- 時間・メモなどの詳細設定と並び替え・絞り込みは必要に応じて展開

## 最短の体験

前回と同じ条件なら、開いた時点で候補が表示され、「これを始める」の1タップで取り組み中になります。姿勢と時間を変えた場合も「おすすめを見る」の操作は不要です。候補がないときには条件変更か候補リセットを案内します。詳しいメモは開始後の画面、または「ほかの操作」から確認できます。

作業そのもの（LINE返信や資料編集）は本人が行います。開始操作は取り組み中状態への変更です。外部アプリの自動操作はしません。

## 検証

```sh
cd backend
php artisan test                        # 独立したインメモリDBで機能テスト
vendor/bin/pint --test                  # PHPスタイル確認
cd ../frontend
npm run build                          # 配布用ビルド
cd ..
node scripts/smoke.mjs                  # 起動中API / PostgreSQL / CSRF / 分離 / CRUD確認
```

PostgreSQLを使う自動テストは、専用の `hitoeki_test` DBに対して実行します。通常のDBにRefreshDatabaseを実行しないでください。詳細は [検証記録](docs/verification.md) を参照。

## 構成と設計

- `frontend/src/main.jsx`：画面・フォーム・画面遷移
- `frontend/src/api.js`：通信・CSRF・エラー処理
- `frontend/src/style.css`：モバイル専用のレイアウト・表示
- `backend/app/Services/TaskPriority.php`：変更しやすい順位計算
- `backend/app/Http/Controllers`：所有範囲の確認・入力検証・CRUD・提案
- `backend/database/migrations`：DBの再現可能な定義
- [新しいUIUXの設計](docs/ux-design.md)
- [要件・判断と資料の対応](docs/requirements.md)
- [API・DBと実装説明](docs/architecture.md)
- [検証記録](docs/verification.md)

## MVPの利用範囲

ローカルで試す個人用MVPです。初期登録やログインを省き、ブラウザのセッションごとにタスクを分離します。同じブラウザ・同じホスト名で利用してください。Cookie削除、30日以上の未使用、別端末への変更では以前のタスクにアクセスできません。サーバー／DBにはデータが残ります。端末をまたぐ継続利用にはアカウント認証とデータ移行が別途必要です。ホスト開発版とDocker版もセッションの保存先・キーが異なり、別のワークスペースになります。

開発用DBのパスワードはローカル専用です。Composeの公開先は127.0.0.1に限定しています。このままインターネットへ公開する用途ではありません。

## Git

`main` → `develop` → `feat/train-task-mvp`。MVP実装を `feat/train-task-mvp` から `develop` にマージし、両ブランチをGitHubへpush済みです。`main` へのマージはまだ行っていません。
