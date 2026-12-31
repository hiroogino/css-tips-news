# CSS・HTML Tips

Xの公開投稿と公開技術記事から毎日集めた「CSS・HTML Tips」を、日付ごとの JSON に保存し、
H-9 デザインの静的サイトとして閲覧できるようにしたものです。
`node scripts/build.mjs` でトップ・号別ページ・サイトマップを生成し、GitHub Pages で配信します。
現在はベータ版です。

## フォルダ構成

```
css-tips-news/
├── index.html            トップページ（scripts/build.mjs が自動生成）
├── articles.html         記事一覧・カテゴリ絞り込み（scripts/build.mjs が自動生成）
├── about.html            このサイトについて（scripts/build.mjs が自動生成）
├── bookmarks.html        お気に入り（scripts/build.mjs が自動生成）
├── YYYY-MM-DD/index.html 号別ページ（scripts/build.mjs が自動生成）
├── tips/YYYY-MM-DD-NN/index.html 記事の個別ページ（開始日以降の日本語号。scripts/build.mjs が自動生成）
├── ds/                   Ogino Design System（H-9）の CSS
├── site.css              ページ固有レイアウト
├── site.js               メニュー開閉、コードコピー、お気に入り
├── assets/               ファビコンと共通 OGP 画像
├── sitemap.xml           サイトマップ（scripts/build.mjs が自動生成）
├── robots.txt            クローラ向け（scripts/build.mjs が自動生成）
├── data/
│   ├── index.json        号一覧（scripts/build.mjs が自動生成。手で編集しない）
│   ├── articles.json     公開中の記事一覧（scripts/build.mjs が自動生成。手で編集しない）
│   ├── schema.json       1号分データの JSON Schema
│   ├── 2026-12-08.json   第1号
│   └── 2026-12-09.json   第2号
├── posts/
│   ├── index.html        Markdown 一覧（互換用）
│   ├── 2026-12-08.md     JSON と同じ内容の Markdown（scripts/build.mjs が自動生成）
│   └── 2026-12-09.md
├── templates/
│   └── about-main.html   「このサイトについて」本文
├── config/
│   ├── analytics.json    Cloudflare Web Analytics のトークン（空ならスニペットを出さない）
│   ├── categories.json   横断カテゴリの定義（id と表示名。手で増減しない）
│   ├── exclude.json      掲載しないアカウント・URL・ポストID
│   └── tip-pages.json    個別ページを作る開始日（from。この日以降の日本語号）
├── scripts/
│   ├── build.mjs         JSON の検証 ＋ 一覧・Markdown・静的HTML・sitemap/robots の生成
│   ├── generate-ogp.mjs  共通 OGP 画像（1200x630）の書き出し
│   ├── check.mjs         公開前の機械チェック（形式・リンク・重複・除外リスト）
│   ├── check-links.mjs   公開後のリンク切れ・削除疑いの洗い出し
│   └── lib/              検証・HTML生成・リンク確認の共通処理
├── .nojekyll             GitHub Pages で Jekyll 処理をしないためのファイル
└── README.md
```

## URL の仕組み

| URL | 表示 |
| --- | --- |
| `./` | トップ（最新号カード一覧＋バックナンバー） |
| `./articles.html` | 公開中の記事一覧。`?category=layout` でカテゴリ絞り込み、`?q=grid` でキーワード検索（検索中は全記事が対象） |
| `./YYYY-MM-DD/` | 指定した日付の号 |
| `./tips/YYYY-MM-DD-NN/` | 指定した記事の個別ページ（`config/tip-pages.json` の開始日以降） |
| `./about.html` | このサイトについて |
| `./bookmarks.html` | このブラウザのお気に入り |
| `./?date=2026-12-08` | 互換のため `./2026-12-08/` へ移動 |
| `./posts/` | 各号の Markdown 一覧（互換用） |

すべて相対パスなので、`https://hiroogino.github.io/css-tips-news/` のようなサブパス配信でも動きます。

## JSON スキーマ（1号分 = `data/YYYY-MM-DD.json`）

```jsonc
{
  "schema_version": 2,
  "date": "2026-12-09",            // 必須。ファイル名と一致させる
  "issue": 2,                      // 任意。号数。省略すると古い順の連番
  "title": "CSS・HTML Tips まとめ", // 任意
  "intro": "過去24時間のXの投稿…",   // 任意。冒頭のリード文
  "sections": [                    // 必須。カテゴリの配列
    {
      "title": "レイアウト・単位",  // 必須。カテゴリ見出し
      "items": [                   // 必須。記事の配列
        {
          "number": 1,             // 必須。号内の通し番号（重複不可。1〜99）
          "id": "2026-12-09-01",   // 必須。YYYY-MM-DD-NN。号の日付と番号の2桁ゼロ埋めで、全号で一意
          "title": "スマホでの `vh` / `svh` / `lvh` / `dvh` の違い", // 必須
          "summary": "`vh` は `lvh` と同じで…",                     // 必須。要点
          "categories": ["layout"], // 必須。config/categories.json の id を1〜3件
          "hidden": false,         // 任意。true にすると画面・目次・件数・Markdown から外す
          "code": {                // 任意
            "lang": "css",
            "content": ".nav a { … }\n.nav a::after { … }",
            "kind": "example",     // 任意。"example"（省略時も同じ）は「例」、"quoted" は「引用」
            "attribution": ""      // 任意。quoted のときの出典・ライセンス表記
          },
          "note": "投稿によると…",   // 任意。補足・出典メモ
          "note_type": "info",     // 任意。"info"（省略時も同じ）は「補足」、「caution」は「注意」
          "links": [               // 任意。1件目＝元投稿、2件目以降＝補足リンク
            { "label": "@sanyampunia の投稿", "url": "https://x.com/…" }
          ]
        }
      ]
    }
  ]
}
```

