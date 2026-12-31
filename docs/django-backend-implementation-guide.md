# Djangoバックエンド実装手順書

## 1. この手順書の目的

Django初心者が、このリポジトリのバックエンドにAPIやデータモデルを追加するときの進め方をまとめた手順書です。

このプロジェクトは、次の構成で動作します。

```text
Angularフロントエンド
  ↓ HTTP / JSON
Django REST Framework
  ↓ ORM
PostgreSQL
```

バックエンドのアプリケーションコードは `backend/equipment/` にあります。現在は、装置・装置内PCのスナップショット・情報取得ジョブをREST APIとして提供しています。

## 2. 事前準備

### 2.1 必要なもの

- Docker Desktop
- Docker Compose
- Git
- APIを直接確認する場合はVS CodeのREST Clientなど

Pythonをローカルで実行する場合は、プロジェクトのPython依存関係も必要です。ただし、このプロジェクトではDockerでの実行を基本とします。

### 2.2 バックエンドを起動する

リポジトリのルートで、PostgreSQLとDjangoを起動します。

```bash
docker compose up -d postgres backend
```

起動後、APIは次のURLで確認できます。

```text
http://localhost:8000/api/
```

ログを確認する場合は次を実行します。

```bash
docker compose logs -f backend
```

停止する場合は次を実行します。

```bash
docker compose stop backend postgres
```

### 2.3 コンテナ内でDjangoコマンドを実行する

Djangoの管理コマンドは、バックエンドコンテナ内で実行します。

```bash
docker compose exec backend python manage.py <command>
```

例:

```bash
docker compose exec backend python manage.py showmigrations
```

## 3. このプロジェクトのバックエンド構成

```text
backend/
├── manage.py                    # Django管理コマンドの入口
├── config/
│   ├── settings.py              # Django全体の設定
│   ├── urls.py                  # プロジェクト全体のURL
│   └── wsgi.py                  # WSGIエントリーポイント
└── equipment/
    ├── models.py                # DBテーブルとリレーション
    ├── serializers.py           # JSONとの変換
    ├── views.py                 # APIの処理
    ├── urls.py                  # equipment APIのルーティング
    └── migrations/              # DBスキーマの変更履歴
```

処理の流れは次のとおりです。

```text
HTTPリクエスト
  ↓
config/urls.py
  ↓
equipment/urls.py のRouter
  ↓
ViewSet
  ↓
Serializer ←→ Model
  ↓
PostgreSQL
```

## 4. Djangoの基本をこのプロジェクトで理解する

### 4.1 Modelはデータベースの構造を担当する

`backend/equipment/models.py` のModelが、PostgreSQLのテーブル構造を表します。

現在の主なModelは次の3つです。

| Model | 役割 |
|---|---|
| `Equipment` | 装置本体 |
| `PcSnapshot` | 装置内PCの最新スナップショット |
| `CollectionJob` | 装置情報の取得ジョブ |

例:

```python
class Equipment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=120)
    gateway = models.GenericIPAddressField()
    created_at = models.DateTimeField(auto_now_add=True)
```

- `UUIDField`: 外部公開するIDに連番ではなくUUIDを使う
- `CharField`: 文字列
- `GenericIPAddressField`: IPv4またはIPv6
- `DateTimeField`: 日時
- `ForeignKey`: 他のModelとの関連
- `related_name`: 逆方向から関連データへアクセスする名前
- `on_delete=models.CASCADE`: 親データ削除時に子データも削除する設定

### 4.2 Modelを変更したらMigrationを作る

Modelを変更しただけではPostgreSQLのテーブルは変わりません。必ずmigrationを作成し、適用します。

```bash
docker compose exec backend python manage.py makemigrations
docker compose exec backend python manage.py migrate
```

作成されたmigrationは `backend/equipment/migrations/` に保存されます。

確認:

```bash
docker compose exec backend python manage.py showmigrations
```

ルール:

- 適用済みmigrationを直接編集しない
- 変更が必要な場合は新しいmigrationを作る
- migrationファイルはGitに含める
- Model変更とmigration作成をセットで行う
- 本番DBで破壊的変更を行う場合は、データ移行方法を先に検討する

### 4.3 SerializerはModelとJSONの変換を担当する

`backend/equipment/serializers.py` のSerializerが、ModelをJSONへ変換し、リクエストJSONを検証します。

```python
class EquipmentSerializer(serializers.ModelSerializer):
    pcs = PcSerializer(many=True, read_only=True)

    class Meta:
        model = Equipment
        fields = [
            'id',
            'name',
            'model',
            'location',
            'gateway',
            'last_updated',
            'last_error',
            'pcs',
        ]
```

