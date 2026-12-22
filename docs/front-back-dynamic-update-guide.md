# backの実行結果に応じてfrontを動的に変更する手順書

## 1. この手順書の目的

画面のボタン操作をきっかけにbackで処理を実行し、その結果に応じてfrontの表示を更新する機能を追加するための手順書です。

今回の対象コミット `6341c889098cf86294722e75e7cc02a33707a996` では、装置詳細画面の「最新情報を取得」を例に、次の流れを追加しています。

```text
画面で取得ボタンを押す
  ↓
frontがrefresh処理を開始し、画面を「取得中」にする
  ↓
backがPC情報を取得して保存し、ジョブをSUCCEEDEDにする
  ↓
frontが取得結果を受け取り、装置情報とPC一覧を再表示する
```

このリポジトリでは、現在のfrontはAPIの代わりに `EquipmentDataService` のモックデータを使っています。そのため、今回のfront変更は「back APIとの実接続」ではなく、「backの成功結果を想定した表示更新のシミュレーション」です。実APIへ接続する場合も、データの流れと確認ポイントは同じです。

## 2. 最初に確認すること

### 2.1 画面上のどの値が変わるのか

対象画面と、取得前後で変わる値を表にします。

今回の装置詳細画面では、主に次の値が対象です。

| 表示 | データ | 成功時の変化 |
|---|---|---|
| 最終取得 | `Equipment.lastUpdated` | 取得日時に更新 |
| 装置状態 | `Equipment.status` | `healthy` に更新 |
| PC台数 | `Equipment.pcs` | 取得したPC数に更新 |
| ジョブ状態 | `Equipment.latestJob` | `RUNNING` から `SUCCEEDED` に更新 |
| PC一覧 | `Pc[]` | 最新のPC情報に更新 |
| PC状態・最終確認 | `Pc.status`, `Pc.lastSeen` | 成功したPCの値に更新 |

「取得が成功したら何を変えるか」「失敗したら何を残すか」を、実装前に決めておきます。表示項目が決まっていないまま実装すると、backのレスポンスとfrontの状態が一致しなくなります。

### 2.2 既存コードの担当箇所を探す

このプロジェクトでは、次のファイルが関係しています。

- `frontend/src/app/equipment-detail.component.ts`
  - ボタン、ローディング表示、取得完了後の再表示を担当
- `frontend/src/app/equipment-data.service.ts`
  - frontからデータを取得・更新する窓口
- `frontend/src/app/models.ts`
  - frontで扱うデータの型を定義
- `backend/equipment/views.py`
  - `POST /api/equipment/{id}/refresh/` の処理
- `backend/equipment/models.py`
  - `Equipment`、`PcSnapshot`、`CollectionJob` の保存形式
- `backend/equipment/serializers.py`
  - backのモデルをAPIレスポンスへ変換
- `README.md`、`backend/api.http`
  - 起動方法とAPIの呼び出し例

まず、ボタンのイベント、呼び出しているserviceメソッド、APIのURL、レスポンスの型を順番に追います。変更箇所を最初から広げすぎないことが重要です。

## 3. 実装手順

### 手順1: データの流れを決める

実装前に、次の4点をメモします。

1. どの画面操作で処理を開始するか
2. backにどのIDを渡すか
3. 成功・失敗・処理中をどう表すか
4. 成功後にどのデータを再取得するか

今回の例では、次の設計です。

```text
操作: 装置詳細画面の「最新情報を取得」ボタン
入力: 装置ID
処理中: latestJob = RUNNING、ボタンを無効化
成功: latestJob = SUCCEEDED、装置とPC一覧を再取得
失敗: latestJob = FAILED、既存のPCスナップショットは保持
```

### 手順2: backの処理を実装する

#### 2.1 まずジョブを作る

`CollectionJob` は、取得処理の状態を表します。処理開始時にジョブを作成し、重複実行を防ぎます。

```python
active = equipment.jobs.filter(
    status__in=[CollectionJob.Status.QUEUED, CollectionJob.Status.RUNNING]
).first()

if active:
    return Response(JobSerializer(active).data, status=status.HTTP_200_OK)

job = CollectionJob.objects.create(equipment=equipment)
```

本番で時間のかかる取得処理を行う場合は、HTTPリクエストの中で処理を完了させず、ジョブを作成してCeleryなどの非同期タスクへ渡します。frontはジョブの状態を確認し、完了後にデータを再取得します。

#### 2.2 全件成功したときだけキャッシュを更新する

PCが複数ある場合、途中まで取得できた状態をそのまま保存しないようにします。全PCの一時結果を集め、全件成功した場合だけ `PcSnapshot` と `Equipment.last_updated` を更新します。