- `title` / `summary` / `note` / `intro` では、`` `コード` `` と `[ラベル](https://…)` のインライン記法だけが使えます。
  それ以外の文字はすべてエスケープして表示されるので、`<wbr>` のような HTML をそのまま書いても安全です。
- 正式なスキーマは `data/schema.json`（JSON Schema draft 2020-12）。
- `note_type` は任意です。`"caution"` のときだけ画面上のラベルが「注意」になり、`"info"` または省略時は「補足」になります。`note` とセットで書いてください。
- `code.kind` は任意です。省略時と `"example"` は、コードのそばに「例」と出します。ライセンスや利用許諾が確認できたコードを載せるときだけ `"quoted"` にし、`attribution` に出典（ライセンスを含む）を書いてください。
- `hidden` は任意です。`true` の記事は、サイトの表示・目次・件数と `posts/*.md` から外れます。JSON 自体は残します。
- `id` は必須です。形式は `YYYY-MM-DD-NN`（例: `2026-12-23-01`）で、その号の `date` と `number` の2桁ゼロ埋めに一致させます。全号を通して重複できません。画面上の見出しや `#tip-N` のアンカーはそのまま使い、号別ページの各記事要素には `data-article-id` として同じ値を付けます。
- `categories` は必須です。`config/categories.json` にある id を1〜3件、重複なく指定します。号ごとの `sections[].title` は表示用の見出しとしてそのまま残し、横断の絞り込みにはこの `categories` を使います。

## 横断カテゴリ（`config/categories.json`）

記事一覧の絞り込みに使う固定の9カテゴリです。id と表示名の対応は次のとおりです。

| id | 表示名 |
| --- | --- |
| `new-css` | 新しいCSS・ブラウザ機能 |
| `layout` | レイアウト |
| `visual` | 色・装飾・UI |
| `animation` | アニメーション・遷移 |
| `typography` | タイポグラフィ・組版 |
| `html-forms` | HTML・フォーム |
| `a11y` | アクセシビリティ |
| `perf-tools` | パフォーマンス・ツール |
| `column` | コラム |

## 記事一覧（`data/articles.json`）

`scripts/build.mjs` が、公開中で `hidden` ではない記事だけを集めて作ります。手では編集しません。並びは号の新しい順で、号の中の順番は JSON のままです。お気に入りの一覧や今後の絞り込み向けに、次の項目を持ちます。

- ルートの `categories` … `config/categories.json` と同じ `[{ "id", "label" }]` の配列
- `id` / `date` / `issue` / `number` / `section` / `title` / `summary` / `categories`
- `url` … 個別ページがある記事は `./tips/YYYY-MM-DD-NN/`、それ以外は号別ページへの相対パス（例: `./2026-12-23/#tip-1`）
- `hasCode` … コードがあるか
- `codeLang` … コードがあるときだけ。`code.lang`
- `links` … `{ "label", "url" }` の配列

`articles.html` はこの JSON を読み、カテゴリボタンとキーワード検索で一覧を絞り込みます。検索語があるあいだはカテゴリボタンを隠し、全記事を対象に検索します。検索を消すと、直前のカテゴリ絞り込みに戻ります。

## お気に入り

号別ページの各記事にあるハートのボタンでお気に入りに追加すると、記事ID（`YYYY-MM-DD-NN`）だけをブラウザの `localStorage`（キー `cssTipsBookmarksV1`）に残します。記事本文や閲覧履歴は保存しません。保存内容は外部サーバーへ送らず、ほかの端末やブラウザとは同期しません。`bookmarks.html` は `data/articles.json` と照合して一覧を出します。一覧に無いID（あとから非公開にした記事など）は表示しません。

## アクセス解析（`config/analytics.json`）

`cloudflareWebAnalytics.token` が空でない文字列のとき、`scripts/build.mjs` が生成するトップ・記事一覧・お気に入り・このサイトについて・各号ページの `</body>` 直前に Cloudflare Web Analytics のスニペットを1回だけ入れます。トークンが空、または項目が無いときはスニペットを出しません。

## 除外リスト（`config/exclude.json`）