APIに公開する項目は、Serializerの`fields`で明示します。Modelに追加しただけでAPIへ公開されるとは限りません。

APIのキー名を変える場合は、Serializerで変換します。

```python
expected = serializers.CharField(source='expected_version')
```

このプロジェクトでは、DBの`expected_version`をAPIの`expected`として返しています。

### 4.4 ViewSetはAPIの処理を担当する

`backend/equipment/views.py` のViewSetが、一覧・詳細・作成・更新・削除などの処理を担当します。

```python
class EquipmentViewSet(viewsets.ModelViewSet):
    queryset = Equipment.objects.prefetch_related('pcs').all().order_by('name')
    serializer_class = EquipmentSerializer
```

`ModelViewSet`を使うと、次の標準APIが自動的に提供されます。

| HTTP | URL | 用途 |
|---|---|---|
| `GET` | `/api/equipment/` | 一覧 |
| `POST` | `/api/equipment/` | 作成 |
| `GET` | `/api/equipment/<id>/` | 詳細 |
| `PUT` | `/api/equipment/<id>/` | 全体更新 |
| `PATCH` | `/api/equipment/<id>/` | 部分更新 |
| `DELETE` | `/api/equipment/<id>/` | 削除 |

標準CRUD以外の操作は`@action`で追加します。

```python
@action(detail=True, methods=['post'])
def refresh(self, request, pk=None):
    equipment = self.get_object()
    # 装置情報を取得する処理
    return Response(result)
```

### 4.5 URLはRouterで登録する

`backend/equipment/urls.py` では、ViewSetをRouterへ登録します。

```python
router = DefaultRouter()
router.register('equipment', EquipmentViewSet, basename='equipment')
router.register('jobs', JobViewSet, basename='jobs')
urlpatterns = router.urls
```

`backend/config/urls.py` で、equipmentアプリのURLに `/api/` を付けています。

```python
urlpatterns = [path('api/', include('equipment.urls'))]
```

新しいViewSetやEndpointを追加した場合は、URLが意図した形になっているか確認します。

## 5. 実装前に調べること

いきなりModelやViewを書かず、次の順に確認します。

1. APIの利用者と目的を決める
2. 一覧・詳細・作成・更新・削除のどれが必要か決める
3. リクエストJSONとレスポンスJSONを決める
4. 既存Modelとのリレーションを決める
5. 既存の似たViewSet、Serializer、Modelを確認する
6. 権限、入力検証、エラー、重複登録の扱いを決める
7. migrationで既存データに影響がないか確認する

既存APIの一覧は `docs/api-design.md`、呼び出し例は `backend/api.http` で確認できます。

## 6. 新しい機能を実装する手順

ここでは、装置ごとの利用予定を追加する場合を例にします。

### 手順1: データ構造を決める

利用予定には、少なくとも次の情報が必要です。

| 項目 | 例 |
|---|---|
| 対象装置 | `Equipment` |
| 件名 | `試験運転` |
| 開始日時 | `2026-12-31T09:00:00+09:00` |
| 終了日時 | `2026-12-31T11:30:00+09:00` |
| 利用者 | `田中 太郎` |
| 状態 | `reserved` / `cancelled` |
| 備考 | 任意の説明 |

例:

```python
class EquipmentSchedule(models.Model):
    equipment = models.ForeignKey(
        Equipment,
        related_name='schedules',
        on_delete=models.CASCADE,
    )
    title = models.CharField(max_length=160)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    owner = models.CharField(max_length=120)
    status = models.CharField(max_length=20, default='reserved')
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

日時は文字列ではなく`DateTimeField`で保存します。Djangoの設定では`USE_TZ = True`を使用しているため、タイムゾーンを意識して扱います。

### 手順2: DB制約と入力検証を決める

利用予定では、アプリケーションのチェックだけでなく、可能な範囲でDB制約も使います。

重複予約を禁止する場合は、次の観点を確認します。

- 同じ装置だけ重複を禁止するのか
- 予定の状態が`cancelled`なら重複扱いしないのか
- 終了時刻と次の開始時刻が同じ場合は許可するのか
- 日付をまたぐ予定を許可するのか
- 同時リクエストで二重登録されないか

時間帯の重複は単純な`UniqueConstraint`だけでは表現しづらいため、SerializerやViewの検証に加えて、`transaction.atomic()`と適切なロックを検討します。

### 手順3: Migrationを作る

```bash
docker compose exec backend python manage.py makemigrations equipment
docker compose exec backend python manage.py migrate
```

Migrationを確認してから、API実装へ進みます。

### 手順4: Serializerを作る

```python
class EquipmentScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = EquipmentSchedule
        fields = [
            'id',
            'equipment',
            'title',
            'starts_at',
            'ends_at',
            'owner',
            'status',
            'note',
        ]

    def validate(self, attrs):
        if attrs['starts_at'] >= attrs['ends_at']:
            raise serializers.ValidationError(
                {'ends_at': '終了日時は開始日時より後にしてください。'}
            )
        return attrs
