# CSS・HTML Tips 日報（新聞風サイト）

X（旧Twitter）から毎日集めた「CSS・HTML Tips まとめ」を、日付ごとの JSON に保存し、
新聞の紙面風の静的サイトとして閲覧できるようにしたものです。
ビルド不要の HTML / CSS / JS だけでできていて、GitHub Pages でそのまま配信できます。

## フォルダ構成

```
css-tips-news/
├── index.html            紙面の器（題字・日付欄・本文の差し込み先・バックナンバー）
├── css/style.css         新聞風デザイン。@layer（reset / tokens / base / layout / components / utilities）で構成
├── js/app.js             data/index.json と data/YYYY-MM-DD.json を読んで紙面を描画
├── data/
│   ├── index.json        号一覧（scripts/build.mjs が自動生成。手で編集しない）
│   ├── schema.json       1号分データの JSON Schema
│   ├── 2026-12-08.json   第1号
│   └── 2026-12-09.json   第2号
├── posts/
│   ├── 2026-12-08.md     JSON と同じ内容の Markdown（scripts/build.mjs が自動生成）
│   └── 2026-12-09.md
├── scripts/
│   ├── build.mjs         JSON の検証 ＋ data/index.json と posts/*.md の生成
│   └── cdp-shot.mjs      ローカル確認用：ヘッドレス Chrome でページ全体のスクリーンショット
├── screenshots/          ローカル確認のスクリーンショット
├── .nojekyll             GitHub Pages で Jekyll 処理をしないためのファイル
└── README.md
```

## URL の仕組み

| URL | 表示 |
| --- | --- |
| `./` | 最新号 |
| `./?date=2026-12-08` | 指定した日付の号 |
| `./?date=存在しない日付` | 最新号 ＋ 「見つからなかった」旨のメッセージ |

すべて相対パスなので、`https://<user>.github.io/<repo>/` のようなサブパス配信でも動きます。

## JSON スキーマ（1号分 = `data/YYYY-MM-DD.json`）

