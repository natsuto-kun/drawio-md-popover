# API リファレンス

- [`<drawio-md>` 要素](#drawio-md-要素)
  - [属性](#属性) / [プロパティ](#プロパティ) / [メソッド](#メソッド) / [イベント](#イベント)
- [`mount()`](#mount)
  - [MountOptions](#mountoptions) / [MountedDiagram](#mounteddiagram)
- [低レベル関数](#低レベル関数)
- [型定義](#型定義)
- [操作とアクセシビリティ](#操作とアクセシビリティ)

---

## `<drawio-md>` 要素

```html
<drawio-md src="architecture.drawio.svg" trigger="hover" placement="right-start"></drawio-md>
```

`import 'drawio-md-popover'` で自動的に登録されます。別のタグ名で登録したい場合は [`defineDrawioMd()`](#definedrawiomdtagname) を使います。

### 属性

| 属性 | 値 | 既定値 | 説明 |
|---|---|---|---|
| `src` | URL | — | draw.io で書き出した SVG |
| `xml-src` | URL | — | `.drawio` ファイル。SVG に図のデータが含まれていない場合に指定 |
| `base` | URL | `src` の場所 | Markdown 内の相対パス（画像・リンク・`md-src`）の基準 |
| `trigger` | `hover` \| `click` | `hover` | `hover`: マウスを乗せると表示、クリックで固定 / `click`: クリックでのみ表示 |
| `attr` | 文字列 | `md` | インライン Markdown のプロパティ名 |
| `src-attr` | 文字列 | `md-src` | 外部 `.md` ファイルを指すプロパティ名 |
| `placement` | [Placement](#placement) | `right-start` | ポップアップの表示位置。入りきらない場合は自動で反転・移動します |
| `no-badges` | 真偽（属性の有無） | なし | ノートのあるセルの右上に目印を表示しない |

属性を変更すると、図を描き直します。

- `src`・`xml-src` の変更 → ファイルを読み込み直す
- `trigger` の変更 → 描き直さずに、開き方だけを切り替える
- それ以外 → 読み込み済みのデータで描き直す

複数の属性を同時に変更しても、描き直しは1回にまとめられます。

#### Placement

[Floating UI](https://floating-ui.com/docs/computePosition#placement) の配置名を指定します。

`top` / `top-start` / `top-end` / `right` / `right-start` / `right-end` / `bottom` / `bottom-start` / `bottom-end` / `left` / `left-start` / `left-end`

### プロパティ

| プロパティ | 型 | 説明 |
|---|---|---|
| `options` | [`ElementOptions`](#elementoptions) | `resolveUrl`・`loadMarkdown` などの関数オプション。読み込み前に設定します |
| `diagram` | [`MountedDiagram`](#mounteddiagram) \| `null` | 表示中の図。読み込み前は `null`（読み取り専用） |
| `trigger` | `'hover'` \| `'click'` | `trigger` 属性の現在の値。代入すると属性も変わります |

#### ElementOptions

[`MountOptions`](#mountoptions) のうち、関数やタイミングに関するものです。

| キー | 型 | 説明 |
|---|---|---|
| `resolveUrl` | [`ResolveUrl`](#resolveurl) | 相対パスの解決方法を差し替える |
| `loadMarkdown` | `(url: string) => Promise<string>` | `md-src` の読み込み方法を差し替える |
| `showDelay` | `number` | 表示までの待ち時間（ms） |
| `hideDelay` | `number` | 非表示までの猶予（ms） |
| `onShow` | `(note: CellNote) => void` | 表示したとき |
| `onHide` | `() => void` | 閉じたとき |

`options` は描画のときに読み取られます。HTML に書いた要素の `options` を確実に反映するには、設定したあとで [`loadFromAttributes()`](#loadfromattributes) を呼びます。

```ts
const el = document.querySelector('drawio-md')!;
el.options = { hideDelay: 400 };
await el.loadFromAttributes();
```

### メソッド

#### `load(source)`

文字列から直接読み込みます。ファイルのドロップや、API から取得した SVG を表示するときに使います。

```ts
load(source: { svg: string; xml?: string; baseUrl?: string }): Promise<MountedDiagram | null>
```

| 引数 | 説明 |
|---|---|
| `svg` | SVG の文字列（必須） |
| `xml` | `.drawio` の文字列。省略時は SVG に埋め込まれたデータを使う |
| `baseUrl` | 相対パスの基準。省略時は `document.baseURI`（`base` 属性があればそちらが優先） |

失敗した場合は `null` を返し、要素内にエラーメッセージを表示して `dmp-error` イベントを発行します。

```ts
const file = input.files![0];
await el.load({ svg: await file.text() });
```

#### `loadFromAttributes()`

`src`・`xml-src` 属性のファイルを読み込み直します。

```ts
loadFromAttributes(): Promise<MountedDiagram | null>
```

### イベント

すべて `bubbles: true`・`composed: true` で発行されるので、親要素でもまとめて受け取れます。

| イベント | `detail` | 発行されるタイミング |
|---|---|---|
| `dmp-ready` | `{ notes: CellNote[] }` | 図の描画が終わったとき |
| `dmp-show` | `{ note: CellNote }` | ポップアップを表示したとき |
| `dmp-hide` | なし | ポップアップを閉じたとき |
| `dmp-error` | `{ error: unknown }` | 読み込み・描画に失敗したとき |

```ts
el.addEventListener('dmp-show', (e) => {
  const { note } = (e as CustomEvent<{ note: CellNote }>).detail;
  console.log(`${note.label} を表示`);
});
```

---

## `mount()`

Web Component を使わずに、任意の要素へ図を描画します。

```ts
import { mount } from 'drawio-md-popover';

const diagram = await mount(document.getElementById('diagram')!, {
  svg: await fetch('/diagrams/architecture.drawio.svg').then((r) => r.text()),
  baseUrl: new URL('/diagrams/', location.href).href,
});
```

```ts
mount(target: HTMLElement | ShadowRoot, options: MountOptions): Promise<MountedDiagram>
```

失敗した場合は例外を投げます（SVG を解析できない、図のデータが無い、など）。

> `mount()` はスタイルを追加しません。`<drawio-md>` を使わない場合は、`src/styles.css` を参考にスタイルを用意してください（`:host` を `.dmp-root` などに読み替えます）。

### MountOptions

| キー | 型 | 既定値 | 説明 |
|---|---|---|---|
| `svg` | `string` | — | **必須**。draw.io で書き出した SVG |
| `xml` | `string` | SVG 内のデータ | `.drawio` の XML |
| `baseUrl` | `string` | `document.baseURI` | 相対パスの基準 URL |
| `trigger` | `'hover'` \| `'click'` | `'hover'` | 開き方 |
| `placement` | `Placement` | `'right-start'` | 表示位置 |
| `badges` | `boolean` | `true` | 目印を表示するか |
| `showDelay` | `number` | `120` | 表示までの待ち時間（ms）。別のセルへ移ったときは待たずに切り替えます |
| `hideDelay` | `number` | `200` | 非表示までの猶予（ms）。この間にポップアップへマウスを移せます |
| `attr` | `string` | `'md'` | インライン Markdown のプロパティ名 |
| `srcAttr` | `string` | `'md-src'` | 外部 `.md` のプロパティ名 |
| `noteAttr` | `string` \| `null` | `'note'` | draw.io 標準ノートのプロパティ名。`null` で無効 |
| `resolveUrl` | [`ResolveUrl`](#resolveurl) | [`defaultResolveUrl`](#defaultresolveurl) | 相対パスの解決方法 |
| `loadMarkdown` | `(url) => Promise<string>` | `fetch` | `md-src` の読み込み方法 |
| `popoverHost` | `HTMLElement` \| `ShadowRoot` | `target` | ポップアップ要素を追加する場所 |
| `onShow` | `(note: CellNote) => void` | — | 表示したとき |
| `onHide` | `() => void` | — | 閉じたとき |

> `noteAttr` は `mount()` でのみ指定できます。`<drawio-md>` では常に `note` を読み取ります。

### MountedDiagram

`mount()` の戻り値、および `<drawio-md>` の `diagram` プロパティです。

| メンバー | 型 | 説明 |
|---|---|---|
| `svg` | `SVGSVGElement` | 描画した SVG 要素 |
| `notes` | `CellNote[]` | ポップアップを設定できたセルの一覧 |
| `missingCellIds` | `boolean` | SVG に `data-cell-id` が無く、紐付けできなかった場合に `true` |
| `show(id)` | `(id: string) => Promise<void>` | セル ID を指定してポップアップを開く（固定表示） |
| `hide()` | `() => void` | ポップアップを閉じる |
| `setTrigger(t)` | `(t: Trigger) => void` | 開き方を切り替える |
| `destroy()` | `() => void` | イベントを解除し、SVG とポップアップを取り除く |

```ts
// 一覧から選んだノードのポップアップを開く
el.diagram?.show('gateway');
```

---

## 低レベル関数

独自の描画処理を作る場合や、図の内容だけを取り出したい場合に使います。

### `parseMxfile(xml)`

`.drawio` の XML（`<mxfile>` または `<mxGraphModel>`）をページの配列にします。圧縮された図は自動で展開します。

```ts
parseMxfile(xml: string): Promise<DiagramPage[]>
```

### `getEmbeddedXml(svg)`

draw.io の SVG のルート要素（`content` 属性）から、埋め込まれた XML を取り出します。無い場合は `null`。

```ts
getEmbeddedXml(svg: SVGSVGElement): string | null
```

### `inflateDiagram(text)`

deflate-raw + base64 で圧縮された図のデータを展開します。

```ts
inflateDiagram(text: string): Promise<string>
```

### `extractNotes(page, options?)`

1ページ分のモデルから、ポップアップの内容を持つセルを集めます。

```ts
extractNotes(page: DiagramPage, options?: ExtractOptions): PageNotes
```

```ts
// 図に書かれた Markdown を一覧にする
const svg = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement as unknown as SVGSVGElement;
const pages = await parseMxfile(getEmbeddedXml(svg)!);
for (const page of pages) {
  for (const note of extractNotes(page).notes.values()) {
    console.log(note.id, note.label, note.markdown);
  }
}
```

### `pickPage(pages, svgCellIds)`

SVG に含まれるセル ID と最もよく一致するページを選びます。

```ts
pickPage(pages: PageNotes[], svgCellIds: Iterable<string>): PageNotes | null
```

### `renderMarkdown(markdown, baseUrl, resolveUrl?)`

Markdown をサニタイズ済みの `DocumentFragment` に変換します。画像とリンクの相対パスを解決し、外部リンクは新しいタブで開くようにします。

```ts
renderMarkdown(markdown: string, baseUrl: string, resolveUrl?: ResolveUrl): DocumentFragment
```

### `defaultResolveUrl`

既定の相対パス解決です。絶対 URL・`data:`・`#`・`//` で始まるものはそのまま、それ以外は `baseUrl` を基準に解決します。

```ts
defaultResolveUrl(url: string, kind: UrlKind, baseUrl: string): string
```

### `defineDrawioMd(tagName?)`

カスタム要素を登録します。既に登録済みの場合は何もしません。

```ts
defineDrawioMd(tagName?: string): void   // 既定は 'drawio-md'
```

```ts
defineDrawioMd('arch-diagram'); // <arch-diagram src="..."> として使える
```

---

## 型定義

### CellNote

```ts
interface CellNote {
  id: string;           // セル ID（SVG の data-cell-id と一致）
  label: string;        // ノードのラベル（HTML タグを除いたテキスト）
  markdown?: string;    // md プロパティ
  markdownSrc?: string; // md-src プロパティ
  html?: string;        // note プロパティ
  edge: boolean;        // 矢印かどうか
}
```

### ResolveUrl

```ts
type UrlKind = 'image' | 'link' | 'markdown';
type ResolveUrl = (url: string, kind: UrlKind, baseUrl: string) => string;
```

`kind` は、そのパスが画像・リンク・`md-src` のどれかを表します。`md-src` の中身を解決するときの `baseUrl` は、その `.md` ファイルの URL です。

### その他

```ts
type Trigger = 'hover' | 'click';

type Placement =
  | 'top' | 'top-start' | 'top-end'
  | 'right' | 'right-start' | 'right-end'
  | 'bottom' | 'bottom-start' | 'bottom-end'
  | 'left' | 'left-start' | 'left-end';

interface DiagramPage { id: string; name: string; model: Element }

interface ExtractOptions {
  attr?: string;             // 既定 'md'
  srcAttr?: string;          // 既定 'md-src'
  noteAttr?: string | null;  // 既定 'note'
}

interface PageNotes {
  page: DiagramPage;
  notes: Map<string, CellNote>;
  cellIds: Set<string>;      // ページ内の全セル ID
}

interface LoadSource { svg: string; xml?: string; baseUrl?: string }
```

---

## 操作とアクセシビリティ

| 操作 | `trigger="hover"` | `trigger="click"` |
|---|---|---|
| マウスを乗せる | 表示 | — |
| セルから離れる | 閉じる（ポップアップへ移った場合は閉じない） | — |
| クリック | 固定表示（もう一度クリックで閉じる） | 固定表示 |
| 外側をクリック | 閉じる | 閉じる |
| タップ（タッチ操作） | 固定表示 | 固定表示 |
| Tab でセルへ移動 | 表示 | 表示 |
| Enter / Space | 固定表示の切り替え | 固定表示の切り替え |
| Escape | 閉じる（ポップアップ内にいた場合はセルへ戻る） | 同左 |

ポップアップを持つセルには次の属性が付きます。

- `tabindex="0"`・`role="button"`・`aria-haspopup="dialog"`
- `aria-label="〈ラベル〉 の詳細を表示"`
- 表示中は `aria-expanded="true"`・`aria-controls="〈ポップアップの id〉"`

ポップアップ本体は `role="dialog"` で、`aria-label` にノードのラベルが入ります。
