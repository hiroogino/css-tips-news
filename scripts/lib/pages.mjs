/**
 * H-9 確認案のページ骨格と、トップ・号別・お気に入り・このサイトについて の HTML を組み立てる。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES, articlesHref, categoryLabel } from "./categories.mjs";
import { codeKind, visibleSections } from "./validate-issue.mjs";
import {
  esc,
  firstSentence,
  headingInline,
  highlightCode,
  inlineHtml,
  langLabel,
} from "./markup.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ANALYTICS_PATH = path.join(ROOT, "config", "analytics.json");

export const SITE_NAME = "CSS・HTML Tips";
export const SITE_ORIGIN = "https://hiroogino.github.io/css-tips-news";
export const OPERATOR_NAME = "hiroZkZk";
export const COPYRIGHT = `© 2026 ${OPERATOR_NAME}`;
export const SHARE_ON_X_TEXT =
  "CSS・HTML Tips\nXの公開投稿と技術記事から、CSS・HTMLの実用的なTipsを毎日まとめて案内します。";
export const SHARE_ON_X_VIA = "hiroHTMLCSSzkzk";
export const SITE_TAGLINE = "技術の発見を、毎日の学びに。";
export const OGP_IMAGE_ALT = "CSS・HTML Tips — 毎日更新。技術の発見を、毎日の学びに。";
export const DEFAULT_DESCRIPTION =
  "Xの公開投稿と公開技術記事から、CSS・HTMLの実用的なTipsを毎日まとめて元の投稿・記事へ案内するメディアです。";
export const CODE_NOTE =
  "掲載しているコードは、内容を分かりやすくするためにサイト側で用意した最小限のサンプル（例）です。正確な情報は、各記事の元の投稿・記事をご確認ください。";

const BRAND_ICON = `<svg class="ods-header__icon" width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true" focusable="false">
  <rect x="0.75" y="0.75" width="28.5" height="28.5" rx="7.25" fill="var(--color-bg-icon)" stroke="var(--color-icon-brand)" stroke-width="1.5"></rect>
  <rect x="8.75" y="7.75" width="12.5" height="14.5" rx="1.25" fill="var(--color-bg-default)" stroke="var(--color-icon-brand)" stroke-width="1.5"></rect>
  <rect x="11" y="12" width="8" height="2" fill="var(--color-icon-brand)"></rect>
  <rect x="11" y="16" width="6" height="2" fill="var(--color-icon-brand)"></rect>
  <circle cx="21.5" cy="8.5" r="2.5" fill="var(--color-mark-dot)"></circle>
</svg>`;

const EXTERNAL_ICON = `<svg class="ods-icon ods-icon--16" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 5h5v5"></path><path d="M10 14L19 5"></path><path d="M19 13v6H5V5h6"></path></svg>`;

const X_SHARE_ICON = `<svg class="ods-icon ods-icon--16" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.727-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path></svg>`;

export function absUrl(pathname) {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (path === "/") return `${SITE_ORIGIN}/`;
  return `${SITE_ORIGIN}${path}`;
}

export function issuePath(date) {
  return `/${date}/`;
}

function prefix(depth) {
  return depth === 0 ? "./" : "../".repeat(depth);
}

export function loadCloudflareWebAnalyticsToken() {
  let raw;
  try {
    raw = JSON.parse(readFileSync(ANALYTICS_PATH, "utf8"));
  } catch (e) {
    if (e && e.code === "ENOENT") return "";
    throw new Error(`config/analytics.json を読めません: ${e.message}`);
  }
  const token = raw?.cloudflareWebAnalytics?.token;
  return typeof token === "string" ? token.trim() : "";
}

function renderCloudflareWebAnalytics() {
  const token = loadCloudflareWebAnalyticsToken();
  if (!token) return "";
  return `<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${token}"}'></script><!-- End Cloudflare Web Analytics -->`;
}

function issueHref(depth, date) {
  return `${prefix(depth)}${date}/`;
}

function homeHref(depth) {
  return `${prefix(depth)}index.html`;
}

function aboutHref(depth, hash = "") {
  return `${prefix(depth)}about.html${hash}`;
}

function bookmarksHref(depth) {
  return `${prefix(depth)}bookmarks.html`;
}

function articlesPageHref(depth) {
  return articlesHref(depth);
}

export function renderCategoryTags(categoryIds, depth) {
  const ids = Array.isArray(categoryIds) ? categoryIds.filter((id) => typeof id === "string" && id) : [];
  if (ids.length === 0) return "";
  const tags = ids
    .map((id) => {
      const href = articlesHref(depth, id);
      return `<a class="site-category-tag" href="${esc(href)}">${esc(categoryLabel(id))}</a>`;
    })
    .join("");
  return `<p class="site-category-tags">${tags}</p>`;
}

function shareOnXHref() {
  const params = new URLSearchParams({
    text: SHARE_ON_X_TEXT,
    url: `${SITE_ORIGIN}/`,
    via: SHARE_ON_X_VIA,
  });
  return `https://x.com/intent/post?${params.toString()}`;
}

function renderHead({ title, description, canonical, depth, extraHead = "" }) {
  const base = prefix(depth);
  const image = absUrl("/assets/ogp.png");
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(SITE_NAME)}">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(image)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(OGP_IMAGE_ALT)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(image)}">
  <meta name="twitter:image:alt" content="${esc(OGP_IMAGE_ALT)}">
  <meta name="color-scheme" content="light">
  <meta name="theme-color" content="#EDA318">
  <link rel="icon" type="image/svg+xml" href="${base}assets/favicon.svg">
  <link rel="icon" href="${base}favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="apple-touch-icon" href="${base}apple-touch-icon.png" sizes="180x180">
  <link rel="manifest" href="${base}site.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@200;400;500&family=Geist+Mono:wght@400;500&family=IBM+Plex+Sans+JP:wght@400;500;700&family=Noto+Serif+JP:wght@400;700&display=swap">
  <style>
    @font-face {
      font-family: "Noto Sans Mono CJK JP";
      src: local("Noto Sans Mono CJK JP"),
           url("https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@Sans2.004/Sans/Mono/NotoSansMonoCJKjp-Regular.otf") format("opentype");
      font-weight: 400;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: "Noto Sans Mono CJK JP";
      src: local("Noto Sans Mono CJK JP Bold"),
           local("Noto Sans Mono CJK JP"),
           url("https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@Sans2.004/Sans/Mono/NotoSansMonoCJKjp-Bold.otf") format("opentype");
      font-weight: 700;
      font-style: normal;
      font-display: swap;
    }
  </style>
  <link rel="stylesheet" href="${base}ds/core.css">
  <link rel="stylesheet" href="${base}ds/theme-portfolio.css">
  <link rel="stylesheet" href="${base}ds/type-media.css">
  <link rel="stylesheet" href="${base}ds/components.css">
  <link rel="stylesheet" href="${base}site.css">
  ${extraHead}
</head>`;
}

function renderHeader({ depth, current, latest }) {
  const topCurrent = current === "top";
  const articlesCurrent = current === "articles";
  const aboutCurrent = current === "about";
  const bookmarksCurrent = current === "bookmarks";
  return `  <a class="site-skip-link" href="#main">本文へ移動</a>
  <header class="ods-header">
    <div class="ods-header__bar">
      <a class="ods-header__brand" href="${homeHref(depth)}">
        ${BRAND_ICON}
        <span class="ods-header__brand-name">${esc(SITE_NAME)}</span>
      </a>
      <div class="ods-header__panel" id="ods-header-menu-media">
        <nav class="ods-header__nav" aria-label="主要ナビゲーション">
          <ul class="ods-header__list">
          <li class="ods-header__item">
            <a class="ods-header__link${topCurrent ? " ods-header__link--current" : ""}" href="${homeHref(depth)}"${topCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">トップ</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${articlesCurrent ? " ods-header__link--current" : ""}" href="${articlesPageHref(depth)}"${articlesCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">記事一覧</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link" href="${homeHref(depth)}#backnumber">
              <span class="ods-header__link-label">バックナンバー</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${bookmarksCurrent ? " ods-header__link--current" : ""}" href="${bookmarksHref(depth)}"${bookmarksCurrent ? ' aria-current="page"' : ""}>
              <span class="site-header-bookmarks-label">
                <span class="ods-header__link-label">お気に入り</span>
                <span class="site-bookmark-count" data-bookmark-count hidden></span>
              </span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${aboutCurrent ? " ods-header__link--current" : ""}" href="${aboutHref(depth)}"${aboutCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">このサイトについて</span>
            </a>
          </li>
          </ul>
        </nav>
        <a class="ods-button ods-button--primary ods-header__action" href="${issueHref(depth, latest.date)}">最新号を読む</a>
      </div>
      <button
        class="ods-header__menu-button"
        type="button"
        aria-expanded="false"
        aria-controls="ods-header-menu-media"
        aria-label="メニューを開く"
      >
        <span class="ods-header__bars" aria-hidden="true">
          <span class="ods-header__bar-line"></span>
          <span class="ods-header__bar-line"></span>
          <span class="ods-header__bar-line"></span>
        </span>
      </button>
    </div>
    <div class="ods-header__backdrop"></div>
  </header>`;
}

function renderFooter({ depth, latest }) {
  const base = prefix(depth);
  const analytics = renderCloudflareWebAnalytics();
  return `  <footer class="ods-footer">
    <div class="ods-footer__inner">
      <div class="ods-footer__brand">
        <p class="ods-footer__name">${esc(SITE_NAME)}</p>
        <p class="site-footer-thanks">
          すべての元投稿・発信者のみなさまに感謝します<span class="site-footer-sep" aria-hidden="true">｜</span><a class="ods-link" href="${aboutHref(depth, "#contact")}">このサイトについて・訂正／削除窓口</a>
        </p>
      </div>
      <nav class="ods-footer__nav" aria-label="フッターナビゲーション">
        <ul class="ods-footer__list">
          <li class="ods-footer__item"><a class="ods-footer__link" href="${homeHref(depth)}">トップ</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${articlesPageHref(depth)}">記事一覧</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${issueHref(depth, latest.date)}">最新号（第${esc(String(latest.issueNo))}号）</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${aboutHref(depth)}">このサイトについて</a></li>
        </ul>
        <a class="ods-button site-share-btn site-share-btn--ink" href="${esc(shareOnXHref())}" target="_blank" rel="noopener noreferrer">${X_SHARE_ICON}<span>Xでシェアする</span></a>
      </nav>
      <p class="ods-footer__copyright">${esc(COPYRIGHT)}</p>
    </div>
  </footer>
  <script src="${base}site.js" defer></script>
${analytics ? `  ${analytics}\n` : ""}</body>
</html>
`;
}

function wrapPage({ title, description, canonical, depth, current, latest, main, extraHead = "" }) {
  return `${renderHead({ title, description, canonical, depth, extraHead })}
<body data-product-type="media">
${renderHeader({ depth, current, latest })}
  <main id="main">
${main}
  </main>
${renderFooter({ depth, latest })}`;
}

function itemCount(issue) {
  return visibleSections(issue).reduce((n, s) => n + s.items.length, 0);
}

function cardMeta(item) {
  const bits = [];
  if (item.code) bits.push(`コード例（${langLabel(item.code.lang)}）`);
  if (item.links?.length) bits.push(`出典 ${item.links.length}件`);
  return bits.join(" ・ ");
}

function renderLatestCards(latest) {
  const sections = visibleSections(latest.json);
  const cards = [];
  for (const sec of sections) {
    for (const item of sec.items) {
      cards.push(`          <li>
            <div class="site-latest-card">
              <a class="ods-card ods-card--link" href="${issueHref(0, latest.json.date)}#tip-${item.number}">
                <span class="ods-badge ods-badge--label">${esc(sec.title)}</span>
                <h3 class="ods-card__title">${headingInline(item.title)}</h3>
                <p class="ods-card__body">${inlineHtml(firstSentence(item.summary))}</p>
                <p class="ods-card__meta">${esc(cardMeta(item))}</p>
              </a>
              ${renderCategoryTags(item.categories, 0)}
            </div>
          </li>`);
    }
  }
  return cards.join("\n");
}

function renderBacknumber(issuesNewestFirst) {
  return issuesNewestFirst
    .map((x, i) => {
      const latest = i === 0;
      const label = latest ? `第${x.issueNo}号（最新号）` : `第${x.issueNo}号`;
      const sections = visibleSections(x.json)
        .map((s) => s.title)
        .join(" ／ ");
      return `          <li class="ods-list__date-item">
            <time class="ods-list__date" datetime="${esc(x.json.date)}">${esc(x.json.date)}</time>
            <div class="archive-item__main">
              <div class="archive-item__head">
                <a class="ods-link archive-item__issue" href="${issueHref(0, x.json.date)}">${esc(label)}</a>
                <span class="archive-item__count">${itemCount(x.json)}件</span>
              </div>
              <p class="archive-item__sections">${esc(sections)}</p>
            </div>
          </li>`;
    })
    .join("\n");
}

export function renderIndexPage(issuesOldestFirst) {
  const issuesNewestFirst = [...issuesOldestFirst].reverse();
  const latest = issuesNewestFirst[0];
  const count = itemCount(latest.json);
  const dates = issuesOldestFirst.map((x) => x.json.date);
  const extraHead = `<script>
    (function () {
      var date = new URLSearchParams(location.search).get("date");
      if (!date || !/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) return;
      var known = ${JSON.stringify(dates)};
      if (known.indexOf(date) !== -1) location.replace("./" + date + "/");
    })();
  </script>`;
  const title = `${SITE_NAME} — ${SITE_TAGLINE}`;
  const description = DEFAULT_DESCRIPTION;
  const main = `    <section class="ods-hero ods-hero--has-note site-hero--top">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <div class="site-hero-badges">
            <span class="ods-badge ods-badge--entry">
              <span class="ods-badge__dot" aria-hidden="true"></span>
              毎日更新
            </span>
            <span class="ods-badge ods-badge--beta">ベータ版</span>
          </div>
          <h1 class="ods-hero__title">
            <span class="ods-hero__brace" aria-hidden="true">{</span>CSS・<wbr>HTML <wbr>Tips<span class="ods-hero__brace" aria-hidden="true">}</span>
          </h1>
          <p class="ods-hero__lead">
            技術の発見を、毎日の学びに。Xの公開投稿と公開技術記事から、CSS・HTMLの実用的なTipsを毎日まとめて元の投稿・記事へ案内します。
          </p>
          <div class="ods-hero__actions">
            <a class="ods-button ods-button--primary" href="${issueHref(0, latest.json.date)}">第${esc(String(latest.issueNo))}号を読む</a>
            <a class="ods-button ods-button--secondary" href="#backnumber">バックナンバーを見る</a>
          </div>
        </div>
        <aside class="ods-hero__note" aria-label="コード例についての但し書き">
          <p class="site-hero-note-title">コード例について</p>
          <p class="site-hero-note-text">${esc(CODE_NOTE)}</p>
        </aside>
      </div>
    </section>

    <section class="site-section" aria-labelledby="latest-heading">
      <div class="site-container">
        <div class="site-section__head">
          <h2 class="ods-heading ods-heading--2" id="latest-heading">最新号：<wbr>第${esc(String(latest.issueNo))}号（<span class="site-keep">${esc(latest.json.date)}</span>）</h2>
          <p class="site-section__lead">${inlineHtml(latest.json.intro || `${count}件の Tips をまとめました。`)}</p>
        </div>
        <ul class="ods-card-list" style="--ods-card-list-columns: 2">
${renderLatestCards(latest)}
        </ul>
        <div class="site-section__actions">
          <a class="ods-button ods-button--primary" href="${issueHref(0, latest.json.date)}">第${esc(String(latest.issueNo))}号をコード例・出典付きで読む</a>
        </div>
      </div>
    </section>

    <section class="site-section site-section--subtle" id="backnumber" aria-labelledby="backnumber-heading">
      <div class="site-container site-container--reading">
        <div class="site-section__head">
          <h2 class="ods-heading ods-heading--2" id="backnumber-heading">バックナンバー（全${issuesOldestFirst.length}号）</h2>
          <p class="site-section__lead">日付ごとのアーカイブ一覧です。</p>
        </div>
        <ul class="ods-list ods-list--date">
${renderBacknumber(issuesNewestFirst)}
        </ul>
      </div>
    </section>`;

  return wrapPage({
    title,
    description,
    canonical: absUrl("/"),
    depth: 0,
    current: "top",
    latest: { date: latest.json.date, issueNo: latest.issueNo },
    main,
    extraHead,
  });
}

function renderNote(item) {
  if (!item.note) return "";
  const caution = item.note_type === "caution";
  const label = caution ? "注意点" : "補足";
  return `            <div class="tip-note${caution ? " tip-note--caution" : ""}">
              <span class="tip-note__label">${label}</span>
              <p class="tip-note__text">${inlineHtml(item.note)}</p>
            </div>`;
}

function renderCode(item) {
  if (!item.code) return "";
  const lang = langLabel(item.code.lang);
  const quoted = codeKind(item.code) === "quoted";
  const badge = quoted ? "引用" : "例";
  const attr =
    quoted && typeof item.code.attribution === "string" && item.code.attribution.trim()
      ? `\n              <p class="tip-note__text">${esc(item.code.attribution.trim())}</p>`
      : "";
  return `            <figure class="ods-snippet">
              <figcaption class="ods-snippet__head">
                <div class="site-snippet-meta">
                  <p class="ods-snippet__title ods-snippet__title--lang">${esc(lang)}</p>
                  <span class="ods-badge ods-badge--example">${badge}</span>
                </div>
                <span class="ods-snippet__actions">
                  <span class="ods-snippet__status" role="status" aria-live="polite"></span>
                  <button class="ods-button ods-button--secondary" type="button" data-copy-snippet aria-label="${esc(lang)}のコード${quoted ? "引用" : "例"}をコピー">コピー</button>
                </span>
              </figcaption>${attr}
              <pre class="ods-snippet__code" tabindex="0"><code>${highlightCode(item.code.lang, item.code.content)}</code></pre>
            </figure>`;
}

function renderSources(item) {
  if (!item.links?.length) return "";
  const links = item.links
    .map(
      (l) =>
        `                <li><a class="ods-link site-external-link" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(l.label)}</span>${EXTERNAL_ICON}</a></li>`
    )
    .join("\n");
  return `            <div class="tip-sources">
              <p class="tip-sources__title">出典・元の投稿／記事</p>
              <ul class="tip-sources__list">
${links}
              </ul>
            </div>`;
}

const BOOKMARK_HEART_ICON = `<svg class="site-bookmark-toggle__icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="site-bookmark-toggle__heart" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

function renderBookmarkToggle(item) {
  if (typeof item.id !== "string" || !item.id) return "";
  return `              <button class="site-bookmark-toggle" type="button" data-bookmark-toggle="${esc(item.id)}" aria-pressed="false" aria-label="お気に入りに追加" title="お気に入りに追加">${BOOKMARK_HEART_ICON}</button>`;
}

function renderIssueItem(item) {
  const articleId = typeof item.id === "string" && item.id ? ` data-article-id="${esc(item.id)}"` : "";
  const bookmarkBtn = renderBookmarkToggle(item);
  const categoryTags = renderCategoryTags(item.categories, 1);
  return `          <article class="ods-card tip-card" id="tip-${item.number}"${articleId}>
            <div class="tip-card__head">
              <h3 class="ods-heading ods-heading--3">${headingInline(item.title)}</h3>
${bookmarkBtn}
            </div>
${categoryTags ? `            ${categoryTags}\n` : ""}            <p class="tip-card__summary">${inlineHtml(item.summary)}</p>
${[renderCode(item), renderNote(item), renderSources(item)].filter(Boolean).join("\n")}
          </article>`;
}

export function renderIssuePage(entry, issuesOldestFirst) {
  const latest = issuesOldestFirst[issuesOldestFirst.length - 1];
  const idx = issuesOldestFirst.findIndex((x) => x.json.date === entry.json.date);
  const prev = idx > 0 ? issuesOldestFirst[idx - 1] : null;
  const next = idx < issuesOldestFirst.length - 1 ? issuesOldestFirst[idx + 1] : null;
  const sections = visibleSections(entry.json);
  const count = itemCount(entry.json);
  const issueTitle = entry.json.title || `${SITE_NAME} まとめ`;
  const title = `第${entry.issueNo}号（${entry.json.date}）｜${SITE_NAME}`;
  const description =
    entry.json.intro ||
    `${entry.json.date} の ${SITE_NAME} 第${entry.issueNo}号です。CSS・HTMLの実用的なTipsを${count}件まとめています。`;

  const toc = sections
    .map(
      (sec, i) =>
        `            <li><a class="ods-link" href="#section-${i + 1}">${esc(sec.title)}（${sec.items.length}件）</a></li>`
    )
    .join("\n");

  const body = sections
    .map((sec, i) => {
      const n = i + 1;
      return `        <section class="tip-section" id="section-${n}" aria-labelledby="section-heading-${n}">
          <h2 class="ods-heading ods-heading--2 tip-section__title" id="section-heading-${n}">${headingInline(sec.title)}</h2>
          <div class="tip-stack">
${sec.items.map(renderIssueItem).join("\n")}
          </div>
        </section>`;
    })
    .join("\n\n");

  const prevLink = prev
    ? `<a class="ods-button ods-button--secondary" href="${issueHref(1, prev.json.date)}">前の号：第${esc(String(prev.issueNo))}号（${esc(prev.json.date)}）</a>`
    : `<p class="issue-footer-nav__note">創刊号です</p>`;
  const nextLink = next
    ? `<a class="ods-button ods-button--secondary" href="${issueHref(1, next.json.date)}">次の号：第${esc(String(next.issueNo))}号（${esc(next.json.date)}）</a>`
    : `<a class="ods-button ods-button--secondary" href="${homeHref(1)}#backnumber">バックナンバー一覧へ戻る</a>`;

  const main = `    <section class="ods-hero ods-hero--has-note">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(1)}">← トップへ戻る</a>
          </p>
          <div class="site-hero-badges">
            <span class="ods-badge ods-badge--entry">
              <span class="ods-badge__dot" aria-hidden="true"></span>
              毎日更新
            </span>
            <span class="ods-badge ods-badge--beta">ベータ版</span>
            <span class="ods-badge ods-badge--label">第${esc(String(entry.issueNo))}号・${esc(entry.json.date)}</span>
          </div>
          <h1 class="ods-heading ods-heading--1">第${esc(String(entry.issueNo))}号（<span class="site-keep">${esc(entry.json.date)}</span>）${headingInline(issueTitle)}</h1>
          <p class="ods-hero__lead">${inlineHtml(entry.json.intro || description)}</p>
        </div>
        <aside class="ods-hero__note" aria-label="コード例についての但し書き">
          <p class="site-hero-note-title">コード例について</p>
          <p class="site-hero-note-text">${esc(CODE_NOTE)}</p>
        </aside>
      </div>
    </section>

    <div class="site-section">
      <div class="site-container site-container--reading">
        <nav class="site-toc" aria-label="この号の目次">
          <p class="site-toc__title">この号のカテゴリ（全${count}件）</p>
          <ul class="site-toc__list">
${toc}
          </ul>
        </nav>

${body}

        <nav class="issue-footer-nav" aria-label="号の移動">
          ${prevLink}
          ${nextLink}
        </nav>
      </div>
    </div>`;

  return wrapPage({
    title,
    description,
    canonical: absUrl(issuePath(entry.json.date)),
    depth: 1,
    current: "issue",
    latest: { date: latest.json.date, issueNo: latest.issueNo },
    main,
  });
}

export function renderBookmarksPage(latest) {
  const latestHref = issueHref(0, latest.json.date);
  const main = `    <section class="ods-hero site-hero--favorites">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(0)}">← トップへ戻る</a>
          </p>
          <h1 class="ods-heading ods-heading--1">お気に入り</h1>
          <p class="ods-hero__lead">
            号別ページでお気に入りに登録した記事を、あとから読み返せます。
          </p>
        </div>
      </div>
    </section>

    <div class="site-section">
      <div class="site-container site-container--reading">
        <p class="site-bookmarks-note">
          お気に入りの記事IDは、このブラウザの中だけ（localStorage）に残ります。ほかの端末やブラウザとは同期されません。
        </p>
        <div
          class="site-bookmarks"
          data-bookmarks-root
          data-articles-src="./data/articles.json"
          data-latest-href="${esc(latestHref)}"
        >
          <p class="site-bookmarks-status" data-bookmarks-status hidden></p>
          <noscript>
            <p class="site-bookmarks-status">お気に入りの表示には JavaScript が必要です。</p>
          </noscript>
          <div class="site-bookmarks-empty" data-bookmarks-empty hidden>
            <h2 class="ods-heading ods-heading--2">お気に入りはまだありません</h2>
            <p>号別ページの各記事にあるハートのボタンから、あとで読み返したい記事をお気に入りに追加できます。</p>
            <p>
              <a class="ods-button ods-button--primary" href="${esc(latestHref)}">最新号を読む</a>
            </p>
          </div>
          <ul class="site-bookmarks-list" data-bookmarks-list hidden></ul>
        </div>
      </div>
    </div>`;

  return wrapPage({
    title: `お気に入り｜${SITE_NAME}`,
    description:
      "このブラウザでお気に入りに登録した CSS・HTML Tips の記事一覧です。登録内容は端末内だけに残り、ほかの端末とは同期されません。",
    canonical: absUrl("/bookmarks.html"),
    depth: 0,
    current: "bookmarks",
    latest: { date: latest.json.date, issueNo: latest.issueNo },
    main,
  });
}

function countByCategory(articles) {
  const counts = new Map(CATEGORIES.map((c) => [c.id, 0]));
  for (const article of articles) {
    for (const id of article.categories ?? []) {
      if (counts.has(id)) counts.set(id, counts.get(id) + 1);
    }
  }
  return counts;
}

function renderArticleFilterChips(articles) {
  const counts = countByCategory(articles);
  const chips = [
    `            <button class="site-filter-chip" type="button" data-category-filter="" aria-pressed="true">すべて (${articles.length})</button>`,
    ...CATEGORIES.map(
      (c) =>
        `            <button class="site-filter-chip" type="button" data-category-filter="${esc(c.id)}" aria-pressed="false">${esc(c.label)} (${counts.get(c.id) ?? 0})</button>`
    ),
  ];
  return chips.join("\n");
}

function renderArticlesNoscriptList(articles) {
  return articles
    .map((article) => {
      const href = typeof article.url === "string" ? article.url : `./${article.date}/#tip-${article.number}`;
      const issue = article.issue != null ? `第${article.issue}号` : "";
      const meta = [article.date, issue].filter(Boolean).join(" ・ ");
      return `            <li>
              <article class="ods-card site-article-card">
                <p class="site-article-card__meta">${esc(meta)}</p>
                <h2 class="ods-heading ods-heading--3"><a class="ods-link" href="${esc(href)}">${headingInline(article.title ?? "")}</a></h2>
                <p class="site-article-card__summary">${inlineHtml(article.summary ?? "")}</p>
                ${renderCategoryTags(article.categories, 0)}
              </article>
            </li>`;
    })
    .join("\n");
}

export function renderArticlesPage(latest, articlesIndex) {
  const articles = Array.isArray(articlesIndex?.articles) ? articlesIndex.articles : [];
  const latestHref = issueHref(0, latest.json.date);
  const main = `    <section class="ods-hero site-hero--articles">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(0)}">← トップへ戻る</a>
          </p>
          <h1 class="ods-heading ods-heading--1">記事一覧</h1>
          <p class="ods-hero__lead">
            公開中の記事を、カテゴリで横断して探せます。号をまたいで同じテーマの Tips を読み返せます。
          </p>
        </div>
      </div>
    </section>

    <div class="site-section">
      <div class="site-container">
        <div
          class="site-articles"
          data-articles-root
          data-articles-src="./data/articles.json"
          data-latest-href="${esc(latestHref)}"
        >
          <div class="site-filter-bar" role="group" aria-label="カテゴリで絞り込む" data-articles-filters>
${renderArticleFilterChips(articles)}
          </div>
          <p class="site-articles-count" data-articles-count>${articles.length}件の記事</p>
          <p class="site-articles-status" data-articles-status hidden></p>
          <noscript>
            <p class="site-articles-status">カテゴリでの絞り込みには JavaScript が必要です。以下は公開中の記事一覧です。</p>
            <ul class="site-articles-list">
${renderArticlesNoscriptList(articles)}
            </ul>
          </noscript>
          <ul class="site-articles-list" data-articles-list hidden></ul>
        </div>
      </div>
    </div>`;

  return wrapPage({
    title: `記事一覧｜${SITE_NAME}`,
    description:
      "CSS・HTML Tips の公開中の記事を、カテゴリで横断して探せる一覧です。レイアウトやアクセシビリティなど、号をまたいで同じテーマの Tips を読み返せます。",
    canonical: absUrl("/articles.html"),
    depth: 0,
    current: "articles",
    latest: { date: latest.json.date, issueNo: latest.issueNo },
    main,
  });
}

export function renderAboutPage(latest, aboutMain) {
  return wrapPage({
    title: `このサイトについて｜${SITE_NAME}`,
    description:
      "CSS・HTML Tips の感謝メッセージ、編集方針、AI利用の説明、コード例の扱い、著作権・削除対応、問い合わせ窓口をまとめています。",
    canonical: absUrl("/about.html"),
    depth: 0,
    current: "about",
    latest: { date: latest.json.date, issueNo: latest.issueNo },
    main: aboutMain.replace(/\n$/, ""),
  });
}

export function renderSitemap(issuesOldestFirst, latestDate) {
  const urls = [
    { loc: absUrl("/"), lastmod: latestDate },
    { loc: absUrl("/articles.html"), lastmod: latestDate },
    { loc: absUrl("/about.html"), lastmod: latestDate },
    { loc: absUrl("/bookmarks.html"), lastmod: latestDate },
    ...issuesOldestFirst.map((x) => ({ loc: absUrl(issuePath(x.json.date)), lastmod: x.json.date })),
  ];
  const body = urls
    .map(
      (u) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${esc(u.lastmod)}</lastmod>
  </url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

export function renderRobots() {
  return `User-agent: *
Allow: /

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
}

export function renderPostsIndex(issuesNewestFirst) {
  const items = issuesNewestFirst
    .map(
      (x) =>
        `      <li><a href="./${esc(x.json.date)}.md">第${esc(String(x.issueNo))}号（${esc(x.json.date)}）</a> — <a href="../${esc(x.json.date)}/">号別ページ</a></li>`
    )
    .join("\n");
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Markdown アーカイブ｜${esc(SITE_NAME)}</title>
  <meta name="robots" content="noindex">
  <link rel="canonical" href="${esc(absUrl("/posts/"))}">
</head>
<body>
  <p><a href="../">トップへ戻る</a></p>
  <h1>Markdown アーカイブ</h1>
  <p>各号と同じ内容の Markdown です。通常の閲覧は号別ページをご利用ください。</p>
  <ul>
${items}
  </ul>
</body>
</html>
`;
}
