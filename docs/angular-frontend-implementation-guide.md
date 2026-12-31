# Angularフロントエンド実装手順書

## 1. この手順書の目的

Angular初心者が、このリポジトリのフロントエンドに画面や機能を追加するときの進め方をまとめた手順書です。

このプロジェクトは、次の構成で動作します。

```text
ブラウザ
  ↓ Angularのcomponent（画面）
  ↓ Angularのservice（API通信）
  ↓ Django REST API
  ↓ PostgreSQL
```

現在のフロントエンドは Angular 17 の standalone component 構成です。NgModuleを作って画面を登録する方式ではなく、各componentが自分で必要な機能を `imports` に指定します。

## 2. 事前準備

### 2.1 必要なもの

- Node.js 22以上を推奨
- npm
- Git
- APIまで確認する場合はDocker Desktop

Node.jsとnpmのバージョンは、次のコマンドで確認できます。

```bash
node --version
npm --version
```

### 2.2 フロントエンドを起動する

リポジトリのルートから、次を実行します。

```bash
cd frontend
npm install
npm start
```

ブラウザで `http://localhost:4200` を開きます。

Angularの開発サーバーは、`/api` へのリクエストを `frontend/proxy.conf.json` の設定に従って `http://localhost:8000` へ転送します。APIも確認する場合は、別のターミナルでバックエンドを起動してください。

```bash
docker compose up -d postgres backend
```

### 2.3 Dockerで一括確認する

フロントエンドとバックエンドをまとめて起動する場合は、ルートで実行します。

```bash
docker compose up --build
```

- フロントエンド: `http://localhost:4200`
- API: `http://localhost:8000/api/`

## 3. Angularの基本をこのプロジェクトで理解する

### 3.1 componentは画面の担当

componentは、画面に何を表示するか、ユーザー操作で何をするかを担当します。

このプロジェクトでは、次のファイルが画面です。

| ファイル | 役割 | URL |
|---|---|---|
| `frontend/src/app/app.component.ts` | 全画面共通のレイアウト、メニュー | 全画面 |
| `frontend/src/app/equipment-list.component.ts` | 装置一覧、検索 | `/` |
| `frontend/src/app/equipment-detail.component.ts` | 装置詳細、PC一覧、最新情報取得 | `/equipment/:id` |
| `frontend/src/app/equipment-register.component.ts` | 装置登録フォーム | `/equipment/new` |

componentには主に次の3つがあります。

```typescript
@Component({
  selector: 'app-example',
  standalone: true,
  imports: [CommonModule],
  template: `<h1>{{ title }}</h1>`
})
export class ExampleComponent {
  title = '画面に表示する値';
}
```

- `@Component`: Angularにcomponentであることを伝える設定
- `imports`: テンプレートで使う機能。`*ngIf` や `*ngFor` には `CommonModule` が必要
- `template`: HTML。現在のプロジェクトではTypeScriptファイル内に書いている
- class: 表示データやクリック時の処理を書く場所

### 3.2 templateは画面の見た目とデータ表示の担当

テンプレートでは、classの値を `{{ }}` で表示します。

```html
<h1>{{ equipment.name }}</h1>
<p>{{ equipment.location }}</p>
```

よく使う書き方は次のとおりです。

```html
<!-- 条件によって表示する -->
<p *ngIf="error">{{ error }}</p>

<!-- 配列を繰り返し表示する -->
<div *ngFor="let item of items">{{ item.name }}</div>

<!-- クリック時にclassのメソッドを呼ぶ -->
<button (click)="refresh()">更新</button>

<!-- classの値をHTML属性へ渡す -->
<button [disabled]="loading">保存</button>

<!-- 入力値をclassの値と同期する -->
<input [(ngModel)]="query" placeholder="検索">
```

`*ngIf`、`*ngFor`、`[(ngModel)]` を使うcomponentでは、必要な `CommonModule` や `FormsModule` を `imports` に追加します。

### 3.3 serviceはAPI通信の担当

