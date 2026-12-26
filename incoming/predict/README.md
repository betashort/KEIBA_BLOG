# レース予想 YAML の受け渡し

予想プロジェクトは、開催日 YAML をこのフォルダに置く。年・月のサブフォルダは作らない。

| 項目 | 内容 |
| ---- | ---- |
| ファイル名 | 事前は `{YYYY-MM-DD}-before.yaml`、直前は `{YYYY-MM-DD}-just.yaml`（中身の `date` と一致。`.yml` は不可） |
| 形式 | [競馬予想フォーマット](../../doc/reference/keiba-predict-format/README.md) の version 2 |
| `$schema`（任意） | `../../doc/reference/keiba-predict-format/schema.json`。取り込み時に正本側のパスへ書き換える |

このフォルダの YAML は Git に入れない。`npm run dev` / `npm run build` / `npm run storybook` の前に取り込みが走る。

1. ファイル名・`version: 2`・`date` を検証する
2. `keiba-blog/src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}.yaml` へ **コピー**する（接尾辞は外す。同日は事前を先に取り込み、直前で上書き）
3. 成功したファイルだけ、ここから削除する

inbox が空なら何もしない。失敗したファイルは残し、取り込みは失敗する。正本の YAML をコミットする。

手動で取り込む場合:

```bash
docker compose exec node sh -c "cd keiba-blog && npm run ingest-predict"
```
