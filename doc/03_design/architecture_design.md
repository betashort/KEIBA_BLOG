# アーキテクチャ設計書（競馬ブログ）

上位文書: [要件定義書（specification.md）](../02_specification/specification.md)  
関連文書: [画面設計書](./screen_design.md) / [機能コンポーネント設計書](./component_design.md)

1. [1. はじめに](#1-はじめに)
   1. [1.1 目的](#11-目的)
   2. [1.2 対象読者](#12-対象読者)
   3. [1.3 用語・略語](#13-用語略語)
2. [2. システム概要](#2-システム概要)
   1. [2.1 システムの位置づけ](#21-システムの位置づけ)
   2. [2.2 システム構成図](#22-システム構成図)
   3. [2.3 処理概要](#23-処理概要)
3. [3. 設計方針](#3-設計方針)
   1. [3.1 設計方針](#31-設計方針)
   2. [3.2 使用技術](#32-使用技術)
   3. [3.3 命名規則](#33-命名規則)
   4. [3.4 レンダリング方式](#34-レンダリング方式)
      1. [3.4.1 Vite + React 維持](#341-vite--react-維持)
      2. [3.4.2 ビルド時プリレンダー](#342-ビルド時プリレンダー)
      3. [3.4.3 sitemap 生成](#343-sitemap-生成)
4. [4. データ設計](#4-データ設計)
   1. [4.1 データ管理方針](#41-データ管理方針)
   2. [4.2 Front Matter定義](#42-front-matter定義)
   3. [4.3 フォルダ構成](#43-フォルダ構成)
   4. [4.4 愛馬日記の写真](#44-愛馬日記の写真)
5. [5. API設計](#5-api設計)
6. [6. 非機能設計](#6-非機能設計)
   1. [6.1 性能](#61-性能)
   2. [6.2 可用性](#62-可用性)
   3. [6.3 セキュリティ](#63-セキュリティ)
   4. [6.4 保守性・拡張性](#64-保守性拡張性)
   5. [6.5 SEO](#65-seo)
   6. [6.6 OGP・SNS連携](#66-ogpsns連携)
   7. [6.7 広告・クローラ対応](#67-広告クローラ対応)
7. [7. テスト観点（設計レベル）](#7-テスト観点設計レベル)
   1. [7.1 単体テスト観点](#71-単体テスト観点)
   2. [7.2 結合テスト観点](#72-結合テスト観点)
8. [8. デプロイ設計](#8-デプロイ設計)
   1. [8.1 デプロイ先](#81-デプロイ先)
   2. [8.2 ビルド・デプロイ手順](#82-ビルドデプロイ手順)
   3. [8.3 サーバー設定](#83-サーバー設定)
   4. [8.4 ビルド成果物](#84-ビルド成果物)
9. [9. 変更履歴](#9-変更履歴)

<div style="page-break-after: always;"></div>

## 1. はじめに

### 1.1 目的

本書は、競馬ブログシステムのアーキテクチャ（システム構成・データ・非機能・デプロイ）を明確にし、  
開発・テスト・保守を円滑に進めることを目的とする。

### 1.2 対象読者

- 開発者
- テスター
- プロジェクト管理者
- 保守担当者

### 1.3 用語・略語

| 用語         | 説明                                   |
| ------------ | -------------------------------------- |
| Markdown     | 記事作成に使用する軽量マークアップ言語 |
| OGP          | SNS共有時に表示されるメタ情報          |
| Twitter Card | X（旧Twitter）用OGP拡張                |
| Front Matter | Markdown先頭のYAML形式メタ情報         |
| LCP          | Largest Contentful Paint（最大コンテンツ描画時間） |
| CLS          | Cumulative Layout Shift（累積レイアウトシフト） |
| CSR          | Client-Side Rendering。ブラウザ上の JS で画面を描画する方式 |
| プリレンダー | ビルド時に各 URL の HTML を事前生成すること（SSG 相当） |
| ハイドレーション | 事前生成 HTML にクライアント JS を結び付け、以降は SPA として動かすこと |
| SITE_ORIGIN  | 公開サイトのオリジン（例: `https://example.com`）。OGP・sitemap の絶対 URL に使用 |

<div style="page-break-after: always;"></div>

## 2. システム概要

### 2.1 システムの位置づけ

- 個人運営の競馬ブログサイト
- Webブラウザから閲覧する情報提供サイト
- 静的ビルド（ビルド時プリレンダー）を前提とし、DB・CMS・ユーザー投稿機能は持たない
- 公開サーバーにアプリケーションランタイム（Node 等）は置かない

### 2.2 システム構成図

```plantuml
@startuml system_architecture
!theme plain
skinparam backgroundColor #FEFEFE
skinparam shadowing false
skinparam defaultFontName Meiryo
skinparam componentStyle rectangle
skinparam ArrowColor #555555
skinparam ActorBorderColor #333333
skinparam ActorBackgroundColor #F5F5F5
skinparam PackageBorderColor #666666
skinparam PackageBackgroundColor #FAFAFA
skinparam NodeBorderColor #666666
skinparam NodeBackgroundColor #FFFFFF
skinparam NoteBorderColor #999999
skinparam NoteBackgroundColor #FFFDE7

title 競馬ブログ — システム構成図

actor "管理者" as Admin
actor "一般閲覧者\n(スマートフォン / PC)" as Visitor

package "開発環境" as DevEnv {
  component "React + Vite + TypeScript\nTailwind CSS / react-router-dom" as App
  artifact "Markdown記事\n(Front Matter + 本文)" as Md
  artifact "愛馬日記マスター\n(media-master/)" as Masters
  component "写真変換\n(sharp)" as ImgOpt
  artifact "画像等静的アセット\n(public/images 等)" as Assets
  component "プリレンダー\n+ sitemap 生成スクリプト" as Prerender
}

cloud "外部サービス" as Ext {
  component "Google Ads\n(埋め込みスクリプト)" as Ads
  component "Google Analytics 4\n(gtag / page_view)" as Ga
}

node "ビルド成果物" as Build {
  artifact "URLごとの静的HTML\n(CSS / JS / 画像)" as DistHtml
  artifact "sitemap.xml\nrobots.txt" as DistMap
}

node "Xserver\n(公開Webサーバー)" as Xserver {
  component "静的ホスティング\n(プリレンダーHTML優先\n未知URLは 404.html)" as Host
}

Admin --> Md : Markdown作成・編集
Admin --> Masters : マスターを配置
Masters --> ImgOpt : npm run build / dev の前
ImgOpt --> Assets : WebP
Md --> App
Assets --> App
App --> Prerender : npm run build\n(Vite CSR ビルド)
Prerender --> DistHtml : 公開URLごとに HTML 生成
Prerender --> DistMap : sitemap.xml 生成
DistHtml --> Host : ローカルワンコマンドでアップロード
DistMap --> Host
Visitor --> Host : HTTPS で閲覧
Host ..> Ads : 広告スクリプト読込
Visitor ..> Ads : 広告表示
Visitor ..> Ga : ページビュー送信（クライアント）

note right of DistHtml
  DB・CMS・バックエンドAPIなし
  ランタイムは静的配信のみ
  クローラは JS 実行なしで本文・meta を取得可能
end note

@enduml
```

外部連携：

- Google Ads：埋め込みスクリプトによる広告表示
- Google Analytics 4：閲覧者ブラウザから gtag でページビューを送信（プリレンダー時は送らない）

### 2.3 処理概要

- Markdownで記事を作成
- レース予想 YAML は、ビルド前に `incoming/predict/` から `src/articles/predict/{YYYY}/{MM}/` へコピーする。移動はしない。inbox が空なら何もしない
- 愛馬日記の写真は、ビルド前にマスター（`media-master/`）から公開用 WebP（`public/images/hitokuchi/`）へ変換する。表示コンポーネントは変換しない
- ビルド時に Markdown を HTML へ変換し、記事データとしてバンドルする
- 続けて公開 URL ごとに HTML をプリレンダーし、`sitemap.xml` を生成する
- 閲覧者はプリレンダー済み HTML を受け取り、クライアント JS でハイドレーションする
- 静的ファイルとして Xserver へデプロイする

<div style="page-break-after: always;"></div>

## 3. 設計方針

### 3.1 設計方針

- スマートフォン閲覧を前提としたモバイルファースト設計
- 静的ビルドによる高速表示・24時間閲覧可能な構成
- フロントエンドは **Vite + React** を維持する（Next.js / Astro 等へは移行しない）
- 本番 HTML はビルド時プリレンダーとし、クローラ・OGP 取得が JS 実行に依存しない構成とする
- `sitemap.xml` は公開 URL からビルド時に自動生成する
- 記事はMarkdownファイルで管理し、追加・修正が容易な構成
- カテゴリ・タグは拡張可能なFront Matter設計
- SEO・OGPを記事単位で管理可能とする
- 障害時は再ビルド・再デプロイで復旧可能とする

### 3.2 使用技術

| 区分           | 技術            |
| -------------- | --------------- |
| フロントエンド | React           |
| ビルドツール   | Vite            |
| 言語           | TypeScript      |
| UI             | Tailwind CSS    |
| ルーティング   | react-router-dom（クライアント: BrowserRouter / プリレンダー: StaticRouter） |
| 記事管理       | Markdown        |
| Front Matter解析 | gray-matter   |
| Markdown変換   | marked          |
| メタ情報       | react-helmet-async |
| プリレンダー   | React `renderToString`（ビルド後 Node スクリプト） |
| sitemap 生成   | ビルド後 Node スクリプト（公開 URL 一覧から XML 出力） |
| 画像変換       | sharp（愛馬日記のマスター → WebP。§4.4） |
| デプロイ先     | Xserver         |

### 3.3 命名規則

| 対象             | 規則        | 例              |
| ---------------- | ----------- | --------------- |
| Reactコンポーネント | PascalCase | `BlogPost.tsx`  |
| ファイル名（コンポーネント以外） | camelCase | `markdown.ts`   |
| 記事フォルダ名   | kebab-case  | `howtobet-baken` |
| 愛馬日記フォルダ | kebab-case（英名） | `flashing-ruby` |
| URLスラッグ      | kebab-case  | `/blog/howtobet-baken` |

<div style="page-break-after: always;"></div>

### 3.4 レンダリング方式

#### 3.4.1 Vite + React 維持

本システムは **Vite + React + TypeScript + react-router-dom** を維持する。  
開発体験（HMR）と既存実装を保ちつつ、本番のみ静的 HTML を足す。

| 項目 | 方針 |
| ---- | ---- |
| 開発時（`npm run dev`） | CSR。`BrowserRouter` による SPA |
| 本番ビルド | Vite でクライアントバンドルを出力したあと、公開 URL ごとに HTML をプリレンダー |
| 本番閲覧 | 初回はプリレンダー HTML。続けてクライアント JS でハイドレーションし、以降は SPA 遷移 |
| ホスティング | Xserver の静的配信のみ。ランタイム Node は置かない |

採用しない方式:

| 方式 | 採用しない理由 |
| ---- | -------------- |
| Next.js / Remix 等のフレームワーク移行 | 制約条件が Vite + React。既存画面・Storybook・Docker 開発環境を破棄するコストが大きい |
| Astro 等への移行 | コンポーネントとルーティングを作り直す必要があり、本要件（静的配信 + SEO）はプリレンダーで満たせる |
| リクエスト時 SSR | Xserver に Node 常駐が必要。静的ホスティング前提と衝突する |
| CSR のみ（現行の単一 `index.html`） | クローラ・SNS クローラが JS 未実行だと title / OGP / 本文を取得できない |

アプリケーション構成は、ルーター実装だけを実行環境で切り替える。

- ルート定義（`Routes`）はクライアントとプリレンダーで共有する
- クライアント入口: `BrowserRouter` + `hydrateRoot`（開発時は `createRoot` でも可）
- プリレンダー入口: `StaticRouter` + `renderToString` + Helmet のサーバー側 head 抽出

#### 3.4.2 ビルド時プリレンダー

**目的**

- 各公開 URL の初回レスポンス HTML に、本文・見出し・title / meta / OGP を含める
- 検索エンジンと SNS クローラが JS 実行なしでコンテンツを取得できるようにする
- 初回表示（LCP）を、JS バンドル待ちに依存させない

**パイプライン**

```txt
ingest-predict      # incoming/predict → articles/predict/{YYYY}/{MM}（空なら何もしない）
  → images          # 愛馬日記マスター → WebP
  → tsc -b
  → vite build      # dist/ に CSR バンドルとシェル index.html
  → prerender       # 公開 URL ごとに HTML を dist 配下へ書き出し
  → sitemap 生成    # dist/sitemap.xml
```

`npm run build` はこの一連を単一コマンドとして実行する。プリレンダーまたは sitemap 生成に失敗した場合はビルド失敗とする。

**公開 URL の収集（プリレンダーと sitemap で同一ソース）**

| 種別 | 対象 | 生成元 |
| ---- | ---- | ------ |
| 固定ページ | `/`, `/blog`, `/study`, `/analysis`, `/race-predict`, `/profile`, `/profile/hitokuchi-portfolio`, `/profile/baken-portfolio` | ルート定義 |
| 記事詳細 | `/blog/{article_name}` 等（blog / study / analysis）。レース予想詳細は `/race-predict/{YYYYMMDD}/{venueSlug}-{number}R` | `src/articles/{blog,study,analysis}/**/index.md` と `src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}-before.yaml` / `-just.yaml` の各レース（`template.yaml` 除外） |
| レース予想の開催日 | `/race-predict/{YYYYMMDD}` | `src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}-before.yaml` / `-just.yaml`（`template.yaml` 除外） |
| 愛馬日記 | `/profile/hitokuchi-portfolio/{bamei}` | `src/articles/hitokuchi/{出生年度}/{clubId}/{bamei}/index.md` と `{YYYY-MM-DD}-{slug}.md`（`template` 除外）。日記は個別 URL にしない |
| 月次馬券成績 | `/profile/baken-portfolio/{YYYY-MM}` | `src/articles/baken/{YYYY-MM}/index.md`（`template` 除外） |

対象外:

| 対象 | プリレンダー | sitemap |
| ---- | ------------ | ------- |
| 存在しない URL / 404 | `dist/404.html` を出力する（NotFound 画面） | 含めない |
| Front Matter `noindex: true` の記事 | する（HTML に `noindex` を出力） | 含めない |
| 一覧の2ページ目以降 | しない（ページネーションはクライアント状態） | 含めない |
| クエリ付き URL | しない | 含めない |

**成果物の配置（ディレクトリインデックス方式）**

URL とファイルの対応は次とする。末尾スラッシュなしの公開 URL を正とする。

| 公開 URL | 出力ファイル |
| -------- | ------------ |
| `/` | `dist/index.html` |
| `/blog` | `dist/blog/index.html` |
| `/blog/{article_name}` | `dist/blog/{article_name}/index.html` |
| 他の固定・動的ページ | 同様に `dist{path}/index.html` |

ルートの `dist/index.html` は Vite が出力したシェルを、`/` 用のプリレンダー結果で上書きする。  
未知 URL はホームへフォールバックせず、`404.html` を返す（§8.3）。ホーム HTML を 404 代わりに使うと、ステータス 200 の重複コンテンツになるため禁止する。

**HTML に含めるもの**

- `#root` 内の画面 HTML（ヘッダー・本文・パンくず等、広告枠のプレースホルダ含む）
- `<head>` の title / meta description / robots（noindex 時）/ OGP / Twitter Card
- クライアント JS・CSS への参照（Vite ビルド済みアセット）

**HTML に含めないもの・実行しないもの**

- Google Ads のネットワーク取得（プレースホルダのみ。実広告はクライアントで読み込む）
- Google Analytics のスクリプト挿入とイベント送信（マウント後のみ。`GoogleAnalytics`）
- `window` に依存する絶対 URL 組み立て。`SITE_ORIGIN` 定数を使う

**ハイドレーション**

- プリレンダー HTML とクライアント初回描画は一致させる
- 日付表示は `Asia/Tokyo` で固定し、実行環境の TZ 差による不一致を防ぐ
- 不一致が出る処理（広告・計測・`window` 依存）はマウント後にのみ動かす

```plantuml
@startuml prerender_sequence
!theme plain
skinparam backgroundColor #FEFEFE
skinparam shadowing false
skinparam defaultFontName Meiryo

title ビルド時プリレンダーの流れ

start
:Vite でクライアントバンドルを dist/ に出力;
:公開 URL 一覧を収集\n(固定ページ + 記事 + 愛馬日記 + 月次馬券);
repeat
  :StaticRouter で対象 URL を renderToString;
  :Helmet から title / meta / OGP を取得;
  :dist{path}/index.html に書き出し;
repeat while (未処理 URL がある?)
:sitemap.xml を dist/ に書き出し;
stop

@enduml
```

#### 3.4.3 sitemap 生成

**目的**

- 検索エンジンへ公開 URL を漏れなく伝える
- 記事追加・削除をビルドに乗せて自動反映する（手動更新しない）

**出力**

- パス: `dist/sitemap.xml`（`public/` に手置きしない。ビルド成果物として生成する）
- 形式: Sitemap Protocol 0.9（`urlset` / `url` / `loc` / `lastmod`）
- `loc` は `SITE_ORIGIN` + パスの絶対 URL。末尾スラッシュなし
- `changefreq` / `priority` は任意。使う場合は下表を既定とする

| ページ種別 | lastmod | changefreq | priority |
| ---------- | ------- | ---------- | -------- |
| ホーム `/` | 全記事のうち最新の `date` | weekly | 1.0 |
| カテゴリ一覧 | 当該カテゴリ最新記事の `date` | weekly | 0.8 |
| 記事詳細 | 当該記事 Front Matter の `date` | monthly | 0.7 |
| プロフィール系固定ページ | 省略可 | monthly | 0.5 |
| 愛馬日記 | 当該馬の最新日記日。無ければ Front Matter の date | monthly | 0.6 |
| 月次馬券成績 | 当該記事 Front Matter の `date` | monthly | 0.6 |

**robots.txt**

- `public/robots.txt` を配信する
- `Sitemap` ディレクティブは相対パスではなく絶対 URL とする  
  例: `Sitemap: https://example.com/sitemap.xml`  
  （`SITE_ORIGIN` と一致させる。ビルドで埋め込むか、公開ドメイン確定後に固定値を置く）

**運用**

- Google Search Console へ `sitemap.xml` を登録する（初回のみ。以降はビルド反映をクロールに任せる）
- 記事を追加しただけでは公開されない。`npm run build` とデプロイが必要（既存の静的サイト運用と同じ）

<div style="page-break-after: always;"></div>

## 4. データ設計

※本システムはDBを使用しない

### 4.1 データ管理方針

- 記事データは Markdown ファイルで管理
- 一口馬主の出資馬データは Markdown（`src/articles/hitokuchi/{出生年度}/{clubId}/{bamei}/index.md`）で管理する。`{出生年度}` は `birthDate` の年、`{clubId}` は所属クラブ ID。愛馬日記の各投稿は同フォルダの `{YYYY-MM-DD}-{slug}.md`。所属クラブ定義のみ `src/data/hitokuchiHorses.ts` に置く。表示は愛馬日記1ページに埋め込む
- 馬券成績は月次 Markdown（`src/articles/baken/{YYYY-MM}/index.md`）で管理する。ポートフォリオ画面はこれを集計する
- レース予想は YAML で日ごとに管理する。予想プロジェクトは、事前なら `incoming/predict/{YYYY-MM-DD}-before.yaml`、直前なら `incoming/predict/{YYYY-MM-DD}-just.yaml` に置く。ビルド前の取り込みが正本 `src/articles/predict/{YYYY}/{MM}/` へ同じファイル名でコピーする（移動しない。事前と直前は別ファイル。同じ時点は上書き。成功分だけ inbox から削除）。公開 URL は `/race-predict/{YYYYMMDD}`。各レースの詳細は同じ YAML から作る。同じ開催日に両方あるときは画面で事前 / 直前を切り替え、初期表示は直前。`article` は本文の上書き。型と読込は `src/data/predictYaml.ts` / `src/data/predictMeetings.ts`。フォーマットは [競馬予想フォーマット定義書](../reference/keiba-predict-format/README.md)。手順は [レース予想 YAML の取り込み](../manual/predict-yaml.md)
- 記事画像は `public/images/` に置く。愛馬日記の写真はマスターを `media-master/hitokuchi/` に置き、ビルドが公開用 WebP を `public/images/hitokuchi/` に書く（§4.4）
- ビルド時にファイルを読み込み、ランタイムでは静的データとして扱う
- 公開ドメインは `SITE_ORIGIN`（`src/utils/site.ts`）に定数として持ち、OGP・sitemap・robots.txt の絶対 URL に使う。`window.location.origin` には依存しない
- GA4 の測定IDは `VITE_GA_MEASUREMENT_ID`。ビルド時に埋め込む。未設定なら計測しない

### 4.2 Front Matter定義

```yaml
---
title: "記事タイトル"           # 必須。ページh1・og:titleに使用
date: "2025-07-16"              # 必須。一覧のソート・表示に使用
description: "記事の要約"       # 推奨。meta description・og:descriptionに使用
category: "blog"                # 必須。blog | study | analysis | predict
tags: ["競馬", "予想"]          # 任意。配列
thumbnail: "/images/.../thumb.png"  # 任意。一覧サムネイル
ogImage: "/images/.../og.png"       # 任意。未設定時はデフォルトOGP画像
noindex: false                  # 任意。true で meta robots=noindex、sitemap から除外
---
```

愛馬日記の馬データ（`src/articles/hitokuchi/{出生年度}/{clubId}/{bamei}/index.md`）は上記に加え、馬属性を Front Matter に持つ。`category` は付けない（ブログ等の4カテゴリ一覧には出さない）。`{出生年度}` は `birthDate` の年（例: `2024`）、`{clubId}` は `CLUBS` の id（例: `dmm`）。フォルダ名 `{bamei}` は英名の kebab-case（例: `flashing-ruby`）で、URL パラメータになる。紹介は Front Matter の項目を表で表示する。観戦記は同フォルダの個別ファイル。

```yaml
---
title: "馬名"                    # 必須。表示名（h1）
englishName: "Uma Name"         # 任意。英名（愛馬日記の見出し下に表示）
date: "2025-06-08"              # 推奨。sitemap lastmod のフォールバック
description: "要約"             # 推奨。meta description
sex: "牡"                       # 必須。牡 | 牝 | セ
clubId: "shadai"                # 必須。CLUBS の id
stable: "美浦・サンプル厩舎"     # 必須
prizeMan: 8500                  # 必須。獲得賞金（万円）
className: "オープン"            # 必須。オープン〜引退
record: "12戦3勝"               # 必須
birthDate: "2024-01-29"         # 任意。誕生日
breeder: "白老ファーム"         # 任意。生産牧場
rearingFarm: "社台ファーム"     # 任意。育成牧場
coatColor: "黒鹿毛"             # 任意。毛色
recruitPriceMan: 2800           # 任意。募集価格（万円）
sharePriceMan: 1.4              # 任意。一口価格（万円）
pedigree:                       # 任意。5代血統表（sire/dam を入れ子）
  sire:
    name: "父"
    color: "栗毛"               # 任意。毛色
    sire:
      name: "父父"
    dam:
      name: "父母"
  dam:
    name: "母"
photos:                         # 任意。紹介タブ先頭の写真
  - alt: "パドックの様子"       # 必須（各写真）
    caption: "重賞前のパドック" # 任意
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/profile/body.webp"  # 任意。ビルドが書いた公開用 WebP
---
```

日記エントリ（`src/articles/hitokuchi/{出生年度}/{clubId}/{bamei}/{YYYY-MM-DD}-{slug}.md`）は個別 URL にせず、愛馬日記ページへ日付降順で埋め込む。`race` があるエントリはレース成績表の行になる。

```yaml
---
title: "メイクデビュー小倉"      # 必須。日記見出し
date: "2026-07-11"              # 推奨。未指定時はファイル名の日付
race:                           # 任意。あるとレース成績表に載る
  venue: "小倉"                 # 必須（race 時）
  name: "2歳新馬"               # 必須（race 時）
  finish: 5                     # 必須（race 時）。着順
  number: 5                     # 任意。レース番号
  className: "新馬"             # 任意
  course: "芝1800m"             # 任意
  going: "良"                   # 任意
  fieldSize: 12                 # 任意。頭数
  popularity: 5                 # 任意
  jockey: "高杉吏麒"            # 任意
  time: "1:50.2"                # 任意
photos:                         # 任意。日記タブの各観戦記に表示
  - alt: "パドック"             # 必須（各写真）
    caption: "小倉新馬戦"       # 任意
    src: "/images/hitokuchi/2024/dmm/flashing-ruby/2026-07-11/paddock.webp"  # 任意。日記は日付フォルダの公開用 WebP
---
```

`photos` の画素・形式・命名は [愛馬日記の写真書き出し](../manual/hitokuchi-photos.md) に従う。

`hitokuchi/template/` は読み込み対象外。

馬券成績（`src/articles/baken/{YYYY-MM}/index.md`）も4カテゴリ一覧には出さない。フォルダ名 `{YYYY-MM}` が URL パラメータになる。ポートフォリオは全月次記事を集計する。

```yaml
---
title: "2025年8月の馬券成績"    # 必須。ページ h1
date: "2025-08-31"              # 必須。sitemap lastmod
description: "当月の要約"       # 推奨。meta description
purchaseYen: 156000             # 必須。購入額
payoutYen: 210000               # 必須。払戻額
ticketCount: 22                 # 必須。購入件数
hitCount: 7                     # 必須。的中件数
ticketTypes:                    # 任意。券種別（ポートフォリオで合算）
  - type: "単勝"
    count: 6
    hitCount: 2
    purchaseYen: 24000
    payoutYen: 30200
history:                        # 任意。購入履歴
  - date: "2025-08-10"
    race: "新潟11R 関屋記念"
    ticketType: "馬連"
    result: "的中"
    profitYen: 18400
noindex: false                  # 任意
---
```

本文は当月の振り返り（Markdown）。`baken/template/` は読み込み対象外。

レース予想の正本は YAML（`src/articles/predict/{YYYY}/{MM}/{YYYY-MM-DD}-before.yaml` と `{YYYY-MM-DD}-just.yaml`）である。開催日ページ（`/race-predict/{YYYYMMDD}`）と、各レースの詳細（`/race-predict/{YYYYMMDD}/{venueSlug}-{number}R`）を同じファイルから作る。同じ開催日に両方あるときは時点タブで切り替え、選択は `?stage=before` / `?stage=just`。初期表示は直前。`article` は本文・注目馬コメントの任意上書き。Markdown は置かない。`template.yaml` は `predict/` 直下に置き、読み込み対象外。年・月フォルダは `date` と一致させる（月は 2 桁）。予想プロジェクトは `incoming/predict/` にフラットに置き、取り込みが年・月フォルダへ同じファイル名でコピーする。フィールド定義は [競馬予想フォーマット定義書](../reference/keiba-predict-format/README.md)。

#### レース予想の URL

| 画面 | URL | 例 |
| ---- | --- | -- |
| 一覧 | `/race-predict` | `/race-predict` |
| 開催日 | `/race-predict/{YYYYMMDD}`。選択中の競馬場は `?venue={venueSlug}`。事前・直前の両方があるときは `?stage={before\|just}` | `/race-predict/20261025?venue=kyoto` |
| 詳細 | `/race-predict/{YYYYMMDD}/{venueSlug}-{number}R`。事前・直前の両方があるときは `?stage={before\|just}` | `/race-predict/20261025/kyoto-11R` |

ファイル名の日付は `{YYYY-MM-DD}`。公開 URL の日付セグメントはハイフンを除いた `YYYYMMDD`。

`venueSlug` は次の英名（小文字）で固定する。YAML には書かない。詳細の URL セグメントは `{venueSlug}-{number}R`（例: `kyoto-11R`）。

| 競馬場 | venueSlug |
| ------ | --------- |
| 札幌 | `sapporo` |
| 函館 | `hakodate` |
| 福島 | `fukushima` |
| 新潟 | `niigata` |
| 東京 | `tokyo` |
| 中山 | `nakayama` |
| 中京 | `chukyo` |
| 京都 | `kyoto` |
| 阪神 | `hanshin` |
| 小倉 | `kokura` |

```yaml
version: 2
date: "2025-07-19"              # 必須。パス {YYYY}/{MM}/{YYYY-MM-DD}-before.yaml または -just.yaml の日付と一致
meetings:
  - venue: "福島"               # 必須。競馬場タブ。上表の日本語名のみ
    races:
      - number: 1               # 必須。レース番号
        status: "事前"          # 必須。事前 | 直前
        confidence: 0.72        # 全レースで出す。予想確信度 0〜1
        className: "未勝利"     # 必須
        name: "3歳未勝利"       # 必須
        course: "芝1200m"       # 必須
        runners: 16             # 必須。頭数
        horses: []              # 必須。出走全頭
        marks:                  # 必須。◎ 〇 ▲ △ ★（候補不足は省略可）
          "◎": "1 サンプルホース"
        bets: ["単勝 1"]        # 必須。無ければ []
        article:                # 任意。本文・注目馬コメントの上書き
          title: "中京記念 予想"
          body: |
            展開コメント。
```

### 4.3 フォルダ構成

リポジトリルートの `incoming/predict/` は予想プロジェクトの受け渡し。YAML は Git 対象外。ビルド前の取り込みが正本へコピーする。

```txt
keiba-blog/
├─ media-master/           # 愛馬日記のマスター（JPEG / PNG は Git 対象外。馬フォルダは .gitkeep）
│  └─ hitokuchi/
│     └─ {出生年度}/{clubId}/{bamei}/
│        ├─ profile/       # 紹介
│        └─ {YYYY-MM-DD}/  # 日記
├─ public/
│  ├─ images/              # 記事画像・OGPデフォルト画像
│  │  └─ hitokuchi/        # ビルドが書いた愛馬日記の公開用 WebP
│  ├─ robots.txt
│  └─ ...
├─ scripts/
│  ├─ ingest-predict.ts      # incoming/predict → {YYYY}/{MM}（コピー。空なら何もしない）
│  ├─ optimize-hitokuchi.ts  # 愛馬日記マスター → WebP（§4.4）
│  ├─ prerender.ts           # 公開URLのHTML生成
│  └─ sitemap.ts             # sitemap.xml 生成（prerender と同一の URL 一覧を利用）
├─ src/
│  ├─ articles/
│  │  ├─ blog/
│  │  │  └─ {article_name}/
│  │  │     ├─ index.md
│  │  │     └─ hero.png    # 記事専用画像（任意）
│  │  ├─ study/
│  │  │  └─ {article_name}/
│  │  │     ├─ index.md
│  │  │     └─ hero.png
│  │  ├─ analysis/
│  │  │  └─ {article_name}/
│  │  │     ├─ index.md
│  │  │     └─ hero.png
│  │  ├─ predict/
│  │  │  ├─ {YYYY}/{MM}/{YYYY-MM-DD}-before.yaml  # 事前。詳細も同じファイル
│  │  │  ├─ {YYYY}/{MM}/{YYYY-MM-DD}-just.yaml    # 直前。詳細も同じファイル
│  │  │  └─ template.yaml                  # 雛形（読込対象外）
│  │  ├─ hitokuchi/
│  │  │  └─ {出生年度}/{clubId}/{bamei}/
│  │  │     ├─ index.md                      # 出資馬データ + 紹介（表）
│  │  │     └─ {YYYY-MM-DD}-{slug}.md        # 日記（愛馬日記ページへ埋め込み）
│  │  └─ baken/
│  │     └─ {YYYY-MM}/
│  │        └─ index.md    # 月次馬券成績（Front Matter）+ 振り返り本文
│  ├─ component/
│  ├─ pages/
│  ├─ utils/
│  │  ├─ markdown.ts       # 読込・変換・ソート
│  │  ├─ site.ts           # SITE_NAME / SITE_ORIGIN 等
│  │  └─ routes.ts         # 公開URL一覧（プリレンダーと sitemap の共通ソース）
│  ├─ App.tsx              # Routes 定義（BrowserRouter / StaticRouter の内側）
│  ├─ entry-client.tsx     # クライアント入口（hydrateRoot）
│  └─ entry-server.tsx     # プリレンダー入口（renderToString）
├─ dist/                   # ビルド成果物（デプロイ対象）
│  ├─ index.html
│  ├─ 404.html
│  ├─ sitemap.xml
│  ├─ robots.txt
│  ├─ blog/index.html
│  ├─ blog/{article_name}/index.html
│  └─ ...
└─ vite.config.ts
```

### 4.4 愛馬日記の写真

表示コンポーネント（`HorsePhotos`）は画像を変換しない。マスターを置き、ビルドが公開用 WebP を書く。手順は [愛馬日記の写真書き出し](../manual/hitokuchi-photos.md)。

| 項目 | 内容 |
| ---- | ---- |
| マスター | `keiba-blog/media-master/hitokuchi/{出生年度}/{clubId}/{bamei}/`。JPEG または PNG |
| 公開用 | 同じ相対パスの `keiba-blog/public/images/hitokuchi/**/*.webp` |
| `photos.src` | 公開用のサイトルートパス（例: `/images/hitokuchi/2024/dmm/flashing-ruby/profile/body.webp`） |
| 実装 | `scripts/optimize-hitokuchi.ts`（sharp）。`npm run images`。`predev` と `prebuild` から呼ぶ |

Vite は `public/` をそのまま `dist/` にコピーする。マスターを `public/` に置くと原寸ファイルが本番に上がるため、マスターの置き場所は `media-master/` に限る。

変換規則:

- EXIF の向きを適用し、位置情報を含むメタデータは書き出さない
- 縦横比を保ったまま 2400×1600 の箱に収める。元がそれより小さいときは拡大しない
- 3:2 への切り抜きはしない。端を切るのは表示側の `object-cover`
- WebP quality 85、effort 4
- 1 枚が 1MB を超えたら失敗する
- マスターが公開用 WebP より新しいときだけ再変換する
- 公開用 WebP を消すのは、対応するマスターのディレクトリが存在し、同じ名前のマスターが無いときに限る。`media-master/hitokuchi/` が無い、または空のときは、既存の WebP を消さない（マスターは Git に含まれないため）
- 変換のあと、愛馬日記の `photos.src` が指すファイルが無ければビルドを失敗させる

Git:

- `keiba-blog/.gitignore` の `*.jpg` と `*.png` により、マスターはコミットしない
- 馬フォルダは `public/images/hitokuchi/` と同じ相対パスの `.gitkeep` で Git に残す。`profile/` と `{YYYY-MM-DD}/` はマスターを置いたときに作る
- 生成した `.webp` も `*.webp` で除外する。デプロイ対象はビルドが書いた `dist/images/hitokuchi/**/*.webp`

<div style="page-break-after: always;"></div>

## 5. API設計

本システムではバックエンドAPIは使用しない。  
記事取得・変換はすべてビルド時の静的処理で完結する。  
プリレンダーは Node 上で React ツリーを描画するビルド手順であり、公開サーバーの API ではない。

<div style="page-break-after: always;"></div>

## 6. 非機能設計

### 6.1 性能

| 項目     | 設計内容                                       |
| -------- | ---------------------------------------------- |
| LCP      | 2.5秒以内を目標。プリレンダー HTML で初回本文を返し、画像は適切なサイズ・形式を使用。愛馬日記は WebP（2400×1600 以内、quality 85。§4.4） |
| 初回表示 | プリレンダー + Vite のコード分割・静的配信で高速化 |
| 一覧表示 | モバイル環境での高速表示を優先。プリレンダー対象は1ページ目 |

### 6.2 可用性

- 静的サイトとして Xserver 上で 24 時間閲覧可能とする
- 障害時はソースから再ビルド・再デプロイで復旧
- ランタイムのサーバー処理に依存しない構成

### 6.3 セキュリティ

- コメント等のユーザー入力機能は提供しない
- `dangerouslySetInnerHTML` の入力元は管理者作成 Markdown のみ
- 外部スクリプトは Google Ads / Google Analytics 等、信頼されたもののみ利用
- CMS・認証機能は対象外
- 愛馬日記の公開画像は EXIF の位置情報を除去する（§4.4）

### 6.4 保守性・拡張性

- 記事追加：blog / study / analysis は Markdown、レース予想は事前 `incoming/predict/{YYYY-MM-DD}-before.yaml` または直前 `incoming/predict/{YYYY-MM-DD}-just.yaml` を置き、取り込み後の正本をコミットして再ビルドでプリレンダーと sitemap に反映
- カテゴリ・タグ：Front Matter の追加・変更で拡張
- SEO・OGP：記事単位の Front Matter で管理。絶対 URL は `SITE_ORIGIN` を単一ソースとする
- `noindex` / `nofollow`：Front Matter フラグで制御。`noindex` 記事は HTML に出力し sitemap から除外

### 6.5 SEO

| 要件                     | 設計対応                                           |
| ------------------------ | -------------------------------------------------- |
| title / meta description | MetaTags コンポーネントでページ・記事単位に設定。プリレンダー HTML の `<head>` に書き出す |
| 見出し構造               | Markdown 内で h2〜h3 を論理階層に。h1 はタイトルのみ1つ |
| パンくずリスト           | Breadcrumb コンポーネントを記事ページに設置        |
| URL形式                  | `/blog/{article_name}` 等、レース予想は `/race-predict` と `/race-predict/{YYYYMMDD}` と `/race-predict/{YYYYMMDD}/{venueSlug}-{number}R`、`/profile/hitokuchi-portfolio/{bamei}`、`/profile/baken-portfolio/{YYYY-MM}` |
| モバイルファースト       | Tailwind CSS のレスポンシブ設計                    |
| noindex制御              | Front Matter `noindex`。meta robots を出力し sitemap から除外 |
| sitemap.xml              | ビルド時に公開 URL から自動生成し `dist/sitemap.xml` へ出力（§3.4.3） |
| robots.txt               | `public/robots.txt`。Sitemap は絶対 URL            |
| クローラ向け HTML        | ビルド時プリレンダー。JS 未実行でも本文とメタ情報を取得可能 |

### 6.6 OGP・SNS連携

| タグ / 要件              | 設計対応                              |
| ------------------------ | ------------------------------------- |
| og:title                 | 記事 title / サイト名                 |
| og:description           | 記事 description / サイト説明         |
| og:type                  | article（記事）/ website（その他）    |
| og:url                   | `SITE_ORIGIN` + ページパス（絶対URL） |
| og:image                 | ogImage またはデフォルト画像の絶対URL（`SITE_ORIGIN` 付き） |
| og:site_name             | サイト固定名                          |
| Twitter Card             | summary_large_image                   |

### 6.7 広告・クローラ対応

- Google Ads：AdUnit コンポーネントで所定位置に埋め込み。プリレンダー時はプレースホルダのみ
- Google Analytics 4：`GoogleAnalytics` がハイドレーション後に gtag を読み、`react-router-dom` の location 変化で `page_view` を送る。測定IDは `VITE_GA_MEASUREMENT_ID`。未設定時は無効。`index.html` への公式スニペット直書きはしない（SPA 遷移が取れず、プリレンダー HTML へ複製されるため）
- CLS抑制：広告枠に min-height を指定し読み込み前のレイアウトを固定
- robots.txt：`public/robots.txt`（Sitemap は絶対 URL）
- sitemap.xml：ビルド時に全公開 URL を列挙（`noindex`・404・ページネーション2ページ目以降は除外）

<div style="page-break-after: always;"></div>

## 7. テスト観点（設計レベル）

### 7.1 単体テスト観点

- Markdown → HTML 変換結果（見出し・リンク・コードブロック）
- Front Matter 解析（必須項目欠落時のフォールバック）
- 日付ソート（新着順）の正しさ
- URLスラッグと記事フォルダ名の対応
- 公開 URL 一覧（固定ページ + 記事 + 愛馬日記 + 月次馬券）の収集漏れがないこと
- sitemap.xml が公開 URL を含み、`noindex` / template を含まないこと
- 愛馬日記の写真変換（2400×1600 以内、WebP quality 85、拡大しない、1MB 超で失敗、マスターの無い環境では既存 WebP を消さない）
- レース予想 YAML の取り込み（inbox 空なら何もしない、ファイル名と `date` / `version` が一致、成功分だけコピーして inbox から削除、失敗分は残す）
- `loc` が `SITE_ORIGIN` 付きの絶対 URL であること

### 7.2 結合テスト観点

- 記事一覧 → 記事詳細への遷移（/blog, /study, /analysis）。レース予想は一覧 → 開催日 → 詳細（/race-predict）
- SEO：title / meta description が記事ごとにユニークであること
- OGP・Twitter Card タグが記事・一覧・ホームで正しく出力されること
- プリレンダー済み HTML を JS 無効相当で開いても、h1・本文・title / OGP が含まれること
- パンくずリストの階層が正しいこと
- h1 が各ページに1つのみであること
- 広告表示領域のレイアウトシフトが許容範囲内であること
- robots.txt / sitemap.xml が配信されること
- 未プリレンダーパスが HTTP 404 と `404.html`（NotFound）になること

**受入条件（仕様書より）**

- 記事一覧・記事ページが正しく表示されること
- SEO・OGP設定が反映されていること

<div style="page-break-after: always;"></div>

## 8. デプロイ設計

### 8.1 デプロイ先

- Xserver（静的ファイルホスティング）

### 8.2 ビルド・デプロイ手順

1. `npm run build` で次を一括実行する
   1. レース予想 YAML の取り込み（`prebuild` が `npm run ingest-predict`。inbox が空なら何もしない）
   2. 愛馬日記写真の変換（`npm run images`。§4.4）
   3. TypeScript 型チェック（`tsc -b`）
   4. `vite build`（クライアントバンドル。`public/` の WebP を `dist/` へコピー）
   5. 公開 URL のプリレンダー（`dist{path}/index.html`）
   6. `dist/sitemap.xml` 生成
2. `dist/` 配下を Xserver の公開ディレクトリへアップロード（運用手順は [デプロイマニュアル](../manual/deploy.md)）
3. 次が含まれることを確認する
   - 各公開 URL に対応する HTML
   - `robots.txt` / `sitemap.xml` / 画像
4. ブラウザで主要ページの表示・OGP を確認する
5. 必要に応じて Google Search Console の sitemap を再送信する

開発時は `npm run dev` の CSR のみでよい。プリレンダーは本番ビルド専用とする。`npm run dev` / `npm run storybook` の前にも YAML 取り込みと写真変換を走らせる（`predev` / `prestorybook`）。開発サーバーは `public/` をそのまま配信する。

### 8.3 サーバー設定

Xserver / Apache。プリレンダー済みファイルを優先し、存在しないパスは 404 を返す。未知 URL を `index.html`（ホーム）へ書き換えない。

```txt
DirectoryIndex index.html
ErrorDocument 404 /404.html

RewriteEngine On

# 実在するファイル・ディレクトリはそのまま
RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]

# /blog/foo → /blog/foo/index.html（プリレンダー成果物）
RewriteCond %{DOCUMENT_ROOT}/$1/index.html -f
RewriteRule ^(.*)$ /$1/index.html [L]
```

- 公開 URL は末尾スラッシュなしを正とする。上記ルールでディレクトリ内 `index.html` へ内部転送する
- どのプリレンダー HTML にも当てはまらないパスは `ErrorDocument 404` により `404.html` を返す
- アプリ内のクライアント遷移で NotFound を出す動きはそのまま（サーバーリクエストは発生しない）
- HTTPS・www 有無の正規化は Xserver 側設定に合わせ、`SITE_ORIGIN` と一致させる

### 8.4 ビルド成果物

| 成果物 | 説明 |
| ------ | ---- |
| `dist/index.html` | ホームのプリレンダー HTML |
| `dist/404.html` | NotFound 画面。Apache `ErrorDocument 404` から参照 |
| `dist{path}/index.html` | 各公開 URL のプリレンダー HTML |
| `dist/assets/*` | Vite が出力する JS / CSS |
| `dist/sitemap.xml` | ビルド時生成。手置きしない |
| `dist/robots.txt` | `public/robots.txt` のコピー |
| `dist/images/*` | 静的画像。愛馬日記は `dist/images/hitokuchi/**/*.webp`。マスターは含めない |

`dist/` 以外（`src/`, `scripts/` 等）はデプロイしない。

<div style="page-break-after: always;"></div>

## 9. 変更履歴

| 日付       | 版  | 内容                                       | 担当   |
| ---------- | --- | ------------------------------------------ | ------ |
| 2026-02-02 | 1.0 | 初版作成（設計書として）                   | βshort |
| 2026-05-23 | 1.1 | 仕様書（specification.md）に基づき全体を更新 | βshort |
| 2026-05-23 | 1.2 | 関連ドキュメント・各種ID・優先度・トレーサビリティを削除 | βshort |
| 2026-05-23 | 1.3 | レース分析・レース予想の画面・ルーティング・データ設計を追加 | βshort |
| 2026-08-10 | 2.0 | design.md からアーキテクチャ設計書として分割 | βshort |
| 2026-08-10 | 2.1 | システム構成図を PlantUML 化 | βshort |
| 2026-08-16 | 2.2 | Vite + React 維持、ビルド時プリレンダー、sitemap 自動生成の設計を追加 | βshort |
| 2026-08-17 | 2.3 | 一口馬主の馬データ・愛馬日記を `src/articles/hitokuchi/{bamei}/index.md` で管理 | βshort |
| 2026-08-17 | 2.4 | 馬券成績を `src/articles/baken/{YYYY-MM}/index.md` で月次管理 | βshort |
| 2026-08-17 | 2.5 | レース予想の開催データを `src/articles/predict/{YYYY-MM-DD}/index.md` で日次管理。注目レース記事は同日付フォルダ直下 | βshort |
| 2026-08-17 | 2.6 | 愛馬日記を `{YYYY-MM-DD}-{slug}.md` で個別管理し、レース成績表を同ページに埋め込み | βshort |
| 2026-08-17 | 2.7 | 愛馬日記に5代血統表（`pedigree` Front Matter）を追加 | βshort |
| 2026-08-17 | 2.8 | 愛馬日記の `photos` を紹介タブ先頭に表示。`src` は `public/images/` | βshort |
| 2026-08-17 | 2.9 | 日記エントリ Front Matter に `photos` を追加 | βshort |
| 2026-08-18 | 2.10 | Google Analytics 4 をクライアント計測として追加 | βshort |
| 2026-08-22 | 2.11 | 愛馬日記 `photos` の書き出し手順をマニュアルへリンク | βshort |
| 2026-08-22 | 2.12 | 愛馬日記 Front Matter に英名 `englishName` を追加 | βshort |
| 2026-08-22 | 2.13 | 愛馬日記のフォルダ名 `{bamei}` を英名 kebab-case に変更 | βshort |
| 2026-10-24 | 2.14 | レース予想の公開 URL を `/race-predict` 配下の一覧・開催日・詳細に変更。詳細フォルダを `{venueSlug}-{number}R` に変更 | βshort |
| 2026-10-29 | 2.15 | レース予想詳細の Front Matter に印・買い目、注目馬、出馬表を追加 | βshort |
| 2026-11-23 | 2.16 | 出資馬・愛馬日記の配置を `src/articles/hitokuchi/{出生年度}/{clubId}/{bamei}/` に変更 | βshort |
| 2026-11-23 | 2.17 | 愛馬日記の写真は `media-master/hitokuchi/` のマスターを、ビルド時に WebP（2400×1600 以内、quality 85）へ変換する | βshort |
| 2026-11-23 | 2.18 | `media-master/hitokuchi/` の馬フォルダを、公開側と同じ相対パスの `.gitkeep` で維持する | βshort |
| 2026-12-06 | 2.20 | レース予想の開催日データに予想ステータス（事前 / 直前）を追加 | βshort |
| 2026-12-06 | 2.21 | レース予想詳細の出馬表 Front Matter からタイム指数・対戦指数を削除 | βshort |
| 2026-12-06 | 2.22 | レース予想詳細は開催日データの予想ステータス（事前 / 直前）をタイトルの上に表示する | βshort |
| 2026-12-06 | 2.23 | レース予想詳細の出馬表は出走全馬を列挙し、印と列ソートを表示する | βshort |
| 2026-12-06 | 2.24 | レース予想の正本を `src/articles/predict/{YYYY-MM-DD}.yaml` に変更。ビルドが直接読む | βshort |
| 2026-12-06 | 2.25 | レース予想 YAML の置き場を `{YYYY}/{MM}/{YYYY-MM-DD}.yaml` に変更 | βshort |
| 2026-12-06 | 2.26 | 予想プロジェクトは `incoming/predict/` に置き、ビルド前に正本へコピーする | βshort |
| 2026-12-06 | 2.27 | レース予想詳細は全レースで生成。`article` は本文の任意上書き | βshort |
| 2026-12-07 | 2.29 | 開催日の競馬場タブを `?venue={venueSlug}` に載せ、詳細からのブラウザ戻るで選択を復元する | βshort |
| 2026-12-27 | 2.31 | 正本にも `-before` / `-just` を残し、両方ある日は時点タブで切り替える | βshort |
| 2026-12-27 | 2.30 | 予想 YAML の inbox ファイル名を、事前は `-before`、直前は `-just` にする | βshort |
| 2026-12-06 | 2.28 | レース予想 YAML に確信度 `confidence`（0〜1）を追加 | βshort |
| 2026-11-23 | 2.19 | 公開用 WebP を Git 管理外にする | βshort |
