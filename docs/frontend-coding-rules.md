# フロントエンドのコーディングルール

このプロジェクトでは、Angular公式のスタイルガイドに沿って、機能単位でコードを整理する。

## ディレクトリ構成

```text
frontend/src/app/
├── app.component.ts       # アプリケーションのシェル
├── app.routes.ts          # ルート定義
├── core/                  # アプリ全体で1つだけ使う基盤機能
├── features/              # 業務機能ごとのコード
│   └── equipment/         # 装置機能
│       ├── equipment.models.ts
│       ├── equipment-data.service.ts
│       └── equipment-*/
└── shared/                # 複数の機能で再利用するUI・ユーティリティ
```

### 機能フォルダのルール

- `components/` や `services/` に全ファイルを集めず、機能ごとにまとめる。
- 画面コンポーネントは `features/<feature>/<screen>/` に置く。
- 複数ファイルを持つコンポーネントは専用フォルダにする。
- `shared/` には、本当に複数機能から使うものだけを置く。
- APIサービスとモデルは、原則として利用する機能の近くに置く。

## ファイル構成

コンポーネントは、次のようにTypeScriptとHTMLを分ける。CSSはアプリ全体の統一感を保つため、原則として共通ファイルに集約する。

```text
frontend/src/app/features/equipment/equipment-schedule/
├── equipment-schedule.component.ts
└── equipment-schedule.component.html

frontend/src/styles.css
└── equipment-schedule を含むアプリ全体のスタイル
```

- 1ファイル1概念、1コンポーネント1ファイルとする。
- 短いコンポーネント以外は `template` を `.html` へ分離する。
- CSSは `src/styles.css` に集約し、色・余白・タイポグラフィ・共通レイアウトの一貫性を保つ。
- コンポーネント単位のCSSファイルは、特別なカプセル化が必要な場合だけ例外として使用する。
- 1行に複数の文やプロパティを詰め込まない。

## TypeScript

- import、プロパティ、メソッドは1行ずつ書く。
- Angularの依存性、`@Input`、`@Output`、クエリなどはクラス上部にまとめる。
- 型を明示し、`any` は避ける。
- 表示処理はコンポーネントに置き、API変換や再利用可能な処理はサービス・関数へ分離する。
- 長い1行を作らず、Prettierなどの自動整形を前提にする。

## 画面開発の進め方

1. APIなしの固定ダミーデータで画面を作る。
2. `ng serve` または開発用Docker Composeで見た目を確認する。
3. 見た目が決まったら、実際のfeatureコンポーネントへ反映する。
4. 最後にサービス経由でAPIを接続する。

静的な見た目だけを確認する場合は、`preview.html` を使ってもよい。Angular templateの構文まで確認する場合は、APIを呼ばないプレビュー用ルートを用意する。
