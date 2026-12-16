# Equiply API設計

## 1. 概要

EquiplyのAPIは、ブラウザから装置情報を参照・登録し、起点PC経由の情報取得ジョブを開始・確認するためのREST APIです。

```text
Angular
  │ HTTP / JSON
  ▼
Django REST API
  ├── 装置・PCキャッシュ
  ├── 取得ジョブ
  └── 起点PC経由の実機取得（今後実装）
        │
        ▼
PostgreSQL
```

通常の画面表示では、実機へ接続せずPostgreSQLに保存されたキャッシュを返します。実機への通信は装置登録時または最新情報取得要求時に限定します。

## 2. 共通仕様

- Base URL: `/api`
- データ形式: `application/json`
- 文字コード: UTF-8
- 日時: ISO 8601形式、UTCを基本とする
- ID: UUID
- ページネーション: MVPでは未導入

### HTTPステータス

| ステータス | 用途 |
|---|---|
| `200 OK` | 取得成功 |
| `201 Created` | 装置登録成功 |
| `202 Accepted` | 非同期ジョブを受け付けた |
| `400 Bad Request` | 入力値不正 |
| `404 Not Found` | 対象が存在しない |
| `409 Conflict` | 排他制御・重複登録など |
| `500 Internal Server Error` | サーバー内部エラー |

## 3. 装置API

### 3.1 装置一覧

```http
GET /api/equipment/
```

レスポンス例：

```json
[
  {
    "id": "2be4b0f6-1db7-4bb8-bd6c-5f68c3b1a001",
    "name": "EX-1001",
    "model": "EX-9000",
    "location": "第1製造棟 / 2F",
    "gateway": "192.168.10.10",
    "last_updated": "2026-12-16T00:42:00Z",
    "last_error": "",
    "pcs": []
  }
]
```

`pcs`の内容を一覧画面で不要とする場合は、将来的に一覧用Serializerと詳細用Serializerを分けます。

### 3.2 装置詳細

```http
GET /api/equipment/{equipment_id}/
```

レスポンス例：

```json
{
  "id": "2be4b0f6-1db7-4bb8-bd6c-5f68c3b1a001",
  "name": "EX-1001",
  "model": "EX-9000",
  "location": "第1製造棟 / 2F",
  "gateway": "192.168.10.10",
  "last_updated": "2026-12-16T00:42:00Z",
  "last_error": "",
  "pcs": [
    {
      "id": 1,
      "name": "EX1001-MAIN",
      "group": "A",
      "ip": "192.168.10.10",
      "status": "online",
      "version": "v4.8.2",
      "expected": "v4.8.2",
      "last_seen": "2026-12-16T00:42:00Z"
    }
  ]
}
```

### 3.3 装置登録

```http
POST /api/equipment/
Content-Type: application/json
```

リクエスト例：

```json
{
  "name": "EX-1005",
  "model": "EX-9000",
  "location": "第1製造棟 / 3F",
  "gateway": "192.168.30.10"
}
```

登録後に起点PCのDBから装置名・機種・PC構成を取得する場合、登録API自体は`202 Accepted`でジョブを返す非同期方式に変更します。現行実装は装置レコードを作成するだけです。

### 3.4 装置削除

```http
DELETE /api/equipment/{equipment_id}/
```

関連するPCスナップショットとジョブは、現在のモデル定義では装置削除に連動して削除されます。

## 4. 取得ジョブAPI

### 4.1 最新情報取得要求

```http
POST /api/equipment/{equipment_id}/refresh/
```

リクエストボディはありません。

受付時のレスポンス例：

```json
{
  "id": "e30d7b27-7078-4b65-b3d8-0fbcc1e1d002",
  "equipment": "2be4b0f6-1db7-4bb8-bd6c-5f68c3b1a001",
  "status": "QUEUED",
  "error_message": "",
  "created_at": "2026-12-16T01:00:00Z",
  "finished_at": null
}
```

同一装置に`QUEUED`または`RUNNING`のジョブがある場合、新規ジョブを作成せず、既存ジョブを返します。これにより同一装置への重複取得を防止します。

### 4.2 ジョブ状態取得

```http
GET /api/jobs/{job_id}/
```

ジョブ状態：

| 状態 | 意味 |
|---|---|
| `QUEUED` | 実行待ち |
| `RUNNING` | 起点PC経由で取得中 |
| `SUCCEEDED` | 全PCの取得とDB反映が成功 |
| `FAILED` | 取得失敗。既存キャッシュは保持 |

成功例：

```json
{
  "id": "e30d7b27-7078-4b65-b3d8-0fbcc1e1d002",
  "equipment": "2be4b0f6-1db7-4bb8-bd6c-5f68c3b1a001",
  "status": "SUCCEEDED",
  "error_message": "",
  "created_at": "2026-12-16T01:00:00Z",
  "finished_at": "2026-12-16T01:00:12Z"
}
```

失敗例：

```json
{
  "id": "e30d7b27-7078-4b65-b3d8-0fbcc1e1d002",
  "equipment": "2be4b0f6-1db7-4bb8-bd6c-5f68c3b1a001",
  "status": "FAILED",
  "error_message": "Gateway 192.168.10.10 is unreachable",
  "created_at": "2026-12-16T01:00:00Z",
  "finished_at": "2026-12-16T01:00:05Z"
}
```

### 4.3 ジョブ一覧

```http
GET /api/jobs/
```

現在は全ジョブを新しい順に返します。将来的には`equipment`、`status`、日時による絞り込みを追加します。

## 5. 実機取得とDB反映の契約

取得処理は、実機通信中にDBトランザクションを保持しない方針です。

```text
1. ジョブをQUEUEDで作成
2. ジョブをRUNNINGへ更新
3. 起点PCへ接続
4. 起点PC経由で全PCの情報を取得
5. 一時結果をメモリまたは一時領域に保持
6. 全PC成功ならDBトランザクション開始
7. PcSnapshotを一括更新
8. Equipment.last_updatedを更新
9. ジョブをSUCCEEDEDへ更新
```

1台でも取得に失敗した場合は、以下のように扱います。

```text
PcSnapshot       更新しない
last_updated     更新しない
last_error       エラー内容を保存
CollectionJob    FAILED
画面             前回のキャッシュ + 取得失敗表示
```

取得成功時の一時結果は、概念的には以下の形式です。

```json
{
  "equipment_id": "2be4b0f6-1db7-4bb8-bd6c-5f68c3b1a001",
  "pcs": [
    {
      "external_id": "a-01",
      "name": "EX1001-MAIN",
      "group": "A",
      "ip": "192.168.10.10",
      "status": "online",
      "version": "v4.8.2",
      "expected_version": "v4.8.2",
      "last_seen": "2026-12-16T01:00:10Z"
    }
  ]
}
```

## 6. 現在の実装との差分

現時点では、以下は設計のみで、実機接続処理は未実装です。

- AngularからDjango APIを呼び出す処理
- `refresh`後のCelery等による非同期実行
- 起点PC経由のPC情報取得
- 取得結果の一時保持
- 全件成功時の`PcSnapshot`一括更新
- PC単位の取得結果・失敗理由

現在の`POST /refresh/`はジョブレコードを作成して`QUEUED`を返すところまでです。

## 7. API確認用ファイル

各APIは [../backend/api.http](../backend/api.http) から実行できます。VS CodeのREST Client拡張を使うと、リクエストごとの`Send Request`から確認できます。