API通信は画面componentに直接書かず、`EquipmentDataService` に集めます。

```typescript
@Injectable({ providedIn: 'root' })
export class EquipmentDataService {
  constructor(private http: HttpClient) {}

  list(): Observable<Equipment[]> {
    return this.http.get<ApiEquipment[]>('/api/equipment/')
      .pipe(map(items => items.map(item => this.toEquipment(item))));
  }
}
```

- `HttpClient`: HTTPリクエストを送るAngularの機能
- `Observable`: 後から返ってくるAPI結果を表す型
- `map`: APIのJSONを画面用の型に変換する処理
- `subscribe`: component側でAPI結果を受け取る処理

`HttpClient` は `frontend/src/main.ts` の `provideHttpClient()` でアプリ全体に登録済みです。

### 3.4 models.tsはフロントエンドの型を定義する

画面で扱う型は `frontend/src/app/models.ts` に定義します。

```typescript
export interface Equipment {
  id: string;
  name: string;
  model: string;
  location: string;
  gateway: string;
  status: 'healthy' | 'warning' | 'offline';
  pcs: number;
  lastUpdated: string;
}
```

バックエンドのJSONは `last_updated` のようなスネークケースですが、画面側では `lastUpdated` を使っています。APIの型と画面の型を分け、`EquipmentDataService` の `toEquipment()` で変換するのがこのプロジェクトのルールです。

## 4. 実装前に調べること

いきなりコードを書かず、次の順に確認します。

1. どのURLに画面を追加・変更するか決める
2. 表示するデータと、ユーザー操作を箇条書きにする
3. APIのURL、HTTPメソッド、リクエスト、レスポンスを確認する
4. 既存の似た画面・component・serviceを探す
5. 成功、処理中、失敗の表示を決める

既存APIの定義は `docs/api-design.md`、呼び出し例は `backend/api.http` で確認できます。バックエンドの処理は `backend/equipment/views.py`、APIのJSON変換は `backend/equipment/serializers.py` にあります。

## 5. 新しい機能を実装する手順

ここでは「装置一覧に新しい表示項目を追加する」場合を例にします。新しい画面を作る場合も、基本的な順番は同じです。

### 手順1: 表示に必要な型を追加する

APIから受け取る値と、画面で使う値を確認して `models.ts` を更新します。

```typescript
export interface Equipment {
  // 既存の項目
  id: string;
  name: string;
  // 追加する項目
  owner: string;
}
```

まず型を更新すると、値の入れ忘れや名前の間違いをTypeScriptが見つけてくれます。

### 手順2: serviceでAPIの型と画面の型をつなぐ

APIのレスポンス形式をservice内に定義し、変換処理を追加します。

```typescript
interface ApiEquipment {
  id: string;
  name: string;
  owner: string;
}

private toEquipment(item: ApiEquipment): Equipment {
  return {
    id: item.id,
    name: item.name,
    owner: item.owner
  };
}
```

APIのキー名と画面のプロパティ名が同じ場合でも、変換処理を通すと将来の変更箇所が分かりやすくなります。

### 手順3: componentの状態にデータを入れる

一覧画面では、`ngOnInit()` でserviceを呼びます。

```typescript
export class EquipmentListComponent implements OnInit {
  items: Equipment[] = [];

  constructor(private data: EquipmentDataService) {}

  ngOnInit() {
    this.data.list().subscribe({
      next: items => this.items = items,
      error: () => this.error = '装置一覧を取得できませんでした。'
    });
  }
}
```

このとき、次の状態を用意しておくと画面が分かりやすくなります。

```typescript
items: Equipment[] = [];
loading = false;
error = '';
```

APIが失敗したときは、空配列で上書きするだけにせず、ユーザーへエラーを表示します。すでに画面に表示しているデータがある場合は、失敗時に不用意に消さないようにします。

### 手順4: templateに表示を追加する

