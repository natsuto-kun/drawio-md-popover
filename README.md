# drawio-md-popover

draw.io のノードや矢印に書いた Markdown（画像つき）を、マウスを乗せるだけでポップアップ表示する Web Component です。

[![npm](https://img.shields.io/npm/v/drawio-md-popover)](https://www.npmjs.com/package/drawio-md-popover)

**デモ**: https://natsuto-kun.github.io/drawio-md-popover/

```html
<drawio-md src="./architecture.drawio.svg"></drawio-md>

<script type="module" src="https://cdn.jsdelivr.net/npm/drawio-md-popover@0.1/dist/drawio-md-popover.js"></script>
```

## インストール

```bash
npm install drawio-md-popover
```

```ts
import 'drawio-md-popover'; // <drawio-md> が使えるようになります
```

ビルドツールを使わない場合は、CDN から読み込めます。依存ライブラリは同梱されているので、このファイル1つで動きます。

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/drawio-md-popover@0.1/dist/drawio-md-popover.js"></script>
```

## ドキュメント

| ページ | 内容 |
|---|---|
| [はじめに](./docs/getting-started.md) | インストールと最小構成、動作環境 |
| [図の書き方](./docs/authoring.md) | draw.io でのプロパティ設定、画像の置き方、SVG の書き出し設定 |
| [API リファレンス](./docs/api.md) | 属性・プロパティ・メソッド・イベント、`mount()`、型定義 |
| [見た目の調整](./docs/styling.md) | CSS カスタムプロパティ、`::part()`、ダークモード |
| [レシピ集](./docs/recipes.md) | React / Vue、単一 HTML への埋め込み、外部からの操作 |
| [トラブルシューティング](./docs/troubleshooting.md) | うまく動かないときの確認手順 |
| [内部構成](./docs/architecture.md) | 処理の流れ・モジュール構成（コントリビューター向け） |
| [リリース手順](./docs/releasing.md) | npm への公開・バージョンアップの手順（メンテナー向け） |

## 開発

```bash
npm install
npm run dev          # デモページを開発サーバーで表示（src/ の変更が即反映）
npm test             # 単体テスト（Vitest）
npm run test:e2e     # ブラウザでのホバー動作テスト（Playwright）
npm run build        # ライブラリを dist/ に出力（ESM + UMD + 型定義）
npm run build:demo   # デモを静的サイトとして dist-demo/ に出力
```

E2E テストを初めて実行する前に `npx playwright install chromium` を実行してください。

## 図の作り方

1. draw.io でノード（または矢印）を選び、**データを編集**（Ctrl/⌘+M）で `md` プロパティを追加して Markdown を書きます。
   - 長い文章や画像の多い説明は、別ファイルにして `md-src` プロパティにパスを書くこともできます。
   - draw.io 32.8 以降の標準機能「ノート」（`note` プロパティ、HTML）もそのまま表示します。
2. **ファイル → エクスポート → SVG** で、**図のコピーを含める**（Include a copy of my diagram）をオンにして書き出します。
   - **最適化（Optimize）** をオンにすると、セル ID（`data-cell-id`）が削除されて紐付けできなくなります。オフにするか、**セルのメタデータを埋め込む** をオンにしてください。
   - 図のデータを含めずに書き出した場合は、元の `.drawio` を `xml-src` 属性で指定します。

Markdown 内の相対パス（画像・リンク・`md-src`）は、**SVG ファイルの場所** を基準に解決します。`md-src` で読み込んだファイル内の画像は、その `.md` ファイルの場所が基準です。

## 属性

| 属性 | 説明 |
|---|---|
| `src` | 書き出した SVG のパス |
| `xml-src` | `.drawio` のパス（SVG に図のデータが無い場合） |
| `base` | Markdown 内の相対パスの基準（既定は `src` の場所） |
| `trigger` | `hover`（既定。クリックで固定）または `click` |
| `attr` | Markdown のプロパティ名（既定 `md`） |
| `src-attr` | 外部 `.md` を指すプロパティ名（既定 `md-src`） |
| `placement` | 表示位置（既定 `right-start`。入りきらなければ自動で反転） |
| `no-badges` | ノートのあるセルの目印を表示しない |

イベント: `dmp-ready` / `dmp-show`（`detail.note`）/ `dmp-hide` / `dmp-error`

## JS API

```ts
import { mount } from 'drawio-md-popover';

const diagram = await mount(container, {
  svg: svgText,                 // 必須
  xml: drawioText,              // 省略時は SVG に埋め込まれた XML
  baseUrl: '/docs/',
  trigger: 'hover',
  resolveUrl: (url, kind, base) => new URL(url, base).href, // 画像を差し替えたいとき
  loadMarkdown: (url) => fetch(url).then((r) => r.text()),
});
diagram.show('gateway');
diagram.destroy();
```

`<drawio-md>` 要素でも `element.options = { resolveUrl, loadMarkdown }` や `element.load({ svg, xml })` が使えます。

## 見た目の調整

```css
drawio-md {
  --dmp-accent: #ff7a1a;
  --dmp-bg: white;
  --dmp-fg: #222;
  --dmp-border: #ddd;
  --dmp-radius: 10px;
  --dmp-max-width: 420px;
  --dmp-font: system-ui, sans-serif;
}
drawio-md::part(popover) { box-shadow: none; }
```

配色はページの `color-scheme` に追従します（ライト / ダーク）。

## 操作

- マウス: 乗せると表示、ポップアップへマウスを移しても閉じない、クリックで固定
- タッチ: タップで表示、外側をタップで閉じる
- キーボード: Tab でセルへ移動すると表示、Enter / Space で固定、Escape で閉じる

## ディレクトリ構成

```
src/
  index.ts            公開 API と <drawio-md> の自動登録
  element.ts          Web Component
  mount.ts            描画・イベント処理の本体
  parser/load.ts      .drawio / SVG 内 XML の読み込み（圧縮の展開を含む）
  parser/extract.ts   セル ID → Markdown の対応表
  render/svg.ts       SVG の埋め込み・サニタイズ・目印
  popover/popover.ts  ポップアップの表示位置（Floating UI）
  popover/markdown.ts Markdown → 安全な HTML（marked + DOMPurify）
  styles.css          Shadow DOM 内のスタイル
demo/                 デモページ（public/diagrams にサンプル図・画像・md）
tests/                単体テスト・E2E テスト
```

## セキュリティ

Markdown・ノートの HTML は DOMPurify でサニタイズし、SVG からは `<script>`・`on*` 属性・`javascript:` リンクを取り除いてから表示します。外部リンクは `target="_blank" rel="noopener noreferrer"` で開きます。

サンプルの図・画像・数値はデモ用に作成したものです。

## ライセンス

[MIT](./LICENSE) © natsuto-kun

ビルド済みファイルには marked（MIT）・DOMPurify（Apache-2.0 OR MPL-2.0）・Floating UI（MIT）が同梱されています。詳しくは [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md) を参照してください。

draw.io は JGraph Ltd の商標です。このパッケージは draw.io の非公式なツールで、JGraph Ltd とは関係ありません。
