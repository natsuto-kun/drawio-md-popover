# はじめに

## インストール

### npm

```bash
npm install drawio-md-popover
```

```ts
import 'drawio-md-popover';
```

依存ライブラリ（marked・DOMPurify・Floating UI）はビルド済みファイルに同梱されているので、`npm install` で追加のパッケージは入りません。

### CDN

ビルドツールを使わない場合は、jsDelivr や unpkg から読み込めます。

```html
<!-- ES モジュール（推奨） -->
<script type="module" src="https://cdn.jsdelivr.net/npm/drawio-md-popover@0.1/dist/drawio-md-popover.js"></script>

<!-- 従来の <script>（グローバル変数 DrawioMdPopover） -->
<script src="https://cdn.jsdelivr.net/npm/drawio-md-popover@0.1/dist/drawio-md-popover.iife.js"></script>
```

本番環境では、`@0.1.0` のようにバージョンを固定することをおすすめします。

### パッケージに含まれるファイル

| ファイル | 形式 | 用途 |
|---|---|---|
| `dist/drawio-md-popover.js` | ES モジュール | `import` や `<script type="module">` |
| `dist/drawio-md-popover.umd.cjs` | UMD | `require()`（CommonJS） |
| `dist/drawio-md-popover.iife.js` | IIFE | 従来の `<script>`。グローバル変数 `DrawioMdPopover` |
| `dist/*.d.ts` | 型定義 | TypeScript |

どの形式も、読み込んだ時点で `<drawio-md>` 要素を登録します。

## 最小構成

```html
<!DOCTYPE html>
<html lang="ja">
  <body>
    <drawio-md src="./diagrams/architecture.drawio.svg"></drawio-md>

    <script type="module">
      import 'drawio-md-popover';
    </script>
  </body>
</html>
```

`import 'drawio-md-popover'` を実行した時点で `<drawio-md>` 要素が自動的に登録されます。

> **注意**: TypeScript で型だけを import すると、その import はビルド時に消えて要素が登録されません。
>
> ```ts
> // NG: DrawioMdElement を型としてしか使っていないと、この行ごと削除される
> import { DrawioMdElement } from 'drawio-md-popover';
>
> // OK: 登録のための import と、型の import を分ける
> import 'drawio-md-popover';
> import type { DrawioMdElement } from 'drawio-md-popover';
> ```

## 図を用意する

draw.io 側の準備は [図の書き方](./authoring.md) を参照してください。要点は次の2つです。

- ノードの **データを編集**（Ctrl/⌘+M）で `md` プロパティを追加して Markdown を書く
- SVG で書き出すときに **図のコピーを含める** をオン、**最適化** をオフにする

## ファイルの置き方

Markdown 内の画像などの相対パスは、**SVG ファイルの場所** を基準に解決されます。図と画像はまとめて置くのがおすすめです。

```
public/
└─ diagrams/
   ├─ architecture.drawio.svg   ← <drawio-md src="diagrams/architecture.drawio.svg">
   ├─ images/
   │  └─ auth-flow.png          ← Markdown では ![](images/auth-flow.png)
   └─ docs/
      └─ order-service.md       ← md-src="docs/order-service.md"
```

## 動作環境

次の機能を使っているため、2024年以降の主要ブラウザが必要です。

| 機能 | 用途 | 対応の目安 |
|---|---|---|
| Custom Elements / Shadow DOM | `<drawio-md>` 要素 | すべての主要ブラウザ |
| `DecompressionStream('deflate-raw')` | 圧縮された図の展開 | Chrome 103 / Safari 16.4 / Firefox 113 |
| CSS `light-dark()` | ライト・ダークの配色 | Chrome 123 / Safari 17.5 / Firefox 120 |
| CSS `color-mix()` | ハイライトの色 | Chrome 111 / Safari 16.2 / Firefox 113 |

`light-dark()` に対応していないブラウザでは、ポップアップの背景色が付かなくなります。古いブラウザにも対応する場合は、[見た目の調整](./styling.md#古いブラウザへの対応) のように色を直接指定してください。

## ローカルでデモを動かす

```bash
cd ~/Desktop/develop/drawio-md-popover
npm install
npm run dev
```

デモページは `src/` を直接読み込んでいるので、ライブラリを書き換えるとすぐ反映されます。

## 次に読む

- [図の書き方](./authoring.md)
- [API リファレンス](./api.md)