```html
<div class="equipment-row" *ngFor="let item of items">
  <b>{{ item.name }}</b>
  <span>{{ item.owner }}</span>
</div>
<p class="error-note" *ngIf="error">{{ error }}</p>
```

表示だけなら、まず既存のCSSクラスを再利用します。新しい見た目が必要な場合だけ `frontend/src/styles.css` にクラスを追加します。

### 手順5: 画面遷移が必要ならルートを追加する

ルートは `frontend/src/main.ts` の `routes` に追加します。

```typescript
const routes: Routes = [
  { path: '', component: EquipmentListComponent },
  { path: 'equipment/new', component: EquipmentRegisterComponent },
  { path: 'equipment/:id', component: EquipmentDetailComponent },
  { path: 'settings', component: SettingsComponent },
  { path: '**', redirectTo: '' }
];
```

`**` は最後に置きます。先に置くと、他のURLへ移動できず、すべて一覧画面へリダイレクトされます。

メニューやリンクから移動する場合は、次のように書きます。

```html
<a routerLink="/settings">設定</a>
```

新しいcomponentを追加したら、standalone componentの `imports` に `RouterLink` や `RouterOutlet` など必要な機能を指定します。

### 手順6: フォームを追加する場合

現在の装置登録画面は、初心者にも分かりやすいテンプレート駆動フォームを使っています。

```typescript
import { FormsModule } from '@angular/forms';

@Component({
  standalone: true,
  imports: [FormsModule]
})
```

```html
<form (ngSubmit)="submit()">
  <input name="name" [(ngModel)]="form.name" required>
  <button type="submit" [disabled]="!form.name">登録</button>
</form>
```

- `name` 属性を付ける
- `[(ngModel)]` の対象をフォーム用オブジェクトにする
- 必須項目は `required` と送信ボタンの `disabled` の両方で確認する
- 送信処理はcomponentからserviceを呼ぶ

## 6. API通信で気を付けること

### 6.1 APIのJSONと画面の型を混ぜない

バックエンドの名前をそのまま画面全体へ広げず、serviceで変換します。

```text
API: last_updated, last_error, last_seen
             ↓ serviceの変換処理
画面: lastUpdated, error, lastSeen
```

これにより、バックエンドの命名変更があっても、主にserviceだけを修正すれば済みます。

### 6.2 非同期処理の状態を必ず扱う

APIを呼ぶ処理には、少なくとも次の状態を用意します。

- 通常: 操作できる
- 処理中: ボタンを無効化し、「取得中」などを表示する
- 成功: 取得結果を表示する
- 失敗: エラーを表示し、必要なら前回のデータを残す

装置詳細の「最新情報を取得」は、`loading` を使って処理中の連打を防ぎ、成功後に `loadData()` で装置情報とPC一覧を再取得しています。

### 6.3 Observableはsubscribeして初めて処理が始まる

次のように、componentで結果を受け取ります。

```typescript
this.data.get(id).subscribe({
  next: equipment => this.equipment = equipment,
  error: () => this.error = '装置情報を取得できませんでした。'
});
```

`subscribe` がないと、HTTPリクエストが実行されません。複数のデータを取得する場合は、それぞれの成功・失敗を確認し、画面の状態を更新します。

### 6.4 成功したように見せるだけにしない

バックエンドへ保存する処理では、APIの成功結果を受け取った後に、保存結果を再取得して画面を更新します。フロントエンドだけで日時やステータスを書き換えると、画面を再読み込みしたときに元へ戻る可能性があります。

## 7. 動作確認の手順

### 7.1 フロントエンドのビルド

変更後は、少なくとも次を実行します。

```bash
cd frontend
npm run build
```

TypeScriptの型エラー、templateの記述ミス、ビルドサイズの問題が確認できます。

### 7.2 ブラウザで確認する

1. `npm start` で開発サーバーを起動する
2. 対象URLを開く
3. 通常状態の表示を確認する
4. ボタンやリンクを操作する
5. 処理中にボタンが連打できないことを確認する
6. 成功時に表示が更新されることを確認する
7. API停止や不正な入力で失敗時の表示を確認する
8. ブラウザを再読み込みし、バックエンドに保存された内容が表示されることを確認する

