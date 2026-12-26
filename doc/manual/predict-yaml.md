# レース予想 YAML の取り込み

予想プロジェクトは開催日 YAML を `incoming/predict/` に置く。ブログはビルド前に、年・月フォルダへコピーしてから画面を作る。移動はしない。

フォーマットは [競馬予想フォーマット定義書](../reference/keiba-predict-format/README.md)。画面の元データは取り込み後の正本である。

## 1. 置き場

| 役割 | パス | Git |
| ---- | ---- | --- |
| 受け渡し（inbox） | 事前 `incoming/predict/{YYYY-MM-DD}-before.yaml`、直前 `incoming/predict/{YYYY-MM-DD}-just.yaml` | 入れない |
| 正本 | `keiba-blog/src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}.yaml` | コミットする |
| 雛形 | `keiba-blog/src/articles/predict/template.yaml` | 読み込まない |

inbox はフラットにする。`{YYYY}/{MM}/` はブログ側が `date` から決める。正本のファイル名から `-before` / `-just` は外す。

## 2. 手順

1. 予想プロジェクトが事前なら `{YYYY-MM-DD}-before.yaml`、直前なら `{YYYY-MM-DD}-just.yaml` を `incoming/predict/` に置く
2. 次のいずれかで取り込む
   - `npm run ingest-predict`（手動）
   - `npm run dev` / `npm run build` / `npm run storybook`（前処理）
3. 正本の YAML をコミットする
4. 本番は `npm run build` のあと `dist/` をデプロイする（[デプロイ](./deploy.md)）

```bash
docker compose exec node sh -c "cd keiba-blog && npm run ingest-predict"
```

inbox が空なら何もしない。同じ開催日は事前を先に取り込み、直前で上書きする。

## 3. 取り込みがすること

1. ファイル名が `{YYYY-MM-DD}-before.yaml` または `{YYYY-MM-DD}-just.yaml` であること
2. `version` が整数 `2`、`date` がファイル名の日付と一致、`meetings` が 1 件以上
3. `$schema` を正本からの相対パスに書き換える
4. `{YYYY}/{MM}/{YYYY-MM-DD}.yaml` へコピーする
5. 成功したファイルだけ inbox から削除する

失敗したファイルは inbox に残し、コマンドは失敗する。`.yml` やサブフォルダ、README / `.gitkeep` 以外の非 YAML は受け付けない。接尾辞なしの `{YYYY-MM-DD}.yaml` も受け付けない。

## 4. 画面への反映

取り込み後、`src/data/predictYaml.ts` が正本を読む。開催日ページは YAML があれば必ず、詳細ページは各レースで作る。`article` は本文・注目馬コメントの上書き。