```jsonc
{
  "schema_version": 1,
  "date": "2026-12-09",            // 必須。ファイル名と一致させる
  "issue": 2,                      // 任意。号数。省略すると古い順の連番
  "title": "CSS・HTML Tips まとめ", // 任意
  "intro": "過去24時間のXの投稿…",   // 任意。冒頭のリード文
  "sections": [                    // 必須。カテゴリの配列
    {
      "title": "レイアウト・単位",  // 必須。カテゴリ見出し
      "items": [                   // 必須。記事の配列
        {
          "number": 1,             // 必須。号内の通し番号（重複不可）
          "title": "スマホでの `vh` / `svh` / `lvh` / `dvh` の違い", // 必須
          "summary": "`vh` は `lvh` と同じで…",                     // 必須。要点
          "code": {                // 任意
            "lang": "css",
            "content": ".nav a { … }\n.nav a::after { … }"
          },
          "note": "投稿によると…",   // 任意。対応ブラウザ・注意点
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

## 毎朝の追記手順

1. その日のまとめを `data/YYYY-MM-DD.json` として保存する（上のスキーマに従う。前日の JSON をコピーして書き換えると楽）。
2. 次を実行する。
   ```bash
   node scripts/build.mjs
   ```
   - JSON の形式（日付とファイル名の一致、必須項目、番号の重複、URL の形式など）を検証する。エラーがあれば内容を表示して止まる。
   - `data/index.json`（号一覧）を作り直す。
   - `posts/YYYY-MM-DD.md` を全号分作り直す。
3. ローカルで確認する（任意）。
   ```bash
   python3 -m http.server 8080
   # → http://127.0.0.1:8080/
   ```
4. GitHub に接続した後は、変更したファイルを commit / push すると GitHub Pages に反映される。

HTML を作り直す必要はありません。サイトは `data/index.json` を読んで最新号とバックナンバーを決めるので、JSON を1つ足して `build.mjs` を実行するだけで反映されます。

## CSS の設計メモ

- `@layer reset, tokens, base, layout, components, utilities;` で優先順位を固定。詳細度に頼らず、レイヤー順で上書き関係を決める。
- 色・書体・余白は `tokens` レイヤーのカスタムプロパティ（`--color-bg`、`--color-ink`、`--color-accent`、`--font-sans`、`--space-*` など）に集約。
- クラス名は BEM 風（`.tip__title`、`.pager__link--disabled`）。
- 段組みは CSS Multi-column（`columns`）。スマホ1段 → 44rem 以上で2段 → 68rem 以上で3段。記事（`.tip`）は `break-inside: avoid` で段をまたがない。
- 日本語組版：`lang="ja"`、本文の行間 1.9、`line-break: strict`（禁則）、`text-spacing-trim: trim-start`。
- アクセシビリティ：スキップリンク、`:focus-visible` のフォーカスリング、ランドマーク（header / main / nav / footer）、見出しの階層（h1 題字 → h2 カテゴリ → h3 記事）、本文コントラスト 15:1 前後。

## ローカル確認用スクリーンショット

```bash
node scripts/cdp-shot.mjs http://127.0.0.1:8080/ 1440 screenshots/pc-1440-latest.png
node scripts/cdp-shot.mjs http://127.0.0.1:8080/ 390 screenshots/mobile-390-latest.png mobile
node scripts/cdp-shot.mjs "http://127.0.0.1:8080/?date=2026-12-08" 1440 screenshots/pc-1440-2026-12-08.png
```

## デザイン（2026-12-09 見直し：白地＋寒色系 → 参考デザインのテイスト）

テラコッタ・朱・ベージュ・クリーム色の紙っぽい配色と影をやめ、背景を白（#fff）にしました。
そのうえで、荻野さんのポートフォリオのテイスト（ミニマルで編集的）に寄せています。

- 白背景に、黒に近い濃グレー（#111）の太く大きな題字・見出し。本文はグレー。
- 区切りは細いグレーの水平罫線。二重罫や点線はやめました。
- 「CONTENTS」「01」のような小さな等幅・大文字ラベル（字間広め、グレー）＋大きな日本語見出し。
- 表のような行レイアウト：目次は左に「01」、記事は見出しの上に「T/01」、バックナンバーは左に「No.01」。
- 差し色の黄色（#f5b400）は小さくだけ：題字下の短い線、カテゴリ番号と注意書きの前の小さな四角、表示中の号の四角、「バックナンバー ↓」ボタン、フッターのピリオド。
- フッターは濃いスレートブルー（#3b4a5c）の背景に白文字、大きな英字「Daily Tips.」。寒色の要素はここです。
- 影やカードの囲みは使わず、フラットに。余白は広めに。
- 新聞らしさ（題字、日付・号数、段組み、バックナンバー、前号・次号）は残しています。

| 役割 | 色 | コントラスト |
| --- | --- | --- |
| 背景 | `#ffffff` | — |
| 題字・見出し・強調（黒に近い濃グレー） | `#111111` | 白地 18.9:1 |
| 本文（グレー） | `#3f444b` | 白地 9.8:1 |
| 補助テキスト・小さなラベル（グレー） | `#5f656d` | 白地 5.9:1 |
| 細い罫線・段の区切り（装飾線） | `#dcdfe3` | — |
| コードブロックの面（ごく薄いグレー） | `#f5f6f7` | — |
| 差し色：黄色（装飾・ボタン地のみ。ボタン文字は #111） | `#f5b400` | 白地 1.8:1（文字には使わない）／黒文字 10.3:1 |
| フッター背景（濃いスレートブルー） | `#3b4a5c` | — |
| フッターの大きな英字（白） | `#ffffff` | フッター地 9.1:1 |
| フッターの補助文字・ラベル | `#c9d1da` | フッター地 5.9:1 |
| フォーカスリング（青） | `#1f4e8c` | 白地 8.3:1 |

### フォント

- 本文・見出し・題字：すべて **Noto Sans JP**（Google Fonts から読み込み、ウェイト 300 / 400 / 500 / 700 / 900。300 はフッターの大きな英字用）。明朝は使っていません。
- 小さなラベル・番号・コード：Noto Sans Mono（Google Fonts）。コード内の日本語コメントだけ、端末にある Noto Sans Mono CJK JP で表示されることがあります。
- ライセンス：Noto Sans JP / Noto Sans Mono は SIL Open Font License 1.1。Google Fonts の CDN から読み込んでいるため、フォントファイルの同梱や表記は不要です。

### 表示上の変更（データは変更なし）

- 記事番号の表示を「T/01」、バックナンバーの号を「No.01」のように 2 桁＋接頭辞にしました（JSON の number / issue はそのまま）。
- カテゴリ見出しの上に、カテゴリの順番「01」「02」…の小さなラベルを付けました。
- 日付・号数の行に「DATE」「ISSUE」「TIPS」の小さなラベルを付けました。
