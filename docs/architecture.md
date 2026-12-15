# 内部構成

ライブラリを改修する人向けの説明です。

## 処理の流れ

```mermaid
flowchart LR
  A["&lt;drawio-md src&gt;"] -->|fetch| B[SVG 文字列]
  B --> C["parseSvg<br/>解析・サニタイズ"]
  C --> D["getEmbeddedXml<br/>content 属性"]
  X["xml-src<br/>(.drawio)"] -.->|指定時はこちら| E
  D --> E["parseMxfile<br/>圧縮なら展開"]
  E --> F["extractNotes<br/>ページごとのノート"]
  C --> G["collectCells<br/>data-cell-id"]
  F --> H[pickPage]
  G --> H
  H --> I["セルに属性・目印を付与"]
  I --> J["イベント待ち受け"]
  J -->|ホバー / クリック / フォーカス| K["renderMarkdown<br/>marked + DOMPurify"]
  K --> L["Popover<br/>Floating UI"]
```

1. **読み込み**（`element.ts`）：`src`・`xml-src` を `fetch` し、`mount()` に渡します。
2. **SVG の準備**（`render/svg.ts`）：`DOMParser` で解析し、`<script>`・`on*` 属性・`javascript:` リンクを取り除いてから、ページに取り込みます。固定の幅・高さを外して横幅に追従させます。
3. **図のデータ**（`parser/load.ts`）：SVG ルートの `content` 属性（または `xml-src`）から `<mxfile>` を読み、ページごとの `<mxGraphModel>` にします。`<diagram>` の中身がテキストなら圧縮されているので、`DecompressionStream('deflate-raw')` で展開します。
4. **ノートの抽出**（`parser/extract.ts`）：`<object>`・`<UserObject>` の属性から `md`・`md-src`・`note` を集めます。SVG のセル ID と最もよく一致するページを選びます。
5. **紐付け**（`mount.ts`）：対応する `<g data-cell-id>` にクラス・ARIA 属性・`tabindex` を付け、目印を描きます。
6. **表示**（`popover/`）：イベントに応じて Markdown を HTML に変換し、ポップアップに表示します。

## モジュール構成

| ファイル | 役割 | 依存 |
|---|---|---|
| `src/index.ts` | 公開 API の再エクスポートと `<drawio-md>` の自動登録 | — |
| `src/element.ts` | Web Component。属性の監視・読み込み・イベント発行 | `mount` |
| `src/mount.ts` | 描画とイベント処理の本体 | 下記すべて |
| `src/parser/load.ts` | mxfile の解析・展開 | — |
| `src/parser/extract.ts` | ノートの抽出・ページの選択 | — |
| `src/render/svg.ts` | SVG の解析・サニタイズ・目印 | — |
| `src/popover/markdown.ts` | Markdown → 安全な DOM、相対パスの解決 | marked, DOMPurify |
| `src/popover/popover.ts` | ポップアップ要素と位置合わせ | @floating-ui/dom |
| `src/styles.css` | Shadow DOM 内のスタイル（`?inline` で文字列として取り込み） | — |

`parser/` と `render/` は DOM の標準 API だけで書かれているので、jsdom で単体テストできます。

## draw.io の SVG の構造

draw.io の SVG エクスポートは、セルの親子関係どおりに `<g data-cell-id>` を入れ子にします。

```xml
<svg content="<mxfile>…</mxfile>">
  <g>
    <g data-cell-id="0">
      <g data-cell-id="1">                 <!-- 既定のレイヤー -->
        <g data-cell-id="backend">         <!-- コンテナ -->
          <g>…図形…</g>
          <g>…ラベル…</g>
          <g data-cell-id="order">         <!-- 子セルはコンテナの中 -->
            <g>…図形…</g>
            <g>…ラベル…</g>
          </g>
        </g>
      </g>
    </g>
  </g>
</svg>
```

この構造を前提にしている箇所：

- **一番内側のセルを優先**：イベントの対象から親へたどり、最初に見つかった `data-dmp-note` を持つ `<g>` を使います（`mount.ts` の `cellFrom`）。
- **目印の位置**：セルの最初の子 `<g>`（図形本体）の `getBBox()` を基準にします。ラベルや子セルを含めないためです。
- **ハイライト**：CSS の `:hover` だと親のコンテナまで光るので、JS で一番内側のセルにだけ `.dmp-hover`・`.dmp-active` を付けます。

