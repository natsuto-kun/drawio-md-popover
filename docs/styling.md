# 見た目の調整

`<drawio-md>` の中身は Shadow DOM に入っているので、ページの CSS の影響を受けません。見た目は **CSS カスタムプロパティ** と **`::part()`** で調整します。

## CSS カスタムプロパティ

```css
drawio-md {
  --dmp-accent: #ff7a1a;
  --dmp-max-width: 420px;
}
```

| プロパティ | 既定値（ライト / ダーク） | 用途 |
|---|---|---|
| `--dmp-accent` | `#2f7de1` | セルのハイライト、目印、リンク、引用の線 |
| `--dmp-bg` | `#ffffff` / `#1d2330` | ポップアップの背景、目印の縁 |
| `--dmp-fg` | `#1b2330` / `#e6e9ef` | ポップアップの文字 |
| `--dmp-muted` | `#5b6576` / `#9aa4b5` | 引用・読み込み中の文字 |
| `--dmp-border` | `#d9dee7` / `#343c4c` | ポップアップの枠線、表の罫線 |
| `--dmp-code-bg` | `#f2f4f8` / `#262d3b` | コード・表の見出しの背景 |
| `--dmp-radius` | `10px` | ポップアップの角丸 |
| `--dmp-max-width` | `380px` | ポップアップの最大幅 |
| `--dmp-font` | `system-ui, …, 'Hiragino Sans', 'Noto Sans JP', sans-serif` | ポップアップのフォント |

ポップアップの最大の高さは、画面の 70% と表示できる余白の小さいほうに自動で調整されます。はみ出した分はポップアップ内でスクロールします。

## `::part()`

| パート名 | 要素 |
|---|---|
| `canvas` | SVG を入れている箱 |
| `popover` | ポップアップの外枠 |
| `popover-body` | ポップアップの中身（余白を含む） |

```css
/* 影を消して、枠線を太くする */
drawio-md::part(popover) {
  box-shadow: none;
  border-width: 2px;
}

/* 中身の余白と文字サイズ */
drawio-md::part(popover-body) {
  padding: 20px;
  font-size: 15px;
}

/* 図の背景 */
drawio-md::part(canvas) {
  background: #fafafa;
  border-radius: 8px;
}
```

> `::part()` の中の子孫要素（`h2` や `img` など）は、外の CSS から個別に指定できません。見出しや表の細かい調整が必要な場合は、`src/styles.css` を編集してください。

## ダークモード

既定の色は CSS の `light-dark()` で指定しているので、ページの `color-scheme` に追従します。

```css
/* OS の設定に合わせる */
:root { color-scheme: light dark; }

/* 常にダーク */
:root { color-scheme: dark; }
```

図（SVG）自体も `color-scheme` を引き継ぐので、draw.io が `light-dark()` で書き出した色はページの配色に合わせて切り替わります。

特定の図だけ配色を固定することもできます。

```css
drawio-md.always-light { color-scheme: light; }
```

## 古いブラウザへの対応

`light-dark()` に対応していないブラウザでは、既定の色が無効になります。色を直接指定すれば表示できます。

```css
drawio-md {
  --dmp-bg: #ffffff;
  --dmp-fg: #1b2330;
  --dmp-muted: #5b6576;
  --dmp-border: #d9dee7;
  --dmp-code-bg: #f2f4f8;
}
@media (prefers-color-scheme: dark) {
  drawio-md {
    --dmp-bg: #1d2330;
    --dmp-fg: #e6e9ef;
    --dmp-muted: #9aa4b5;
    --dmp-border: #343c4c;
    --dmp-code-bg: #262d3b;
  }
}
```

## 目印を消す

```html
<drawio-md src="..." no-badges></drawio-md>
```

## アニメーション

ポップアップは表示時に 0.14 秒のフェードインをします。OS で「視差効果を減らす」（`prefers-reduced-motion: reduce`）が有効な場合はアニメーションしません。

## 例：社内のデザインに合わせる

```css
drawio-md {
  --dmp-accent: #e60033;
  --dmp-radius: 4px;
  --dmp-max-width: 480px;
  --dmp-font: 'Noto Sans JP', sans-serif;
}
drawio-md::part(popover) {
  box-shadow: 0 4px 12px rgb(0 0 0 / .12);
}
```
