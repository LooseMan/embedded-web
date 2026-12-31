# Equiply ER図

`backend/equipment/migrations/0001_initial.py` を正として作成したER図です。
このアプリケーションの主要テーブルは、Djangoの命名規則により
`equipment_equipment`、`equipment_pcsnapshot`、`equipment_collectionjob` になります。

```mermaid
erDiagram
    EQUIPMENT ||--o{ PCSNAPSHOT : "has / CASCADE"
    EQUIPMENT ||--o{ COLLECTIONJOB : "has / CASCADE"

    EQUIPMENT {
        uuid id PK
        varchar_120 name
        varchar_120 model "nullable: blank"
        varchar_200 location "nullable: blank"
        inet gateway
        timestamptz last_updated "nullable"
        text last_error "nullable: blank"
        timestamptz created_at
    }

    PCSNAPSHOT {
        bigint id PK
        uuid equipment_id FK
        varchar_120 external_id
        varchar_120 name
        varchar_1 group "A / B / C"
        inet ip
        varchar_80 version
        varchar_80 expected_version "nullable: blank"
        varchar_20 status "default: online"
        timestamptz last_seen "nullable"
    }

    COLLECTIONJOB {
        uuid id PK
        uuid equipment_id FK
        varchar_20 status "QUEUED / RUNNING / SUCCEEDED / FAILED"
        text error_message "nullable: blank"
        timestamptz created_at
        timestamptz finished_at "nullable"
    }
```

## 制約

- `PCSNAPSHOT.equipment_id` と `COLLECTIONJOB.equipment_id` は `EQUIPMENT.id` への外部キーです。
- 親の装置を削除すると、関連するPCスナップショットと収集ジョブも削除されます（`ON DELETE CASCADE`）。
- 1つの装置につき、`QUEUED` または `RUNNING` のジョブは同時に1件だけです。
  PostgreSQLでは `one_active_job_per_equipment` という部分ユニークインデックスとして表現されます。
- `PcSnapshot` は履歴テーブルではなく、取得成功時に装置単位で置き換える現在スナップショットです。

スキーマの生成元はこのER図ではなく、Django migrationです。実DBへ反映する場合は、通常は次を実行してください。

```bash
docker compose up -d postgres
docker compose run --rm backend python manage.py migrate
```