## ポップアップの状態

```mermaid
stateDiagram-v2
  [*] --> 閉
  閉 --> 表示待ち: ホバー（showDelay）
  表示待ち --> 開: タイマー
  表示待ち --> 閉: 離れる
  開 --> 非表示待ち: 離れる（hideDelay）
  非表示待ち --> 開: ポップアップに入る / セルに戻る
  非表示待ち --> 閉: タイマー
  開 --> 固定: クリック / Enter
  閉 --> 固定: クリック / タップ
  固定 --> 閉: 外側クリック / Escape / 同じセルをクリック
```

- 別のセルへ移ったときは、`showDelay` を待たずに切り替えます。
- `md-src` の読み込み中に別のセルへ移った場合、古い結果は捨てます（`token` で判定）。
- 読み込んだ `.md` は URL ごとにキャッシュし、失敗したものはキャッシュから外して次回に再試行します。

## ポップアップの配置

Floating UI の `computePosition` を `strategy: 'fixed'` で使います。

| ミドルウェア | 役割 |
|---|---|
| `offset(10)` | セルとの間隔 |
| `flip()` | 入りきらなければ反対側へ |
| `shift()` | 画面端からはみ出さないように横へずらす |
| `size()` | 最大の高さと幅を、表示できる余白に合わせる |

`autoUpdate` でスクロールやリサイズに追従し、閉じたときに解除します。

## セキュリティ

| 対象 | 対策 |
|---|---|
| Markdown・ノートの HTML | DOMPurify（HTML プロファイル）でサニタイズ |
| リンク | 外部リンクに `target="_blank" rel="noopener noreferrer"` |
| SVG | `<script>`・`on*` 属性・`javascript:` の `href` を除去 |
| 文字列の表示 | エラーメッセージなどは `textContent` で表示 |

SVG 内の `<foreignObject>`（draw.io のラベル）はそのまま残しています。信頼できない第三者が作った SVG を表示する場合は、DOMPurify の SVG プロファイルで追加のサニタイズを検討してください。

## 開発

```bash
npm run dev          # demo/ を開発サーバーで表示
npm test             # 単体テスト（tests/*.test.ts、jsdom）
npm run test:e2e     # E2E テスト（tests/*.spec.ts、Playwright）
npm run typecheck    # 型チェック
npm run build        # dist/ にライブラリと型定義を出力
npm run build:demo   # dist-demo/ にデモを出力
```

`vite.config.ts` は `--mode` で出力先を切り替えます。

| モード | ルート | 出力 |
|---|---|---|
| （なし）/ `demo` | `demo/` | `dist-demo/`（`base: './'` で、どこに置いても動く） |
| `lib` | — | `dist/`（ES モジュール + UMD + IIFE、型定義） |

### テストの範囲

| テスト | 内容 |
|---|---|
| `tests/parser.test.ts` | mxfile の解析（非圧縮・圧縮）、ノートの抽出、ページの選択、SVG のサニタイズ、Markdown の相対パス解決とサニタイズ |
| `tests/hover.spec.ts` | ホバーで開閉、画像の表示、`md-src` の読み込み、ポップアップ上で閉じないこと、クリックでの固定、キーボード操作、圧縮・分離形式の図、属性の同時変更、`trigger` プロパティへの代入 |

### サンプル図について

`demo/public/diagrams/` のサンプル図は、draw.io 本体から書き出したものではなく、SVG エクスポートの形式（`data-cell-id` の入れ子、`content` 属性）に合わせてスクリプトで生成したものです。実際の書き出しとの差を減らすため、draw.io で作り直したファイルに差し替えることをおすすめします。

## 今後の拡張案

- draw.io 公式ビューア（GraphViewer）を使った描画モード（ページ切り替え・拡大縮小）
- `data-cell-id` が無い SVG で、図形の座標からセルを推定する
- ポップアップ内の目次や「図の中で強調」などの連携機能