```

入力検証は次の場所を使い分けます。

- Model: どこから保存しても守るべきデータ制約
- Serializer: API入力に固有の検証、エラーメッセージ
- View: 権限、現在の状態、複数Modelにまたがる処理

### 手順5: ViewSetを作る

```python
class EquipmentScheduleViewSet(viewsets.ModelViewSet):
    serializer_class = EquipmentScheduleSerializer

    def get_queryset(self):
        equipment_id = self.request.query_params.get('equipment')
        queryset = EquipmentSchedule.objects.select_related('equipment')
        if equipment_id:
            queryset = queryset.filter(equipment_id=equipment_id)
        return queryset.order_by('starts_at')
```

一覧の絞り込み条件がある場合は、URLを増やす前にQuery Parameterで表現できるか確認します。

```text
GET /api/schedules/?equipment=<equipment-id>&from=2026-12-28&to=2027-01-03
```

### 手順6: URLへ登録する

```python
router.register('schedules', EquipmentScheduleViewSet, basename='schedule')
```

URLを追加したら、実際に次のURLが生成されることを確認します。

```text
GET    /api/schedules/
POST   /api/schedules/
GET    /api/schedules/<id>/
PATCH  /api/schedules/<id>/
DELETE /api/schedules/<id>/
```

## 7. データベース処理で気を付けること

### 7.1 複数の変更はtransaction.atomicで囲む

装置情報の取得処理では、PCスナップショットの作り直し、装置の最終取得日時更新、ジョブ完了をまとめて処理しています。

```python
with transaction.atomic():
    # 複数のDB変更
    ...
```

途中で例外が発生した場合に、一部だけ保存された状態を残さないためです。

### 7.2 N+1クエリを避ける

関連Modelを一覧で使う場合は、次を使い分けます。

- `select_related()`: ForeignKeyやOneToOne
- `prefetch_related()`: reverse ForeignKeyやManyToMany

現在の装置一覧は、PC情報も返すため`prefetch_related('pcs')`を使っています。

### 7.3 同時実行を考える

同じ装置に対する情報取得や予約登録が同時に実行される可能性があります。

- 既存の処理中レコードを確認する
- DB制約を追加する
- 複数変更をtransactionでまとめる
- 必要なら`select_for_update()`でロックする
- `IntegrityError`を捕捉し、利用者へ適切なレスポンスを返す

画面側でボタンを無効化しても、同時リクエストは防げません。重複防止はバックエンドでも行います。

### 7.4 現在時刻はtimezone.nowを使う

```python
from django.utils import timezone

now = timezone.now()
```

`datetime.now()`を直接使うと、Djangoのタイムゾーン設定とずれる可能性があります。

## 8. APIレスポンスとエラー

### 8.1 HTTPステータスを使い分ける

| ステータス | 用途 |
|---|---|
| `200 OK` | 取得・更新成功 |
| `201 Created` | 作成成功 |
| `202 Accepted` | 非同期処理を受け付けた |
| `204 No Content` | 削除成功など、本文がない |
| `400 Bad Request` | 入力値が不正 |
| `404 Not Found` | 対象データがない |
| `409 Conflict` | 重複や状態競合 |
| `500 Internal Server Error` | 想定外のサーバーエラー |

DRFのSerializerエラーは、フィールドごとのエラーとして返します。Viewで例外を握りつぶして、常に`200`を返す実装は避けます。

### 8.2 成功レスポンスの形を安定させる

フロントエンドが利用するJSONの項目名を途中で変更すると、画面側も同時に修正が必要になります。API設計を先に決め、既存レスポンスを壊す場合は互換性や移行方法を検討します。

### 8.3 エラーに内部情報を含めない

本番レスポンスに、SQL、秘密情報、スタックトレース、接続先パスワードを含めないようにします。詳細な原因はサーバーログで確認します。

## 9. APIの動作確認

APIのリクエスト例は `backend/api.http` に追加します。

例:

```http
### 装置一覧
GET http://localhost:8000/api/equipment/

