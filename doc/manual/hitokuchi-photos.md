# 愛馬日記の写真書き出し

愛馬日記のスライドショー用に、馬の写真を用意する手順。表示コンポーネントは画像を変換しない。マスターを `keiba-blog/media-master/` に置くと、ビルドが公開用 WebP を書き出す。

変換の仕様は [アーキテクチャ設計書 §4.4](../03_design/architecture_design.md#44-愛馬日記の写真)。画面上の置き場所は [愛馬日記 UI 設計](../03_design/UI_design/profile/aiba-diary.md) を参照する。Front Matter の形は [アーキテクチャ設計書 §4.2](../03_design/architecture_design.md#42-front-matter定義) を参照する。

## 1. どこに出るか

| 場所 | 元データ | 表示 |
| ---- | -------- | ---- |
| 紹介タブ先頭 | `{bamei}/index.md` の `photos` | 複数枚ならスライドショー |
| 日記タブ・各観戦記の見出し直後 | `{bamei}/{YYYY-MM-DD}-{slug}.md` の `photos` | 同上 |

スライドの枠は幅最大 576px、縦横比 **3:2**、`object-cover`（枠に合わせて端を切る）。16:9 や 4:3、縦写真をそのまま置くと、端が切れる。

`src` 未設定の項目は、画像の代わりに `alt` のプレースホルダを出す。

## 2. 推奨スペック

構図は 3:2 に合わせる。画素の縮小と WebP 化はビルドが行う。手作業でリサイズしない。

| 項目 | マスター | 公開用（ビルドが書く） |
| ---- | -------- | ---------------------- |
| 置き場所 | `keiba-blog/media-master/hitokuchi/` | `keiba-blog/public/images/hitokuchi/` |
| 形式 | JPEG または PNG（HEIC は不可） | WebP |
| 画素数 | 問わない。大きいほどよい | **2400 × 1600 以内**。縦横比は維持し、拡大しない |
| 品質 | 撮影のまま | **quality 85** |
| 容量 | 制限なし | **1MB 以下**。超えるとビルドが失敗する |
| 切り抜き | しない（構図は §5） | 3:2 への自動切り抜きはしない |

表示は幅 576px の 3:2 である。2400 × 1600 はその約 4 倍で、拡大表示の余地を残す上限である。

## 3. 配置と命名

マスターのルートは `keiba-blog/media-master/`。愛馬日記は、その中の `hitokuchi/` に置く。馬フォルダまでの並びは、記事 `src/articles/hitokuchi/{出生年度}/{clubId}/{bamei}/` および公開用 `public/images/hitokuchi/` と揃える。`{出生年度}` は `birthDate` の年、`{clubId}` は所属クラブ ID、`{bamei}` は英名 kebab-case（URL の `{bamei}`）である。

```text
keiba-blog/media-master/hitokuchi/{出生年度}/{clubId}/{bamei}/
  profile/                          # 紹介（index.md）
    body.jpg                        # 馬体
    paddock.jpg                     # パドック
    portrait.jpg                    # 顔（任意）
  {YYYY-MM-DD}/                     # 日記。フォルダ名は観戦記の date
    paddock.jpg
    paddock2.jpg
    entering.jpg
    warm-up.jpg
    racing.jpg
    goal.jpg
```

ビルドは同じ相対パスの WebP を書く。拡張子だけ `.webp` になる。

```text
keiba-blog/public/images/hitokuchi/2024/dmm/flashing-ruby/profile/body.webp
keiba-blog/public/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/paddock.webp
```

マスターを `public/` に置かない。Vite は `public/` をそのまま `dist/` にコピーするため、原寸の JPEG が本番に上がる。

同じ日に枚数を足すときは、`paddock3.jpg` や `racing2.jpg` のように番号を付ける。

日記の `{scene}` は次の順で揃える。

| 順 | scene | 意味 |
| -- | ----- | ---- |
| 1 | `paddock` | パドック |
| 2 | `paddock2` | パドック2 |
| 3 | `entering` | 馬場入場 |
| 4 | `warm-up` | 返し馬 |
| 5 | `racing` | レース |
| 6 | `goal` | ゴール |

Front Matter の `src` は、公開用 WebP のサイトルートからのパス（`public` は書かない）。

```yaml
photos:
  - alt: "フラッシングルビーの馬体"
    caption: "黒鹿毛の牝馬"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/profile/body.webp"
```

- `alt`: 必須。馬名と場面を入れる
- `caption`: 任意。スライド下の説明。日付や馬名は画像に焼き込まない
- 配列の先頭が最初に出る写真。紹介タブでは、いちばん見せたい写真を先頭にする

### 3.1 ビルドが行うこと

`npm run dev` と `npm run build` の前に、同じ変換が走る。変換だけ行うときは `npm run images`。

- マスターが公開用 WebP より新しいときだけ再変換する
- EXIF の向きを適用し、位置情報などのメタデータは落とす
- 1 枚やめるときは、そのマスターファイルを消す。同じフォルダに他のマスターが残っていれば、次回の変換が対応する WebP を消す
- 日付フォルダごとやめるときは、`media-master/hitokuchi/` と `public/images/hitokuchi/` の同じ相対フォルダを両方消す
- マスターが無い環境（別 PC で clone した直後など）では、既にある WebP を消さない
- 記事の `src` が指すファイルが無いとき、ビルドは失敗する

`keiba-blog/.gitignore` は `*.jpg`、`*.png`、`*.webp` を除外する。マスターも生成した公開用 WebP もコミットしない。マスター本体は、撮影元のフォルダにも残す。公開用 WebP はビルド時に書き出す。

馬フォルダ（`{出生年度}/{clubId}/{bamei}/`）は、`public/images/hitokuchi/` と同じ相対パスに `.gitkeep` を置く。`profile/` と日付フォルダは、マスターを置いたときに作る。日付フォルダへ `.gitkeep` を置くと、マスターが無い環境でもそのディレクトリが残り、ビルドが対応する WebP を消す。

既存記事の `src` が `.jpg` の間は、そのファイルをマスターとして `media-master/hitokuchi/` の同じ相対パスへ移し、`src` を `.webp` に書き換えてからビルドする。

## 4. 枚数

| 用途 | 目安 | 上限 |
| ---- | ---- | ---- |
| 紹介（`index.md`） | 2〜4 枚 | 6 枚 |
| 日記（1 エントリ） | 2〜4 枚 | 6 枚 |

自動切替は 5 秒。8 枚を超えると一周が長い。1 枚だけなら前後ボタンは出ず、静止画になる。

## 5. 構図

`object-cover` は端を切る。重要部分は中央に置く。ビルドは 3:2 に切り抜かない。

- **セーフエリア**: 画面中央 80% に馬体・顔・ゼッケンを入れる。端 10% 程度は切れてもよい
- **大きさ**: 馬が画面の 60〜80% を占める。広すぎると小さく、寄りすぎると欠ける
- **水平**: 地面・柵が傾いていないこと
- **文字なし**: 日付・馬名は `caption` で出す
- **露出**: パドックの逆光は顔が落ちやすい。顔が読める露出を優先

紹介と日記の役割例:

| 用途 | 内容の例 |
| ---- | -------- |
| 紹介 | 馬体、パドック、顔、放牧 |
| 日記 | パドック、パドック2、馬場入場、返し馬、レース、ゴール |

## 6. Front Matter の書き方

紹介（`index.md`）:

```yaml
photos:
  - alt: "フラッシングルビーの馬体"
    caption: "黒鹿毛の牝馬"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/profile/body.webp"
  - alt: "フラッシングルビーのパドック"
    caption: "パドック"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/profile/paddock.webp"
```

日記（`{YYYY-MM-DD}-{slug}.md`）は、次の6枚をこの順で書く。`src` はマスターを置いてからコメントを外す。

```yaml
photos:
  - alt: "メイクデビュー小倉のパドック"
    caption: "パドック"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/paddock.webp"
  - alt: "メイクデビュー小倉のパドック2"
    caption: "パドック2"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/paddock2.webp"
  - alt: "メイクデビュー小倉の馬場入場"
    caption: "馬場入場"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/entering.webp"
  - alt: "メイクデビュー小倉の返し馬"
    caption: "返し馬"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/warm-up.webp"
  - alt: "メイクデビュー小倉のレース"
    caption: "レース"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/racing.webp"
  - alt: "メイクデビュー小倉のゴール"
    caption: "ゴール"
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/goal.webp"
```

パスを間違えるとビルドが失敗する。ファイルが無い状態で表示すると、プレースホルダになる。`public` を `src` に含めない。

雛形は `keiba-blog/src/articles/hitokuchi/template/`。

## 7. 公開前の確認

- [ ] マスターは `media-master/hitokuchi/` の `profile/` または `{YYYY-MM-DD}/` にある
- [ ] マスターを `public/` に置いていない
- [ ] ファイル名と `src` が一致している。`src` の拡張子は `.webp`
- [ ] `alt` がある。`caption` が必要なら入っている
- [ ] 紹介の先頭が、見せたい写真になっている
- [ ] マスター（JPEG / PNG）も生成した `.webp` もコミットしない
- [ ] 開発サーバーでスライドを通し、顔・ゼッケンが切れていない

画像を足したあとは、通常どおりビルドする。`dist/images/hitokuchi/` に WebP があり、マスターの JPEG / PNG が `dist/` に無いことを確認する。デプロイは [デプロイ（Xserver）](./deploy.md)。

## 8. 関連

- [アーキテクチャ設計書 §4.4 愛馬日記の写真](../03_design/architecture_design.md#44-愛馬日記の写真)
- [愛馬日記 UI 設計](../03_design/UI_design/profile/aiba-diary.md)
- [アーキテクチャ設計書 §4.2 Front Matter](../03_design/architecture_design.md#42-front-matter定義)
- 雛形: `keiba-blog/src/articles/hitokuchi/template/`
- 表示: `keiba-blog/src/pages/AibaDiary.tsx` の `HorsePhotos`
