# サムネイル作成

ブログタイトルを入力すると、一口馬主の OGP 台紙（ロゴ＋イラスト、1200×630）の左余白にタイトルを描いて PNG を書き出す。サーバは起動しない。

台紙の見本は `keiba-blog/public/images/og/hitokuchi/default.png`。文字の位置・サイズはその画像に合わせてある。改行すると行が分かれる。長いタイトルは最大3行に収まるよう字を小さくする。

## 起動

リポジトリの `tools/thumbnail_generator` で:

```powershell
python -m pip install -r requirements.txt
python app.py
```

コンソールを出したくないときは `pythonw app.py`。

ウィンドウでタイトルを入れ、プレビューを確認して「PNGを保存」。`Ctrl+S` でも保存できる。初期フォルダは `keiba-blog/public/images/og`。

画像だけ欲しいときはウィンドウを開かない:

```powershell
python app.py --title "新馬戦の見方" --output out.png
python app.py --title "一行目\n二行目" --output out.png
```

文字は Noto Sans JP Black を使う。無い場合は游ゴシック Bold、BIZ UDPゴシック Bold、メイリオ Bold の順で探す。

## exe

```powershell
.\build.ps1
```

`dist\KeibaThumbnail.exe` ができる。ダブルクリックで同じウィンドウが開く。`build/` と `dist/` はビルド生成物なのでコミットしない。