訂正・削除の申し出があった投稿や、再び載せないと決めた出典を書いておきます。`scripts/check.mjs` が公開前に照合します。初期値は空配列です。

```json
{
  "accounts": ["example_account"],
  "urls": ["https://x.com/example_account/status/123"],
  "post_ids": ["123"]
}
```

- `accounts`: X のアカウント名。`@` は付けても付けなくても同じです。
- `urls`: 除外する URL。`x.com` と `twitter.com` の同じ投稿は同じものとして扱います。
- `post_ids`: X のポスト ID（`status/` の後ろの数字）。

該当するリンクが1件でもあると、機械チェックはエラーになります。

## 公開前の機械チェック

新しい号の JSON を保存したら、ビルドの前に次を実行します。

```bash
node scripts/check.mjs data/YYYY-MM-DD.json
```

確認すること:

- JSON の構文とスキーマ（`build.mjs` と同じルール。記事 `id` の形式と日付・番号との一致、`categories` が1〜3件の定義済みIDであること）
- すべての `links[].url` が HTTP で開けるか。`t.co` の短縮 URL は展開先を確認する
- 既存の他号と URL または X のポスト ID が重なっていないか（同じ日付のファイル自身は比較しない）
- 記事 `id` が全号で重複していないか。`data/articles.json` があるときは、その中の `id` も一意で、`hidden` の記事が入っていないか
- `config/exclude.json` に載っていないか
- `intro` に「ホームタイムライン」が含まれていないか

通信できない環境では `--offline` を付けると、リンクの HTTP 確認だけ省略します。エラーが1件でもあると終了コード 1 です。

```bash
node scripts/check.mjs data/YYYY-MM-DD.json --offline
```

## 公開後のリンクチェック

公開済みの全号を巡回し、リンク切れと、削除または非公開になった疑いのある X 投稿を一覧にします。JSON や記事は書き換えません。

```bash
node scripts/check-links.mjs
node scripts/check-links.mjs --json
```

標準出力は Markdown です。`--json` を付けると機械処理向けの JSON になります。要確認のリンクがあるときは終了コード 1 です。

## 毎朝の追記手順

1. その日のまとめを `data/YYYY-MM-DD.json` として保存する（上のスキーマに従う。前日の JSON をコピーして書き換えると楽）。
2. 公開前の機械チェックを実行する。
   ```bash
   node scripts/check.mjs data/YYYY-MM-DD.json
   ```
3. 問題がなければ次を実行する。
   ```bash
   node scripts/build.mjs
   ```
   - JSON の形式（日付とファイル名の一致、必須項目、番号と記事 `id` の重複、URL の形式など）を検証する。エラーがあれば内容を表示して止まる。
   - `data/index.json`（号一覧）と `data/articles.json`（公開中の記事一覧）を作り直す。
   - `posts/YYYY-MM-DD.md` を全号分作り直す。
   - `index.html`、`articles.html`、`about.html`、`bookmarks.html`、各 `YYYY-MM-DD/index.html`、開始日以降の `tips/YYYY-MM-DD-NN/index.html`、`sitemap.xml`、`robots.txt` を作り直す。
4. ローカルで確認する（任意）。
   ```bash
   python3 -m http.server 8080
   # → http://127.0.0.1:8080/
   ```
5. GitHub に接続した後は、変更したファイルを commit / push すると GitHub Pages に反映される。

JSON を1つ足して `build.mjs` を実行すると、新しい号の静的ページとトップ・サイトマップまで更新されます。

## デザイン（H-9）

見た目は Ogino Design System のメディアタイプ（H-9）に合わせています。トークンと部品は `ds/`、ページ固有の並びは `site.css` です。

- ヒーローのサービス名はアンバーの `{ CSS・HTML Tips }`。ヘッダーの小さな名前には `{ }` を付けません。
- トップの SP ヒーローは、バッジ → タイトル → リード文 → コード例について → ボタンの順です。
- 注記ラベルは、`note_type` が `"caution"` のとき「注意点」、それ以外は「補足」です。
- コードのそばには、`kind` が `"quoted"` なら「引用」、それ以外（初期号で `kind` が無い場合も含む）は「例」と出します。
- 運営者は hiroZkZk（@hiroHTMLCSSzkzk）です。訂正・削除・お問い合わせの窓口はお問い合わせフォーム（Google フォーム）です。フッターのコピーライトは © 2026 hiroZkZk です。

## 運用ルール（規約・削除対応）

- 投稿者・権利者からの訂正・削除の申し出には、申し出から 24 時間以内を目安に対応する。必要に応じて `hidden: true`・修正・削除を行い、`config/exclude.json` に追加する。
- 定期リンクチェック（`.github/workflows/check-links.yml`、毎週月曜 09:00 JST および手動実行）は確認専用で、自動削除は行わない。
- 広告・スポンサー・有料化など収益化を始める前に、X および Grok（SpaceX Super Intelligence LLC）の利用規約・開発者ポリシーを再確認する。
- 2027-01-01・2027-01-17 施行の X 利用規約改定のタイミングで該当条項を見直す。
