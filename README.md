# CSS・HTML Tips 日報

X（旧Twitter）から毎日集めた「CSS・HTML Tips まとめ」を、日付ごとの JSON に保存し、
1段組の静的サイトとして閲覧できるようにしたものです。
ビルド不要の HTML / CSS / JS だけでできていて、GitHub Pages でそのまま配信できます。

## フォルダ構成

```
css-tips-news/
├── index.html            ページの器（題字・日付欄・本文の差し込み先・バックナンバー）
├── css/style.css         1段組のスタイル。@layer（reset / tokens / base / layout / components / utilities）で構成
├── js/app.js             data/index.json と data/YYYY-MM-DD.json を読んでページを描画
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
- 記事は1段の縦並び。ページの最大幅は `52.5rem`（840px）で、PC でも1カラムのまま読む。
- コードブロック（`pre`）は `white-space: pre` と `overflow-x: auto`。途中で折り返さず、ブロックの中だけ横にスクロールする。
- 見出しは `text-wrap: balance` と `word-break: auto-phrase`（対応ブラウザ）で、単語の途中では折らない。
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

- 白背景に、黒に近い濃グレー（#111）の題字・見出し。本文はグレー。区切りは余白と見出しの大きさで、罫線はバックナンバーの各行だけ。
- 記事番号は目次と本文で同じ「01」。カテゴリ番号や「T/」「No.」は付けない。バックナンバーの号は「第10号」。
- 日付・号数・件数は「2026年12月17日（木曜日）　第10号　全8本」のように1行（狭い画面ではかたまりの境界で折り返す）。
- 黄色（#f5b400）は、開いている号と目次から飛んだ記事の「今いる場所」、そして「バックナンバー」ボタンの地色だけ。文字色には使わない。
- 注記のラベルは、`note_type` が `"caution"` のとき「注意」、それ以外は「補足」。
- フッターは濃いスレートブルー（#3b4a5c）の背景に、出典についての短い文だけ。
- 影やカードの囲みは使わず、フラットに。余白は広めに。

| 役割 | 色 | コントラスト |
| --- | --- | --- |
| 背景 | `#ffffff` | — |
| 題字・見出し・強調（黒に近い濃グレー） | `#111111` | 白地 18.9:1 |
| 本文（グレー） | `#3f444b` | 白地 9.8:1 |
| 補助テキスト・小さなラベル（グレー） | `#5f656d` | 白地 5.9:1 |
| 細い罫線・段の区切り（装飾線） | `#dcdfe3` | — |
| コードブロックの面（ごく薄いグレー） | `#f5f6f7` | — |
| 黄色（今いる場所の印・ボタン地のみ。ボタン文字は #111） | `#f5b400` | 白地 1.8:1（文字には使わない）／黒文字 10.3:1 |
| フッター背景（濃いスレートブルー） | `#3b4a5c` | — |
| フッターの大きな英字（白） | `#ffffff` | フッター地 9.1:1 |
| フッターの補助文字・ラベル | `#c9d1da` | フッター地 5.9:1 |
| フォーカスリング（青） | `#1f4e8c` | 白地 8.3:1 |

### フォント

- 本文・見出し・題字：すべて **Noto Sans JP**（Google Fonts から読み込み、ウェイト 400 / 500 / 700 / 900）。明朝は使っていません。
- 小さなラベル・番号・コード：Noto Sans Mono（Google Fonts）。コード内の日本語コメントだけ、端末にある Noto Sans Mono CJK JP で表示されることがあります。
- ライセンス：Noto Sans JP / Noto Sans Mono は SIL Open Font License 1.1。Google Fonts の CDN から読み込んでいるため、フォントファイルの同梱や表記は不要です。

### 表示上のルール（データは変更なし）

- 記事番号は目次と本文とも 2 桁（「01」）。JSON の `number` / `issue` はそのまま。
- バックナンバーの号は「第10号」のように書く。
- 注記ラベルは `note_type` で決まる（未指定は「補足」）。
