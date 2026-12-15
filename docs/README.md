# drawio-md-popover ドキュメント

draw.io のノードや矢印に書いた Markdown（画像つき）を、マウスを乗せるだけでポップアップ表示する Web Component のドキュメントです。

## 目次

| ページ | 内容 |
|---|---|
| [はじめに](./getting-started.md) | インストールと最小構成、動作環境 |
| [図の書き方](./authoring.md) | draw.io でのプロパティ設定、画像の置き方、SVG の書き出し設定 |
| [API リファレンス](./api.md) | `<drawio-md>` の属性・プロパティ・メソッド・イベント、`mount()` と各関数、型定義 |
| [見た目の調整](./styling.md) | CSS カスタムプロパティ、`::part()`、ダークモード |
| [レシピ集](./recipes.md) | React / Vue での使い方、単一 HTML への埋め込み、外部からの操作など |
| [トラブルシューティング](./troubleshooting.md) | ポップアップが出ない・画像が表示されないときの確認手順 |
| [内部構成](./architecture.md) | 処理の流れ、モジュール構成、開発・テストの方法（コントリビューター向け） |
| [リリース手順](./releasing.md) | npm への公開とバージョンアップの手順（メンテナー向け） |

## 3行でわかる使い方

1. draw.io でノードを選び、**データを編集**（Ctrl/⌘+M）で `md` プロパティに Markdown を書く
2. **ファイル → エクスポート → SVG** で、**図のコピーを含める** をオン・**最適化** をオフにして書き出す
3. HTML に `<drawio-md src="書き出した.svg"></drawio-md>` を置く

```bash
npm install drawio-md-popover
```

```html
<script type="module">
  import 'drawio-md-popover';
</script>

<drawio-md src="./architecture.drawio.svg"></drawio-md>
```
