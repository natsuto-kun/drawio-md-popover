## 注文サービス

> この内容は `docs/order-service.md` から読み込んでいます（`md-src` プロパティ）。

注文の作成から発送までを管理します。

![注文ステータスの遷移](../images/order-states.svg)

| エンドポイント | 説明 |
|---|---|
| `POST /orders` | 注文を作成 |
| `GET /orders/:id` | 注文を取得 |
| `POST /orders/:id/cancel` | 注文をキャンセル |

詳しくは [設計ドキュメント](https://example.com/docs/orders) を参照してください。