今回のコミットでは、固定のPCデータを作り、既存のPCスナップショットを削除してから一括作成しています。

```python
with transaction.atomic():
    # 全PCの取得結果を作る
    # ...
    equipment.pcs.all().delete()
    PcSnapshot.objects.bulk_create(snapshots)

    equipment.last_updated = refreshed_at
    equipment.last_error = ''
    equipment.save(update_fields=['last_updated', 'last_error'])

    job.status = CollectionJob.Status.SUCCEEDED
    job.finished_at = refreshed_at
    job.save(update_fields=['status', 'finished_at'])
```

`transaction.atomic()` により、途中でエラーになった場合は、削除や追加を含む更新全体を取り消せます。失敗時は既存の `PcSnapshot` を残し、`job.status = FAILED` と `error_message` を保存します。

#### 2.3 APIレスポンスを確認する

backのレスポンスに、frontが必要とする情報が含まれているか確認します。今回のAPIでは、ジョブレスポンスに次の情報があります。

- `id`
- `equipment`
- `status`
- `error_message`
- `created_at`
- `finished_at`

ジョブの成功後に画面全体を更新する場合は、`GET /api/equipment/{id}/` で `Equipment` と `pcs` を再取得する設計にすると、frontがbackの保存結果を正しく表示できます。

### 手順3: frontのserviceを実装する

画面コンポーネントから直接HTTP処理を書かず、serviceにまとめます。

```typescript
refresh(id: string): Observable<JobStatus> {
  return this.http.post<JobStatus>(
    `/api/equipment/${id}/refresh/`,
    {}
  );
}
```

モックで確認する場合も、実APIと同じように `Observable` を返します。成功後に表示データを更新する処理は `tap` などに書けますが、複数画面で共有するデータなら、成功後に `get` と `pcs` を呼び直す方が分かりやすく、backの最新状態とも一致します。

今回のコミットでは、`refresh()` の成功後に次の値を更新しています。

```typescript
return of<JobStatus>('SUCCEEDED').pipe(
  delay(1500),
  tap(status => {
    e.latestJob = status;
    e.lastUpdated = refreshedAt;
    e.status = 'healthy';
    this.pcData[id] = refreshedPcs;
    e.pcs = refreshedPcs.length;
  })
);
```

注意点として、実APIに接続するときは日時を固定文字列にせず、backから返された日時を表示用に変換します。また、backの `last_updated` とfrontの `lastUpdated` のように名前が違う場合は、変換処理を一箇所にまとめます。

### 手順4: componentで処理中と完了後を制御する

componentでは、ユーザー操作と画面表示を担当します。

```typescript
refresh() {
  if (!this.equipment || this.loading) return;

  this.loading = true;
  this.data.refresh(this.equipment.id).subscribe({
    next: () => this.loadData(this.equipment!.id),
    error: () => {
      this.loading = false;
      // 画面にエラーメッセージを表示する
    },
    complete: () => {
      this.loading = false;
    }
  });
}
```

今回のコミットでは、取得完了後に `loadData()` を呼び、装置情報とPC一覧を再読込しています。`loadData()` を使うことで、画面上の `equipment` と `pcs` の更新漏れを防げます。

処理中はボタンを無効にします。無効化しないと、同じ装置に対して取得処理が二重に開始される可能性があります。back側でもアクティブなジョブを1件に制限し、frontとbackの両方で重複実行を防ぎます。

### 手順5: テンプレートで状態を表示する

処理状態がユーザーに分かるようにします。

```html
<button [disabled]="loading">
  {{ loading ? '取得中...' : '最新情報を取得' }}
</button>

<span>{{ loading ? '情報取得中' : '最新の状態です' }}</span>
```

最低限、次の状態を確認できるようにします。

- 通常状態
- 取得中
- 成功後
- 失敗時
- 前回成功時のキャッシュを表示している状態

失敗時に「PCが0台」などへ置き換えると、実際には取得できなかったのにデータが消えたように見えます。backが既存キャッシュを保持する設計なら、frontも既存表示を維持し、エラーだけを表示します。

## 4. 動作確認の手順

### 4.1 frontだけを確認する

APIを使わずに今回のモック動作を確認する場合は、次のコマンドを実行します。

```bash
cd frontend
npm install
npm start
```

ブラウザで `http://localhost:4200` を開き、次を確認します。

1. 装置一覧から装置詳細画面を開く
2. 取得前のPC一覧と最終取得日時を確認する
3. 「最新情報を取得」を押す
4. ボタンが「取得中...」になり、連打できないことを確認する
5. 約1.5秒後にボタンと状態表示が元に戻ることを確認する
6. 最終取得日時、PC台数、PCの状態が更新されることを確認する
7. 画面遷移してから同じ装置を開き、更新結果がservice内に残っていることを確認する

