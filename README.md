# Equiply — ソフトウェア適用管理システム MVP

Angular の画面と Django REST API の最小構成です。画面はAPIが未起動でもサンプルデータで確認できます。

## Dockerで一括起動

リポジトリのルートで以下を実行します。

```bash
docker compose up --build
```

- フロントエンド: http://localhost:4200
- Django API: http://localhost:8000/api/
- PostgreSQL: localhost:5432

停止する場合は `docker compose down` を実行してください。DBデータも削除する場合は `docker compose down -v` を使用します。

## 起動

```bash
cd frontend
npm install
npm start
```

バックエンドを使う場合は、PostgreSQLを起動してから実行します。

```bash
docker compose up -d postgres
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

APIは `/api/equipment/`、取得要求は `/api/equipment/{id}/refresh/`、ジョブ確認は `/api/jobs/{id}/` です。

実機からの取得は `CollectionJob` の生成後にCeleryタスクへ接続する想定です。タスクでは起点PC経由で全PCの一時結果を収集し、全件成功した場合のみ `transaction.atomic()` で `PcSnapshot` と `Equipment.last_updated` を一括更新してください。失敗時は既存スナップショットを変更しません。