### 装置登録
POST http://localhost:8000/api/equipment/
Content-Type: application/json

{
  "name": "恒温恒湿槽 A-01",
  "model": "TH-900",
  "location": "第1実験室",
  "gateway": "192.168.30.10"
}
```

確認する項目:

1. URLとHTTPメソッドが正しい
2. 必須項目がない場合に`400`になる
3. 正常な入力で期待するJSONが返る
4. 存在しないIDで`404`になる
5. 同時実行や重複登録が適切に拒否される
6. DBに保存され、再取得しても内容が残る

## 10. テストと検証

このプロジェクトにバックエンドテストを追加する場合は、`backend/equipment/tests/` またはプロジェクトで決めたテスト配置へ、Model・Serializer・APIのテストを分けて置きます。

テストの例:

- Model: 必須値、関連削除、制約
- Serializer: 正常な入力、必須エラー、日時の前後関係
- API: `GET`、`POST`、`PATCH`、`DELETE`、404、重複競合
- トランザクション: 途中で失敗した場合に一部だけ保存されない

最低限の確認:

```bash
docker compose exec backend python manage.py check
docker compose exec backend python manage.py test
```

## 11. よくある失敗

| 症状 | 原因・対処 |
|---|---|
| Modelを変更したのにDBが変わらない | `makemigrations`と`migrate`を実行する |
| migrationが見つからない | `equipment`が`INSTALLED_APPS`にあるか確認する |
| APIが404になる | `config/urls.py`、`equipment/urls.py`、Router登録を確認する |
| JSONに項目が出ない | Serializerの`fields`を確認する |
| JSONの名前が想定と違う | Serializerの`source`やAPI設計を確認する |
| 関連データが空になる | ForeignKeyの`related_name`、Serializerの`many=True`を確認する |
| 一覧APIが遅い | `select_related`、`prefetch_related`、クエリ数を確認する |
| 同じジョブや予約が重複する | DB制約、transaction、ロック、競合時のエラー処理を確認する |
| 時刻がずれる | `USE_TZ`と`timezone.now()`を確認する |
| 500エラーの原因が分からない | `docker compose logs -f backend` とレスポンスを確認する |
| 本番で詳細なエラーが出る | `DJANGO_DEBUG`とエラーレスポンスを確認する |

## 12. 実装チェックリスト

### 実装前

- [ ] APIの利用者と目的を決めた
- [ ] リクエストJSONとレスポンスJSONを決めた
- [ ] Modelのリレーションと削除方針を決めた
- [ ] 入力検証と重複・競合の扱いを決めた
- [ ] 既存APIとの互換性を確認した

### 実装中

- [ ] Modelを追加・変更した
- [ ] migrationを作成した
- [ ] migrationを適用した
- [ ] Serializerを追加・更新した
- [ ] ViewSetまたはAPI処理を追加した
- [ ] URLをRouterへ登録した
- [ ] transactionが必要な処理を`atomic()`で囲んだ
- [ ] 関連データの取得方法を確認した
- [ ] 成功・入力エラー・404・競合のレスポンスを決めた
- [ ] `backend/api.http` に確認用リクエストを追加した

### 確認時

- [ ] `python manage.py check` が成功した
- [ ] `python manage.py test` が成功した
- [ ] migrationが適用済みである
- [ ] 正常系APIを確認した
- [ ] 不正入力を確認した
- [ ] 存在しないIDを確認した
- [ ] DBへ保存され、再取得できることを確認した
- [ ] フロントエンドから実際に呼び出せることを確認した

## 13. 実装を始めるときのおすすめ順序

```text
1. APIの入出力を決める
      ↓
2. Modelとリレーションを設計する
      ↓
3. migrationを作成・適用する
      ↓
4. SerializerでJSON形式と入力検証を作る
      ↓
5. ViewSetとURLを追加する
      ↓
6. api.httpで単体確認する
      ↓
7. transaction・競合・エラー処理を追加する
      ↓
8. フロントエンドから接続する
      ↓
9. testとmanage.py checkを実行する
```

Model、Serializer、View、フロントエンドを一度に大きく変更すると、問題の場所が分かりにくくなります。まずAPIの入出力を決め、DBとAPIを確認してからフロントエンドへ接続してください。

関連ドキュメント:

- [README](../README.md)
- [Angularフロントエンド実装手順書](./angular-frontend-implementation-guide.md)
- [API設計](./api-design.md)
- [ER図](./equipment-er-diagram.md)
- [フロント・バック動的更新手順書](./front-back-dynamic-update-guide.md)
