# リリース手順

npm へ公開するときの手順です（メンテナー向け）。

## 初回の準備

1. [npmjs.com](https://www.npmjs.com/signup) でアカウントを作成し、**2要素認証（2FA）** を有効にします。
2. ターミナルでログインします。ブラウザが開くので、そこで認証します。

   ```bash
   npm login
   npm whoami   # ユーザー名が表示されれば OK
   ```

## 公開する

```bash
cd ~/Desktop/develop/drawio-md-popover

# 1. 公開されるファイルを確認（実際には公開されません）
npm pack --dry-run

# 2. 公開
npm publish
```

`npm publish` を実行すると、`prepublishOnly` で次の処理が自動的に走り、どれかが失敗すると公開されません。

1. `npm run typecheck`（型チェック）
2. `npm test`（単体テスト）
3. `npm run build`（`dist/` を作り直す）

2FA を有効にしている場合は、途中でワンタイムパスワードの入力（またはブラウザでの承認）を求められます。

公開されると、数分で次の URL から使えるようになります。

- https://www.npmjs.com/package/drawio-md-popover
- https://cdn.jsdelivr.net/npm/drawio-md-popover/

## 公開されるファイル

`package.json` の `files` で指定したものだけが含まれます。

```
drawio-md-popover/
├─ dist/                      ビルド済みファイルと型定義
├─ CHANGELOG.md
├─ THIRD-PARTY-NOTICES.md     同梱ライブラリのライセンス
├─ LICENSE                    （npm が自動で含める）
├─ README.md                  （npm が自動で含める）
└─ package.json               （npm が自動で含める）
```

`src/`・`demo/`・`docs/`・`tests/` は含まれません。README 内の `docs/` へのリンクは npm のページでは開けないため、GitHub などにリポジトリを公開したら、`package.json` に `repository` と `homepage` を追加してください（URL は例です）。

```json
"repository": { "type": "git", "url": "git+https://github.com/natsuto-kun/drawio-md-popover.git" },
"homepage": "https://github.com/natsuto-kun/drawio-md-popover#readme",
"bugs": "https://github.com/natsuto-kun/drawio-md-popover/issues"
```

## バージョンを上げて再公開する

[Semantic Versioning](https://semver.org/lang/ja/) に従います。

| 変更の内容 | コマンド | 例 |
|---|---|---|
| 不具合の修正のみ | `npm version patch` | 0.1.0 → 0.1.1 |
| 機能の追加（互換性あり） | `npm version minor` | 0.1.0 → 0.2.0 |
| 互換性のない変更 | `npm version major` | 0.1.0 → 1.0.0 |

> 1.0.0 未満の間は、`minor` を上げると互換性のない変更も含められる慣習です。CDN の `@0.1` 指定は 0.1.x の範囲で更新されます。

```bash
# 1. CHANGELOG.md に変更内容を書く
# 2. バージョンを上げる（package.json が更新されます。git リポジトリなら commit とタグも作られます）
npm version patch
# 3. 公開
npm publish
```

ビルド済みファイル先頭のバナー（`/*! drawio-md-popover v0.1.0 … */`）は、`package.json` のバージョンから自動で入ります。

同梱ライブラリ（marked・DOMPurify・Floating UI）を更新したときは、`THIRD-PARTY-NOTICES.md` のバージョンも更新してください。

## 公開を取り消す

公開から **72時間以内** で、他のパッケージから依存されていなければ取り消せます。

```bash
npm unpublish drawio-md-popover@0.1.0
```

取り消したバージョン番号は再利用できません。72時間を過ぎた場合や、問題のあるバージョンを使わないよう知らせたい場合は、非推奨にします。

```bash
npm deprecate drawio-md-popover@0.1.0 "不具合があるため 0.1.1 以降を使ってください"
```