### 7.3 開発者ツールで原因を切り分ける

ブラウザの開発者ツールを開き、次の順に確認します。

| 状況 | 最初に見る場所 |
|---|---|
| クリックしても何も起きない | Console、`(click)`、componentのメソッド |
| APIリクエストがない | componentの`subscribe`、serviceの呼び出し |
| 404になる | URL、`proxy.conf.json`、DjangoのURL定義 |
| 500になる | APIレスポンス、バックエンドのログ |
| レスポンスは正しいが表示されない | `next` 内の代入、templateのプロパティ名 |
| APIが失敗する | NetworkタブのStatus、Request URL、Response |

Networkタブでは、URL、HTTPメソッド、ステータスコード、Response JSONを確認します。

## 8. よくある失敗

| 症状 | 原因・対処 |
|---|---|
| `Can't bind to 'ngModel'` | componentの`imports`に`FormsModule`がない |
| `*ngIf`や`*ngFor`が使えない | `imports`に`CommonModule`がない |
| リンクをクリックしても画面が変わらない | `RouterLink`のimport、`main.ts`のルートを確認 |
| APIが404になる | `/api`を含む正しいURLか、DjangoのURL定義を確認 |
| APIが接続できない | バックエンドが起動しているか、開発サーバーのproxyを確認 |
| 画面の値が`undefined`になる | APIのキー名、変換処理、templateのプロパティ名を確認 |
| 更新ボタンを押すと二重処理になる | `loading`で無効化し、バックエンド側でも重複を防ぐ |
| 失敗時に一覧が消える | error時に配列を空にしない。既存表示を維持する |
| 画面を再読み込みすると変更が消える | フロントだけで変更せず、APIへ保存して成功後に再取得する |
| `npm run build`だけ失敗する | TypeScriptの型エラー、templateのエラー、予算超過を確認 |

## 9. 実装チェックリスト

### 実装前

- [ ] 対象画面とURLを確認した
- [ ] APIのURL、メソッド、JSONを確認した
- [ ] 既存の似たcomponent/serviceを確認した
- [ ] 通常・処理中・成功・失敗の表示を決めた

### 実装中

- [ ] 画面の型を `models.ts` に追加した
- [ ] API通信をserviceに追加した
- [ ] APIのJSONを画面用の型に変換した
- [ ] componentでAPI結果を受け取った
- [ ] templateに表示を追加した
- [ ] 必要なAngular機能をcomponentの `imports` に追加した
- [ ] 処理中はボタンを無効化した
- [ ] 失敗時にユーザーへメッセージを表示した

### 確認時

- [ ] `npm run build` が成功した
- [ ] 通常表示を確認した
- [ ] 操作時のAPIリクエストをNetworkタブで確認した
- [ ] 成功時に表示が更新された
- [ ] 失敗時に画面が壊れず、エラーが表示された
- [ ] ブラウザを再読み込みしても保存結果が表示された

## 10. 変更を始めるときのおすすめ順序

最初の実装では、次の順序で小さく確認すると原因を追いやすくなります。

```text
1. models.tsに型を追加
      ↓
2. serviceで固定値を返す
      ↓
3. componentの状態へ入れる
      ↓
4. templateに表示する
      ↓
5. API通信へ置き換える
      ↓
6. 成功・失敗・処理中を追加する
      ↓
7. npm run buildとブラウザで確認する
```

一度にcomponent、service、バックエンド、CSSをすべて変更すると、問題の場所が分かりにくくなります。まず表示だけを確認し、その後にAPI通信とエラー処理を追加してください。

関連ドキュメント:

- [README](../README.md)
- [API設計](./api-design.md)
- [バックエンドの結果に応じてフロントを動的に変更する手順書](./front-back-dynamic-update-guide.md)
