# Changelog

このプロジェクトの変更履歴です。バージョン番号は [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## 0.1.0 - 2026-12-09

最初の公開版です。

### 追加

- `<drawio-md>` Web Component（`src` / `xml-src` / `base` / `trigger` / `attr` / `src-attr` / `placement` / `no-badges` 属性）
- ノードと矢印の `md`（インライン Markdown）・`md-src`（外部 .md ファイル）・`note`（draw.io 標準ノート）の表示
- 画像・リンク・`md-src` の相対パス解決（`resolveUrl` で差し替え可能）
- 圧縮された図、SVG と .drawio が別ファイルの図、複数ページの図への対応
- ホバー・クリック・タップ・キーボード操作、目印の表示
- `mount()` と低レベル関数（`parseMxfile` / `extractNotes` / `renderMarkdown` など）
- CSS カスタムプロパティと `::part()` による見た目の調整、ライト・ダーク配色
- ES モジュールと UMD のビルド、TypeScript の型定義