### 4.2 backのAPIを確認する

Dockerで一括起動する場合は、リポジトリのルートで実行します。

```bash
docker compose up --build
```

APIの確認には、まず装置一覧からIDを取得します。

```bash
curl http://localhost:8000/api/equipment/
```

取得したIDを使ってrefresh APIを呼びます。

```bash
curl -X POST http://localhost:8000/api/equipment/<装置ID>/refresh/ \
  -H 'Content-Type: application/json' \
  -d '{}'
```

レスポンスの `status` が `SUCCEEDED` になっていることを確認した後、装置詳細を取得します。

```bash
curl http://localhost:8000/api/equipment/<装置ID>/
```

次の点を確認します。

- `pcs` に取得したPCが入っている
- `last_updated` が更新されている
- `last_error` が空になっている
- 取得失敗時には既存の `pcs` が残る
- 同じ装置で処理中のジョブが複数作られない

### 4.3 ブラウザの開発者ツールを使う

初心者が原因を切り分けるときは、ブラウザの開発者ツールのNetworkタブを使います。

1. refresh APIのリクエストが発生しているか
2. URL、HTTPメソッド、装置IDが正しいか
3. HTTPステータスが成功かエラーか
4. ResponseのJSONに必要な値があるか
5. API成功後に詳細取得リクエストが発生しているか

Networkにリクエストがない場合はcomponentまたはservice、リクエストが失敗する場合はURL・CORS・back、レスポンスは正しいのに表示されない場合はcomponentの状態更新やテンプレートを確認します。

## 5. よくある失敗と対処

| 症状 | 主な原因 | 確認する場所 |
|---|---|---|
| ボタンを押しても変化しない | clickイベントまたはservice呼び出しがない | component、ブラウザConsole |
| 「取得中」のまま戻らない | `loading = false` が実行されない | `subscribe` の `error` / `complete` |
| APIは成功するが表示が古い | 成功後に再取得していない | `loadData()`、serviceの状態更新 |
| PC一覧だけ古い | `equipment` だけ更新し、`pcs` を更新していない | componentの状態変数 |
| 失敗時にPC一覧が消える | 失敗時に空配列で上書きしている | backのトランザクション、frontのエラー処理 |
| 2回分のジョブが作られる | frontのボタン無効化、backの重複制御がない | component、`CollectionJob` |
| APIの値が画面に入らない | JSONのキー名とTypeScriptのプロパティ名が違う | serializer、変換処理、models.ts |
| 実機取得が遅い間に画面が固まる | HTTPリクエスト内で長時間処理している | Celeryなどの非同期処理 |

## 6. 実装前後のチェックリスト

### 実装前

- [ ] 変更する画面と表示項目を決めた
- [ ] 成功・失敗・処理中の表示を決めた
- [ ] backのURL、HTTPメソッド、リクエスト、レスポンスを確認した
- [ ] 既存キャッシュを失敗時に保持するか決めた
- [ ] frontの型とbackのJSONの対応を確認した

### 実装中

- [ ] API呼び出しをserviceに集約した
- [ ] componentで処理中の状態を管理した
- [ ] 処理中にボタンを無効化した
- [ ] 成功後に必要なデータを再取得した
- [ ] 失敗時に既存表示を不用意に消さないようにした
- [ ] backの複数更新をトランザクションで扱った
- [ ] backで成功・失敗のジョブ状態を保存した

### 確認時

- [ ] 成功時に表示が更新される
- [ ] 失敗時にエラーが分かる
- [ ] 失敗前のキャッシュが残る
- [ ] ボタンを連打しても重複処理にならない
- [ ] ブラウザを再読み込みしてもbackの保存結果が表示される
- [ ] `npm run build` が成功する
- [ ] backのAPIを直接呼んでも想定したレスポンスになる

## 7. 今回のコミットを実API接続へ変更するときの注意

今回のコミットは、動作確認用の固定データを使っています。実際のback APIと接続する場合は、次の変更が必要です。

1. `EquipmentDataService.refresh()` の固定 `of(...)` をHTTPクライアント呼び出しへ置き換える
2. backのレスポンスをfrontの `JobStatus` に変換する
3. ジョブが非同期の場合は、`SUCCEEDED` または `FAILED` になるまで状態を確認する
4. 成功後に `GET /api/equipment/{id}/` を呼び、保存済みのPCスナップショットを表示する
5. 失敗時は `error_message` を画面に表示し、既存のPC一覧は維持する
6. `last_updated` などの日時を、backが返した値から表示する

特に、front側だけで「成功したこと」にして表示を変更しないことが重要です。画面に表示する最新データの正本はbackの保存結果とし、frontはbackの成功結果を受けて再取得する構成にします。
