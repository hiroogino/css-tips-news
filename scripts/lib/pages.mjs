/**
 * H-9 確認案のページ骨格と、トップ・記事一覧・号別・お気に入り・このサイトについて の HTML を多言語（ja / en / zh-hans / ko）で組み立てる。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES } from "./categories.mjs";
import { codeKind, visibleSections } from "./validate-issue.mjs";
import { hasTipPage, relatedTips, schemaDateTime } from "./tip-pages.mjs";
import {
  DEFAULT_LANG,
  LANG_BY_ID,
  LANG_DEFS,
  applyTranslationToIssue,
  fmt,
  langPrefix,
  langUrlPrefix,
  loadDict,
  localizedCategoryLabel,
  sitePrefix,
} from "./i18n.mjs";
import {
  esc,
  firstSentence,
  headingInline,
  highlightCode,
  inlineHtml,
  langLabel,
  plainTextFromMarkdown,
} from "./markup.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ANALYTICS_PATH = path.join(ROOT, "config", "analytics.json");
const SITE_VERIFICATION_PATH = path.join(ROOT, "config", "site-verification.json");

export const SITE_NAME = "CSS・HTML Tips";
export const SITE_ORIGIN = "https://hiroogino.github.io/css-tips-news";
export const OPERATOR_NAME = "hiroZkZk";
export const COPYRIGHT = `© 2026 ${OPERATOR_NAME}`;
export const SHARE_ON_X_VIA = "hiroHTMLCSSzkzk";
export const OPERATOR_X_URL = `https://x.com/${SHARE_ON_X_VIA}`;

const BRAND_ICON = `<svg class="ods-header__icon" width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true" focusable="false">
  <rect x="0.75" y="0.75" width="28.5" height="28.5" rx="7.25" fill="var(--color-bg-icon)" stroke="var(--color-icon-brand)" stroke-width="1.5"></rect>
  <rect x="8.75" y="7.75" width="12.5" height="14.5" rx="1.25" fill="var(--color-bg-default)" stroke="var(--color-icon-brand)" stroke-width="1.5"></rect>
  <rect x="11" y="12" width="8" height="2" fill="var(--color-icon-brand)"></rect>
  <rect x="11" y="16" width="6" height="2" fill="var(--color-icon-brand)"></rect>
  <circle cx="21.5" cy="8.5" r="2.5" fill="var(--color-mark-dot)"></circle>
</svg>`;

const EXTERNAL_ICON = `<svg class="ods-icon ods-icon--16" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 5h5v5"></path><path d="M10 14L19 5"></path><path d="M19 13v6H5V5h6"></path></svg>`;

const X_SHARE_ICON = `<svg class="ods-icon ods-icon--16" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.727-8.835L1.254 2.25H8.08l4.253 5.622L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path></svg>`;

const CHEVRON_ICON = `<svg class="site-lang-switcher__chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"></path></svg>`;

const BOOKMARK_HEART_ICON = `<svg class="site-bookmark-toggle__icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="site-bookmark-toggle__heart" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

const BACK_TO_TOP_ICON = `<svg class="site-back-to-top__icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 19V5"></path><path d="m5 12 7-7 7 7"></path></svg>`;

export function absUrl(pathname) {
  const p = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (p === "/") return `${SITE_ORIGIN}/`;
  return `${SITE_ORIGIN}${p}`;
}

export function issuePath(date, lang = DEFAULT_LANG) {
  return `${langUrlPrefix(lang)}/${date}/`;
}

function pageAbsPath(pageType, lang, date = "", articleId = "") {
  const pref = langUrlPrefix(lang);
  if (pageType === "top") return pref ? `${pref}/` : "/";
  if (pageType === "articles") return `${pref}/articles.html`;
  if (pageType === "bookmarks") return `${pref}/bookmarks.html`;
  if (pageType === "about") return `${pref}/about.html`;
  if (pageType === "issue") return `${pref}/${date}/`;
  if (pageType === "tip") return `/tips/${articleId}/`;
  return pref ? `${pref}/` : "/";
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj).replaceAll("<", "\u003c");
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

export function loadGoogleSiteVerification() {
  let raw;
  try {
    raw = JSON.parse(readFileSync(SITE_VERIFICATION_PATH, "utf8"));
  } catch (e) {
    if (e && e.code === "ENOENT") return "";
    throw new Error(`config/site-verification.json を読めません: ${e.message}`);
  }
  const token = raw?.google;
  return typeof token === "string" ? token.trim() : "";
}

function renderGoogleSiteVerificationMeta() {
  const token = loadGoogleSiteVerification();
  if (!token) return "";
  return `<meta name="google-site-verification" content="${esc(token)}">`;
}

function issueHref(langDepth, date) {
  return `${langPrefix(langDepth)}${date}/`;
}

function jaIssueHref(siteDepth, date) {
  return `${sitePrefix(siteDepth)}${date}/`;
}

function homeHref(langDepth) {
  return `${langPrefix(langDepth)}index.html`;
}

function aboutHref(langDepth, hash = "") {
  return `${langPrefix(langDepth)}about.html${hash}`;
}

function bookmarksHref(langDepth) {
  return `${langPrefix(langDepth)}bookmarks.html`;
}

function articlesPageHref(langDepth, categoryId = "") {
  const base = `${langPrefix(langDepth)}articles.html`;
  if (!categoryId) return base;
  return `${base}?category=${encodeURIComponent(categoryId)}`;
}

function renderCategoryTags(categoryIds, langDepth, dict) {
  const ids = Array.isArray(categoryIds) ? categoryIds.filter((id) => typeof id === "string" && id) : [];
  if (ids.length === 0) return "";
  const tags = ids
    .map((id) => {
      const href = articlesPageHref(langDepth, id);
      return `<a class="site-category-tag" href="${esc(href)}">${esc(localizedCategoryLabel(dict, id))}</a>`;
    })
    .join("");
  return `<p class="site-category-tags">${tags}</p>`;
}

function shareOnXHref(lang, dict, { text = "", url = "" } = {}) {
  const params = new URLSearchParams({
    text: text || dict.shareText,
    url: url || absUrl(pageAbsPath("top", lang)),
    via: SHARE_ON_X_VIA,
  });
  return `https://x.com/intent/post?${params.toString()}`;
}

function renderAlternateLinks(availableLangs, pageType, date = "", articleId = "") {
  // 実在する言語版だけを出す。翻訳がない号は ja と x-default の自己参照のみ。
  // 存在しない翻訳 URL を alternate に載せると 404 になり、hreflang クラスタが壊れるため。
  if (!availableLangs || availableLangs.length === 0) return "";
  const lines = availableLangs.map((l) => {
    const def = LANG_BY_ID.get(l);
    return `  <link rel="alternate" hreflang="${esc(def.hreflang)}" href="${esc(absUrl(pageAbsPath(pageType, l, date, articleId)))}" />`;
  });
  lines.push(
    `  <link rel="alternate" hreflang="x-default" href="${esc(absUrl(pageAbsPath(pageType, DEFAULT_LANG, date, articleId)))}" />`
  );
  return lines.join("\n");
}

function publisherJsonLd() {
  return {
    "@type": "Organization",
    name: OPERATOR_NAME,
    url: OPERATOR_X_URL,
    logo: {
      "@type": "ImageObject",
      url: absUrl("/icon-512.png"),
    },
  };
}

function authorJsonLd() {
  return {
    "@type": "Organization",
    name: OPERATOR_NAME,
    url: OPERATOR_X_URL,
  };
}

function websiteJsonLd({ lang, canonical }) {
  const langDef = LANG_BY_ID.get(lang);
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: canonical,
    inLanguage: langDef.htmlLang,
    publisher: publisherJsonLd(),
  };
}

function blogPostingJsonLd({ lang, title, description, canonical, date }) {
  const langDef = LANG_BY_ID.get(lang);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description,
    datePublished: schemaDateTime(date),
    dateModified: schemaDateTime(date),
    inLanguage: langDef.htmlLang,
    url: canonical,
    mainEntityOfPage: canonical,
    image: absUrl("/assets/ogp.png"),
    author: authorJsonLd(),
    publisher: publisherJsonLd(),
  };
}

function collectionPageJsonLd({ lang, title, description, canonical }) {
  const langDef = LANG_BY_ID.get(lang);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonical,
    inLanguage: langDef.htmlLang,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: absUrl(pageAbsPath("top", lang)),
    },
  };
}

function renderJsonLd(obj) {
  if (!obj) return "";
  const json = JSON.stringify(obj, null, 2).replaceAll("<", "\\u003c");
  return `  <script type="application/ld+json">\n${json}\n  </script>`;
}

function renderOgLocaleAlternates(availableLangs, currentLang) {
  if (!availableLangs || availableLangs.length <= 1) return "";
  return availableLangs
    .filter((l) => l !== currentLang)
    .map((l) => `  <meta property="og:locale:alternate" content="${esc(LANG_BY_ID.get(l).ogLocale)}">`)
    .join("\n");
}

function renderExtraFontLink(lang) {
  if (lang === "zh-hans") {
    return `  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap">`;
  }
  if (lang === "ko") {
    return `  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap">`;
  }
  return "";
}

function renderHead({
  lang,
  dict,
  title,
  description,
  canonical,
  siteDepth,
  pageType,
  date = "",
  articleId = "",
  availableLangs,
  extraHead = "",
  jsonLd = null,
  ogType = "website",
  ogImageAlt = "",
}) {
  const langDef = LANG_BY_ID.get(lang);
  const base = sitePrefix(siteDepth);
  const image = absUrl("/assets/ogp.png");
  const alternates = renderAlternateLinks(availableLangs, pageType, date, articleId);
  const ogAlts = renderOgLocaleAlternates(availableLangs, lang);
  const extraFont = renderExtraFontLink(lang);
  const jsonLdTag = renderJsonLd(jsonLd);
  const imageAlt = ogImageAlt || dict.ogpAlt;

  return `<!DOCTYPE html>
<html lang="${esc(langDef.htmlLang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">
${alternates ? alternates + "\n" : ""}  <meta property="og:type" content="${esc(ogType)}">
  <meta property="og:site_name" content="${esc(dict.siteName)}">
  <meta property="og:locale" content="${esc(langDef.ogLocale)}">
${ogAlts ? ogAlts + "\n" : ""}  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(image)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(imageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(image)}">
  <meta name="twitter:image:alt" content="${esc(imageAlt)}">
  <meta name="color-scheme" content="light">
  <meta name="theme-color" content="#EDA318">
  <link rel="icon" type="image/svg+xml" href="${base}assets/favicon.svg">
  <link rel="icon" href="${base}favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="apple-touch-icon" href="${base}apple-touch-icon.png" sizes="180x180">
  <link rel="manifest" href="${base}site.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@200;400;500&family=Geist+Mono:wght@400;500&family=IBM+Plex+Sans+JP:wght@400;500;700&family=Noto+Serif+JP:wght@400;700&display=swap">
${extraFont ? extraFont + "\n" : ""}  <style>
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
${jsonLdTag ? jsonLdTag + "\n" : ""}  ${extraHead}
</head>`;
}

function switcherHref(siteDepth, targetLang, pageType, date, translatedLangsForIssue) {
  const rootBase = sitePrefix(siteDepth);
  const def = LANG_BY_ID.get(targetLang);
  const dirPart = def.dir ? `${def.dir}/` : "";
  if (pageType === "top") return `${rootBase}${dirPart}`;
  if (pageType === "articles") return `${rootBase}${dirPart}articles.html`;
  if (pageType === "bookmarks") return `${rootBase}${dirPart}bookmarks.html`;
  if (pageType === "about") return `${rootBase}${dirPart}about.html`;
  if (pageType === "issue") {
    if (translatedLangsForIssue && translatedLangsForIssue.includes(targetLang)) {
      return `${rootBase}${dirPart}${date}/`;
    }
    return `${rootBase}${dirPart}?untranslated=${encodeURIComponent(date)}`;
  }
  if (pageType === "tip") {
    if (targetLang === DEFAULT_LANG) return "./index.html";
    return `${rootBase}${dirPart}?untranslated=${encodeURIComponent(date)}`;
  }
  return `${rootBase}${dirPart}`;
}

function renderLanguageSwitcher({ lang, dict, siteDepth, pageType, date = "", availableLangs }) {
  const currentDef = LANG_BY_ID.get(lang);
  const options = LANG_DEFS.map((def) => {
    const isCurrent = def.id === lang;
    const href = switcherHref(siteDepth, def.id, pageType, date, availableLangs);
    const preserveQuery = pageType === "articles" ? ' data-preserve-query="1"' : "";
    const preserveHash = pageType === "issue" && availableLangs?.includes(def.id) ? ' data-preserve-hash="1"' : "";
    return `            <li><a class="site-lang-switcher__option${isCurrent ? " site-lang-switcher__option--current" : ""}" href="${esc(href)}" lang="${esc(def.htmlLang)}" hreflang="${esc(def.hreflang)}"${isCurrent ? ' aria-current="true"' : ""}${preserveQuery}${preserveHash}>${esc(def.nativeName)}</a></li>`;
  }).join("\n");

  return `      <details class="site-lang-switcher" data-lang-switcher>
        <summary class="site-lang-switcher__trigger" aria-label="${esc(dict.languageSwitcher.ariaLabel)}: ${esc(currentDef.nativeName)}">
          <span class="site-lang-switcher__label">${esc(currentDef.nativeName)}</span>
          ${CHEVRON_ICON}
        </summary>
        <ul class="site-lang-switcher__menu" aria-label="${esc(dict.languageSwitcher.menuLabel)}">
${options}
        </ul>
      </details>`;
}

function renderHeader({ lang, dict, siteDepth, langDepth, current, latest, date = "", availableLangs }) {
  const topCurrent = current === "top";
  const articlesCurrent = current === "articles";
  const aboutCurrent = current === "about";
  const bookmarksCurrent = current === "bookmarks";
  return `  <a class="site-skip-link" href="#main">${esc(dict.skipToMain)}</a>
  <header class="ods-header">
    <div class="ods-header__bar">
      <a class="ods-header__brand" href="${homeHref(langDepth)}">
        ${BRAND_ICON}
        <span class="ods-header__brand-name">${esc(dict.siteName)}</span>
      </a>
      <div class="ods-header__panel" id="ods-header-menu-media">
        <nav class="ods-header__nav" aria-label="${esc(dict.nav.ariaLabel)}">
          <ul class="ods-header__list">
          <li class="ods-header__item">
            <a class="ods-header__link${topCurrent ? " ods-header__link--current" : ""}" href="${homeHref(langDepth)}"${topCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">${esc(dict.nav.top)}</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${articlesCurrent ? " ods-header__link--current" : ""}" href="${articlesPageHref(langDepth)}"${articlesCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">${esc(dict.nav.articles)}</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link" href="${homeHref(langDepth)}#backnumber">
              <span class="ods-header__link-label">${esc(dict.nav.backNumbers)}</span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${bookmarksCurrent ? " ods-header__link--current" : ""}" href="${bookmarksHref(langDepth)}"${bookmarksCurrent ? ' aria-current="page"' : ""}>
              <span class="site-header-bookmarks-label">
                <span class="ods-header__link-label">${esc(dict.nav.bookmarks)}</span>
                <span class="site-bookmark-count" data-bookmark-count hidden></span>
              </span>
            </a>
          </li>
          <li class="ods-header__item">
            <a class="ods-header__link${aboutCurrent ? " ods-header__link--current" : ""}" href="${aboutHref(langDepth)}"${aboutCurrent ? ' aria-current="page"' : ""}>
              <span class="ods-header__link-label">${esc(dict.nav.about)}</span>
            </a>
          </li>
          </ul>
        </nav>
        <a class="ods-button ods-button--primary ods-header__action" href="${issueHref(langDepth, latest.date)}">${esc(dict.nav.latest)}</a>
      </div>
${renderLanguageSwitcher({ lang, dict, siteDepth, pageType: current, date, availableLangs })}
      <button
        class="ods-header__menu-button"
        type="button"
        aria-expanded="false"
        aria-controls="ods-header-menu-media"
        aria-label="${esc(dict.nav.menuOpen)}"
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

function renderBackToTop(dict) {
  const label = dict.js?.backToTopAria || "ページ上部へ戻る";
  return `  <button class="site-back-to-top" type="button" hidden inert data-back-to-top aria-label="${esc(label)}">
    ${BACK_TO_TOP_ICON}
  </button>`;
}

function renderFooter({ lang, dict, siteDepth, langDepth, latest, shareText = "", shareUrl = "" }) {
  const base = sitePrefix(siteDepth);
  const analytics = renderCloudflareWebAnalytics();
  return `  <footer class="ods-footer">
    <div class="ods-footer__inner">
      <div class="ods-footer__brand">
        <p class="ods-footer__name">${esc(dict.siteName)}</p>
        <p class="site-footer-thanks">
          ${esc(dict.footer.thanks)}<span class="site-footer-sep" aria-hidden="true">｜</span><a class="ods-link" href="${aboutHref(langDepth, "#contact")}">${esc(dict.footer.contactLink)}</a>
        </p>
      </div>
      <nav class="ods-footer__nav" aria-label="${esc(dict.footer.navAria)}">
        <ul class="ods-footer__list">
          <li class="ods-footer__item"><a class="ods-footer__link" href="${homeHref(langDepth)}">${esc(dict.nav.top)}</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${articlesPageHref(langDepth)}">${esc(dict.nav.articles)}</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${issueHref(langDepth, latest.date)}">${esc(fmt(dict.footer.latest, { n: latest.issueNo }))}</a></li>
          <li class="ods-footer__item"><a class="ods-footer__link" href="${aboutHref(langDepth)}">${esc(dict.nav.about)}</a></li>
        </ul>
        <a class="ods-button site-share-btn site-share-btn--ink" href="${esc(shareOnXHref(lang, dict, { text: shareText, url: shareUrl }))}" target="_blank" rel="noopener noreferrer">${X_SHARE_ICON}<span>${esc(dict.footer.shareOnX)}</span></a>
      </nav>
      <p class="ods-footer__copyright">${esc(COPYRIGHT)}</p>
    </div>
  </footer>
${renderBackToTop(dict)}
  <script type="application/json" id="site-i18n">${safeJsonForScript(dict.js)}</script>
  <script src="${base}site.js" defer></script>
${analytics ? `  ${analytics}\n` : ""}</body>
</html>
`;
}

function wrapPage({
  lang,
  dict,
  title,
  description,
  canonical,
  siteDepth,
  langDepth,
  current,
  latest,
  main,
  date = "",
  articleId = "",
  availableLangs,
  extraHead = "",
  jsonLd = null,
  ogType = "website",
  ogImageAlt = "",
  shareText = "",
  shareUrl = "",
}) {
  const plainDescription = plainTextFromMarkdown(description);
  const resolvedJsonLd = typeof jsonLd === "function" ? jsonLd(plainDescription) : jsonLd;
  return `${renderHead({
    lang,
    dict,
    title,
    description: plainDescription,
    canonical,
    siteDepth,
    pageType: current,
    date,
    articleId,
    availableLangs,
    extraHead,
    jsonLd: resolvedJsonLd,
    ogType,
    ogImageAlt,
  })}
<body data-product-type="media">
${renderHeader({ lang, dict, siteDepth, langDepth, current, latest, date, availableLangs })}
  <main id="main">
${main}
  </main>
${renderFooter({ lang, dict, siteDepth, langDepth, latest, shareText, shareUrl })}`;
}

function itemCount(issue) {
  return visibleSections(issue).reduce((n, s) => n + s.items.length, 0);
}

function cardMeta(item, dict) {
  const bits = [];
  if (item.code) bits.push(fmt(dict.top.cardCode, { lang: langLabel(item.code.lang) }));
  if (item.links?.length) bits.push(fmt(dict.top.cardSources, { count: item.links.length }));
  return bits.join(dict.top.metaSep);
}

function renderLatestCards(latestIssue, lang, dict) {
  const sections = visibleSections(latestIssue.json);
  const cards = [];
  for (const sec of sections) {
    for (const item of sec.items) {
      const categoryTags = renderCategoryTags(item.categories, 0, dict);
      cards.push(`          <li>
            <article class="ods-card site-latest-card">
              <a class="site-latest-card__main" href="${issueHref(0, latestIssue.json.date)}#tip-${item.number}">
                <span class="ods-badge ods-badge--label">${esc(sec.title)}</span>
                <h3 class="ods-card__title">${headingInline(item.title)}</h3>
                <p class="ods-card__body">${inlineHtml(firstSentence(item.summary, lang))}</p>
                <p class="ods-card__meta">${esc(cardMeta(item, dict))}</p>
              </a>
${categoryTags ? `              ${categoryTags}\n` : ""}            </article>
          </li>`);
    }
  }
  return cards.join("\n");
}

function renderBacknumber(issuesNewestFirst, lang, dict, translationsByDate, siteDepth) {
  return issuesNewestFirst
    .map((x, i) => {
      const tr = lang === DEFAULT_LANG ? null : translationsByDate?.get(x.json.date) ?? null;
      const isTranslated = lang === DEFAULT_LANG || Boolean(tr);
      const issueJson = tr ? applyTranslationToIssue(x.json, tr) : x.json;
      const isLatest = i === 0;
      const label = fmt(isLatest ? dict.top.issueLabelLatest : dict.top.issueLabel, { n: x.issueNo });
      const href = isTranslated ? issueHref(0, x.json.date) : jaIssueHref(siteDepth, x.json.date);
      const langAttrs = isTranslated ? "" : ' hreflang="ja" lang="ja"';
      const badge = isTranslated ? "" : ` <span class="site-lang-badge">${esc(dict.untranslated.badge)}</span>`;
      const sections = visibleSections(issueJson)
        .map((s) => s.title)
        .join(dict.top.sectionSep);
      const secLangAttr = isTranslated ? "" : ' lang="ja"';
      return `          <li class="ods-list__date-item">
            <time class="ods-list__date" datetime="${esc(x.json.date)}">${esc(x.json.date)}</time>
            <div class="archive-item__main">
              <div class="archive-item__head">
                <a class="ods-link archive-item__issue" href="${esc(href)}"${langAttrs}>${esc(label)}</a>${badge}
                <span class="archive-item__count">${esc(fmt(dict.top.itemCount, { count: itemCount(issueJson) }))}</span>
              </div>
              <p class="archive-item__sections"${secLangAttr}>${esc(sections)}</p>
            </div>
          </li>`;
    })
    .join("\n");
}

export function renderIndexPage(issuesOldestFirst, { lang = DEFAULT_LANG, translationsByDate = null } = {}) {
  const dict = loadDict(lang);
  const siteDepth = lang === DEFAULT_LANG ? 0 : 1;
  const issuesNewestFirst = [...issuesOldestFirst].reverse();
  const translatedNewest =
    lang === DEFAULT_LANG
      ? issuesNewestFirst[0]
      : issuesNewestFirst.find((x) => translationsByDate?.has(x.json.date)) ?? issuesNewestFirst[0];
  const latestTr = lang === DEFAULT_LANG ? null : translationsByDate?.get(translatedNewest.json.date) ?? null;
  const latestRendered = {
    ...translatedNewest,
    json: latestTr ? applyTranslationToIssue(translatedNewest.json, latestTr) : translatedNewest.json,
  };
  const count = itemCount(latestRendered.json);

  const translatedDates =
    lang === DEFAULT_LANG
      ? issuesOldestFirst.map((x) => x.json.date)
      : issuesOldestFirst.filter((x) => translationsByDate?.has(x.json.date)).map((x) => x.json.date);
  const allDates = issuesOldestFirst.map((x) => x.json.date);
  const jaRoot = sitePrefix(siteDepth);

  const googleVerification = lang === DEFAULT_LANG ? renderGoogleSiteVerificationMeta() : "";
  const extraHead = `${googleVerification ? googleVerification + "\n  " : ""}<script>
    (function () {
      var date = new URLSearchParams(location.search).get("date");
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      var translated = ${JSON.stringify(translatedDates)};
      if (translated.indexOf(date) !== -1) { location.replace("./" + date + "/"); return; }
      var all = ${JSON.stringify(allDates)};
      if (all.indexOf(date) !== -1) location.replace(${JSON.stringify(jaRoot)} + date + "/");
    })();
  </script>`;

  const title = `${dict.siteName} — ${dict.tagline}`;
  const description = dict.description;

  const main = `    <section class="ods-hero ods-hero--has-note site-hero--top">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <div class="site-hero-badges">
            <span class="ods-badge ods-badge--entry">
              <span class="ods-badge__dot" aria-hidden="true"></span>
              ${esc(dict.hero.badgeDaily)}
            </span>
            <span class="ods-badge ods-badge--beta">${esc(dict.hero.badgeBeta)}</span>
          </div>
          <h1 class="ods-hero__title">
            <span class="ods-hero__brace" aria-hidden="true">{</span>CSS・<wbr>HTML <wbr>Tips<span class="ods-hero__brace" aria-hidden="true">}</span>
          </h1>
          <p class="ods-hero__lead">
            ${esc(dict.hero.lead)}
          </p>
          <div class="ods-hero__actions">
            <a class="ods-button ods-button--primary" href="${issueHref(0, latestRendered.json.date)}">${esc(fmt(dict.hero.readIssue, { n: latestRendered.issueNo }))}</a>
            <a class="ods-button ods-button--secondary" href="#backnumber">${esc(dict.hero.viewBackNumbers)}</a>
          </div>
        </div>
        <aside class="ods-hero__note" aria-label="${esc(dict.codeNoteAria)}">
          <p class="site-hero-note-title">${esc(dict.codeNoteTitle)}</p>
          <p class="site-hero-note-text">${esc(dict.codeNote)}</p>
        </aside>
      </div>
    </section>

    <div class="site-untranslated-banner-wrap" data-untranslated-notice data-ja-root="${esc(jaRoot)}" hidden>
      <div class="site-container">
        <div class="site-untranslated-banner" role="status">
          <p class="site-untranslated-banner__text" data-untranslated-text></p>
          <div class="site-untranslated-banner__actions">
            <a class="ods-link" href="${esc(jaRoot)}" hreflang="ja" data-untranslated-link>${esc(dict.untranslated.bannerLink)}</a>
            <button class="site-untranslated-banner__close" type="button" data-untranslated-close aria-label="${esc(dict.untranslated.dismiss)}">${esc(dict.untranslated.dismiss)}</button>
          </div>
        </div>
      </div>
    </div>

    <section class="site-section" aria-labelledby="latest-heading">
      <div class="site-container">
        <div class="site-section__head">
          <h2 class="ods-heading ods-heading--2" id="latest-heading">${fmt(dict.top.latestHeading, { n: esc(String(latestRendered.issueNo)), date: esc(latestRendered.json.date) })}</h2>
          <p class="site-section__lead">${inlineHtml(latestRendered.json.intro || fmt(dict.top.latestFallbackLead, { count }))}</p>
        </div>
        <ul class="ods-card-list" style="--ods-card-list-columns: 2">
${renderLatestCards(latestRendered, lang, dict)}
        </ul>
        <div class="site-section__actions">
          <a class="ods-button ods-button--primary" href="${issueHref(0, latestRendered.json.date)}">${esc(fmt(dict.top.readLatestWithCode, { n: latestRendered.issueNo }))}</a>
        </div>
      </div>
    </section>

    <section class="site-section site-section--subtle" id="backnumber" aria-labelledby="backnumber-heading">
      <div class="site-container site-container--reading">
        <div class="site-section__head">
          <h2 class="ods-heading ods-heading--2" id="backnumber-heading">${esc(fmt(dict.top.backNumbersHeading, { total: issuesOldestFirst.length }))}</h2>
          <p class="site-section__lead">${esc(dict.top.backNumbersLead)}</p>
        </div>
        <ul class="ods-list ods-list--date">
${renderBacknumber(issuesNewestFirst, lang, dict, translationsByDate, siteDepth)}
        </ul>
      </div>
    </section>`;

  return wrapPage({
    lang,
    dict,
    title,
    description,
    canonical: absUrl(pageAbsPath("top", lang)),
    siteDepth,
    langDepth: 0,
    current: "top",
    latest: { date: latestRendered.json.date, issueNo: latestRendered.issueNo },
    availableLangs: LANG_DEFS.map((l) => l.id),
    main,
    extraHead,
    jsonLd: websiteJsonLd({ lang, canonical: absUrl(pageAbsPath("top", lang)) }),
  });
}

function renderNote(item, dict) {
  if (!item.note) return "";
  const caution = item.note_type === "caution";
  const label = caution ? dict.issue.noteCaution : dict.issue.noteInfo;
  return `            <div class="tip-note${caution ? " tip-note--caution" : ""}">
              <span class="tip-note__label">${esc(label)}</span>
              <p class="tip-note__text">${inlineHtml(item.note)}</p>
            </div>`;
}

function renderCode(item, dict) {
  if (!item.code) return "";
  const lang = langLabel(item.code.lang);
  const quoted = codeKind(item.code) === "quoted";
  const badge = quoted ? dict.issue.codeQuoted : dict.issue.codeExample;
  const copyAria = fmt(quoted ? dict.issue.copyAriaQuoted : dict.issue.copyAriaExample, { lang });
  const attr =
    quoted && typeof item.code.attribution === "string" && item.code.attribution.trim()
      ? `\n              <p class="tip-note__text">${esc(item.code.attribution.trim())}</p>`
      : "";
  return `            <figure class="ods-snippet">
              <figcaption class="ods-snippet__head">
                <div class="site-snippet-meta">
                  <p class="ods-snippet__title ods-snippet__title--lang">${esc(lang)}</p>
                  <span class="ods-badge ods-badge--example">${esc(badge)}</span>
                </div>
                <span class="ods-snippet__actions">
                  <span class="ods-snippet__status" role="status" aria-live="polite"></span>
                  <button class="ods-button ods-button--secondary" type="button" data-copy-snippet aria-label="${esc(copyAria)}">${esc(dict.issue.copy)}</button>
                </span>
              </figcaption>${attr}
              <pre class="ods-snippet__code" tabindex="0"><code>${highlightCode(item.code.lang, item.code.content)}</code></pre>
            </figure>`;
}

function renderSources(item, dict) {
  if (!item.links?.length) return "";
  const links = item.links
    .map(
      (l) =>
        `                <li><a class="ods-link site-external-link" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(l.label)}</span>${EXTERNAL_ICON}</a></li>`
    )
    .join("\n");
  return `            <div class="tip-sources">
              <p class="tip-sources__title">${esc(dict.issue.sourcesTitle)}</p>
              <ul class="tip-sources__list">
${links}
              </ul>
            </div>`;
}

function renderBookmarkToggle(item, dict) {
  if (typeof item.id !== "string" || !item.id) return "";
  return `              <button class="site-bookmark-toggle" type="button" data-bookmark-toggle="${esc(item.id)}" aria-pressed="false" aria-label="${esc(dict.bookmarks.add)}" title="${esc(dict.bookmarks.add)}">${BOOKMARK_HEART_ICON}</button>`;
}

function renderIssueItem(item, dict, tipHref = "") {
  const articleId = typeof item.id === "string" && item.id ? ` data-article-id="${esc(item.id)}"` : "";
  const bookmarkBtn = renderBookmarkToggle(item, dict);
  const categoryTags = renderCategoryTags(item.categories, 1, dict);
  const heading = headingInline(item.title);
  const headingHtml = tipHref ? `<a class="tp-title" href="${esc(tipHref)}">${heading}</a>` : heading;
  return `          <article class="ods-card tip-card" id="tip-${item.number}"${articleId}>
            <div class="tip-card__head">
              <h3 class="ods-heading ods-heading--3">${headingHtml}</h3>
${bookmarkBtn}
            </div>
            <p class="tip-card__summary">${inlineHtml(item.summary)}</p>
${[renderCode(item, dict), renderNote(item, dict), renderSources(item, dict)].filter(Boolean).join("\n")}
${categoryTags ? `            ${categoryTags}\n` : ""}          </article>`;
}

export function renderIssuePage(
  entry,
  issuesOldestFirst,
  { lang = DEFAULT_LANG, translation = null, translationsByDate = null, availableLangs = [DEFAULT_LANG] } = {}
) {
  const dict = loadDict(lang);
  const siteDepth = lang === DEFAULT_LANG ? 1 : 2;
  const issueJson = translation ? applyTranslationToIssue(entry.json, translation) : entry.json;

  const issuesNewestFirst = [...issuesOldestFirst].reverse();
  const latestForLang =
    lang === DEFAULT_LANG
      ? issuesNewestFirst[0]
      : issuesNewestFirst.find((x) => translationsByDate?.has(x.json.date)) ?? issuesNewestFirst[0];

  const idx = issuesOldestFirst.findIndex((x) => x.json.date === entry.json.date);
  const prev = idx > 0 ? issuesOldestFirst[idx - 1] : null;
  const next = idx < issuesOldestFirst.length - 1 ? issuesOldestFirst[idx + 1] : null;

  const sections = visibleSections(issueJson);
  const count = itemCount(issueJson);
  const issueTitle = issueJson.title || fmt(dict.issue.defaultTitle, { siteName: dict.siteName });
  const title = fmt(dict.issue.pageTitle, { n: entry.issueNo, date: entry.json.date, siteName: dict.siteName });
  const description =
    issueJson.intro ||
    fmt(dict.issue.defaultDescription, { date: entry.json.date, siteName: dict.siteName, n: entry.issueNo, count });

  const toc = sections
    .map(
      (sec, i) =>
        `            <li><a class="ods-link" href="#section-${i + 1}">${esc(fmt(dict.issue.tocItem, { title: sec.title, count: sec.items.length }))}</a></li>`
    )
    .join("\n");

  const linkTips = lang === DEFAULT_LANG && hasTipPage(entry.json.date);
  const body = sections
    .map((sec, i) => {
      const n = i + 1;
      return `        <section class="tip-section" id="section-${n}" aria-labelledby="section-heading-${n}">
          <h2 class="ods-heading ods-heading--2 tip-section__title" id="section-heading-${n}">${headingInline(sec.title)}</h2>
          <div class="tip-stack">
${sec.items.map((item) => renderIssueItem(item, dict, linkTips ? `../tips/${item.id}/` : "")).join("\n")}
          </div>
        </section>`;
    })
    .join("\n\n");

  const neighborLink = (target, template) => {
    const isTranslated = lang === DEFAULT_LANG || Boolean(translationsByDate?.has(target.json.date));
    const href = isTranslated ? issueHref(1, target.json.date) : jaIssueHref(siteDepth, target.json.date);
    const label = fmt(template, { n: target.issueNo, date: target.json.date });
    const suffix = isTranslated ? "" : ` (${dict.untranslated.badge})`;
    const langAttr = isTranslated ? "" : ' hreflang="ja"';
    return `<a class="ods-button ods-button--secondary" href="${esc(href)}"${langAttr}>${esc(label + suffix)}</a>`;
  };

  const prevLink = prev
    ? neighborLink(prev, dict.issue.prevIssue)
    : `<p class="issue-footer-nav__note">${esc(dict.issue.firstIssueNote)}</p>`;
  const nextLink = next
    ? neighborLink(next, dict.issue.nextIssue)
    : `<a class="ods-button ods-button--secondary" href="${homeHref(1)}#backnumber">${esc(dict.issue.backToBackNumbers)}</a>`;

  const main = `    <section class="ods-hero ods-hero--has-note">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(1)}">${esc(dict.nav.backToTop)}</a>
          </p>
          <div class="site-hero-badges">
            <span class="ods-badge ods-badge--label">${esc(fmt(dict.issue.badge, { n: entry.issueNo, date: entry.json.date }))}</span>
          </div>
          <h1 class="ods-heading ods-heading--1">${fmt(dict.issue.h1, { n: esc(String(entry.issueNo)), date: esc(entry.json.date), title: headingInline(issueTitle) })}</h1>
          <p class="ods-hero__lead">${inlineHtml(issueJson.intro || description)}</p>
        </div>
        <aside class="ods-hero__note" aria-label="${esc(dict.codeNoteAria)}">
          <p class="site-hero-note-title">${esc(dict.codeNoteTitle)}</p>
          <p class="site-hero-note-text">${esc(dict.codeNote)}</p>
        </aside>
      </div>
    </section>

    <div class="site-section">
      <div class="site-container site-container--reading">
        <nav class="site-toc" aria-label="${esc(dict.issue.tocAria)}">
          <p class="site-toc__title">${esc(fmt(dict.issue.tocTitle, { count }))}</p>
          <ul class="site-toc__list">
${toc}
          </ul>
        </nav>

${body}

        <nav class="issue-footer-nav" aria-label="${esc(dict.issue.footerNavAria)}">
          ${prevLink}
          ${nextLink}
        </nav>
      </div>
    </div>`;

  return wrapPage({
    lang,
    dict,
    title,
    description,
    canonical: absUrl(pageAbsPath("issue", lang, entry.json.date)),
    siteDepth,
    langDepth: 1,
    current: "issue",
    date: entry.json.date,
    availableLangs,
    latest: { date: latestForLang.json.date, issueNo: latestForLang.issueNo },
    main,
    jsonLd: (plainDescription) =>
      blogPostingJsonLd({
        lang,
        title,
        description: plainDescription,
        canonical: absUrl(pageAbsPath("issue", lang, entry.json.date)),
        date: entry.json.date,
      }),
  });
}

export function renderBookmarksPage(latestForLang, { lang = DEFAULT_LANG } = {}) {
  const dict = loadDict(lang);
  const siteDepth = lang === DEFAULT_LANG ? 0 : 1;
  const latestHref = issueHref(0, latestForLang.json.date);
  const main = `    <section class="ods-hero site-hero--favorites">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(0)}">${esc(dict.nav.backToTop)}</a>
          </p>
          <h1 class="ods-heading ods-heading--1">${esc(dict.bookmarks.heading)}</h1>
          <p class="ods-hero__lead">
            ${esc(dict.bookmarks.lead)}
          </p>
        </div>
      </div>
    </section>

    <div class="site-section">
      <div class="site-container site-container--reading">
        <p class="site-bookmarks-note">
          ${esc(dict.bookmarks.note)}
        </p>
        <div
          class="site-bookmarks"
          data-bookmarks-root
          data-articles-src="./data/articles.json"
          data-latest-href="${esc(latestHref)}"
        >
          <p class="site-bookmarks-status" data-bookmarks-status hidden></p>
          <noscript>
            <p class="site-bookmarks-status">${esc(dict.bookmarks.noscript)}</p>
          </noscript>
          <div class="site-bookmarks-empty" data-bookmarks-empty hidden>
            <h2 class="ods-heading ods-heading--2">${esc(dict.bookmarks.emptyHeading)}</h2>
            <p>${esc(dict.bookmarks.emptyBody)}</p>
            <p>
              <a class="ods-button ods-button--primary" href="${esc(latestHref)}">${esc(dict.bookmarks.readLatest)}</a>
            </p>
          </div>
          <ul class="site-bookmarks-list" data-bookmarks-list hidden></ul>
        </div>
      </div>
    </div>`;

  return wrapPage({
    lang,
    dict,
    title: fmt(dict.bookmarks.pageTitle, { siteName: dict.siteName }),
    description: dict.bookmarks.description,
    canonical: absUrl(pageAbsPath("bookmarks", lang)),
    siteDepth,
    langDepth: 0,
    current: "bookmarks",
    availableLangs: LANG_DEFS.map((l) => l.id),
    latest: { date: latestForLang.json.date, issueNo: latestForLang.issueNo },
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

function renderArticleFilterChips(articles, dict) {
  const counts = countByCategory(articles);
  const chips = [
    `            <button class="site-filter-chip" type="button" data-category-filter="" aria-pressed="true">${esc(dict.articles.all)} (${articles.length})</button>`,
    ...CATEGORIES.map(
      (c) =>
        `            <button class="site-filter-chip" type="button" data-category-filter="${esc(c.id)}" aria-pressed="false">${esc(localizedCategoryLabel(dict, c.id))} (${counts.get(c.id) ?? 0})</button>`
    ),
  ];
  return chips.join("\n");
}

function articleHasTipPage(article) {
  return typeof article?.url === "string" && article.url.startsWith("./tips/");
}

function renderArticlesNoscriptList(articles, dict) {
  return articles
    .map((article) => {
      const href = typeof article.url === "string" ? article.url : `./${article.date}/#tip-${article.number}`;
      const issue = article.issue != null ? fmt(dict.articles.issueShort, { n: article.issue }) : "";
      const untranslated = article.translated === false;
      const badge = untranslated ? ` <span class="site-lang-badge">${esc(dict.untranslated.badge)}</span>` : "";
      const langAttr = untranslated ? ' lang="ja"' : "";
      const linkLangAttr = untranslated ? ' hreflang="ja" lang="ja"' : "";
      const issueHref = `./${article.date}/#tip-${article.number}`;
      const meta =
        articleHasTipPage(article) && article.date && issue
          ? `${esc(article.date)}${esc(dict.top.metaSep)}<a class="ods-link tp-issue-link" href="${esc(issueHref)}">${esc(issue)}</a>`
          : esc([article.date, issue].filter(Boolean).join(dict.top.metaSep));
      return `            <li>
              <article class="ods-card site-article-card">
                <p class="site-article-card__meta">${meta}${badge}</p>
                <h2 class="ods-heading ods-heading--3"><a class="ods-link" href="${esc(href)}"${linkLangAttr}>${headingInline(article.title ?? "")}</a></h2>
                <p class="site-article-card__summary"${langAttr}>${inlineHtml(article.summary ?? "")}</p>
                ${renderCategoryTags(article.categories, 0, dict)}
              </article>
            </li>`;
    })
    .join("\n");
}

export function renderArticlesPage(latestForLang, articlesIndex, { lang = DEFAULT_LANG } = {}) {
  const dict = loadDict(lang);
  const siteDepth = lang === DEFAULT_LANG ? 0 : 1;
  const articles = Array.isArray(articlesIndex?.articles) ? articlesIndex.articles : [];
  const latestHref = issueHref(0, latestForLang.json.date);
  const main = `    <section class="ods-hero site-hero--articles">
      <div class="ods-hero__inner">
        <div class="ods-hero__copy">
          <p class="site-hero-back">
            <a class="ods-link" href="${homeHref(0)}">${esc(dict.nav.backToTop)}</a>
          </p>
          <h1 class="ods-heading ods-heading--1">${esc(dict.articles.heading)}</h1>
          <p class="ods-hero__lead">
            ${esc(dict.articles.lead)}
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
          <form class="site-articles-search" role="search" data-articles-search hidden>
            <label class="site-sr-only" for="articles-search">${esc(dict.articles.searchLabel)}</label>
            <div class="site-articles-search__field">
              <input
                class="site-articles-search__input"
                id="articles-search"
                type="search"
                name="q"
                autocomplete="off"
                enterkeyhint="search"
                placeholder="${esc(dict.articles.searchPlaceholder)}"
                data-articles-search-input
              >
              <button
                class="site-articles-search__clear"
                type="button"
                hidden
                data-articles-search-clear
                aria-label="${esc(dict.articles.searchClear)}"
              ><span aria-hidden="true">×</span></button>
            </div>
          </form>
          <div class="site-filter-bar" role="group" aria-label="${esc(dict.articles.filterAria)}" data-articles-filters>
${renderArticleFilterChips(articles, dict)}
          </div>
          <p class="site-articles-count" data-articles-count aria-live="polite">${esc(fmt(dict.articles.count, { count: articles.length }))}</p>
          <p class="site-articles-status" data-articles-status hidden></p>
          <div class="site-articles-empty" data-articles-empty hidden>
            <p data-articles-empty-message>${esc(dict.articles.emptySearch)}</p>
            <button class="ods-button ods-button--secondary" type="button" data-articles-empty-clear>${esc(dict.articles.clearFilters)}</button>
          </div>
          <noscript>
            <p class="site-articles-status">${esc(dict.articles.noscript)}</p>
            <ul class="site-articles-list">
${renderArticlesNoscriptList(articles, dict)}
            </ul>
          </noscript>
          <ul class="site-articles-list" data-articles-list hidden></ul>
          <div class="site-articles-load-more-wrap" data-articles-load-more-wrap hidden>
            <button class="ods-button ods-button--secondary site-articles-load-more" type="button" data-articles-load-more hidden></button>
          </div>
        </div>
      </div>
    </div>`;

  return wrapPage({
    lang,
    dict,
    title: fmt(dict.articles.pageTitle, { siteName: dict.siteName }),
    description: dict.articles.description,
    canonical: absUrl(pageAbsPath("articles", lang)),
    siteDepth,
    langDepth: 0,
    current: "articles",
    availableLangs: LANG_DEFS.map((l) => l.id),
    latest: { date: latestForLang.json.date, issueNo: latestForLang.issueNo },
    main,
    jsonLd: (plainDescription) =>
      collectionPageJsonLd({
        lang,
        title: fmt(dict.articles.pageTitle, { siteName: dict.siteName }),
        description: plainDescription,
        canonical: absUrl(pageAbsPath("articles", lang)),
      }),
  });
}

export function renderAboutPage(latestForLang, aboutMain, { lang = DEFAULT_LANG } = {}) {
  const dict = loadDict(lang);
  const siteDepth = lang === DEFAULT_LANG ? 0 : 1;
  return wrapPage({
    lang,
    dict,
    title: fmt(dict.about.pageTitle, { siteName: dict.siteName }),
    description: dict.about.description,
    canonical: absUrl(pageAbsPath("about", lang)),
    siteDepth,
    langDepth: 0,
    current: "about",
    availableLangs: LANG_DEFS.map((l) => l.id),
    latest: { date: latestForLang.json.date, issueNo: latestForLang.issueNo },
    main: aboutMain.replace(/\n$/, ""),
  });
}

function tipArticleHref(item, prefix, from) {
  if (hasTipPage(item.date, from)) return `${prefix}tips/${item.id}/`;
  return `${prefix}${item.date}/#tip-${item.number}`;
}

function tipTitleLink(item, prefix, from, rel = "") {
  const relAttr = rel ? ` rel="${esc(rel)}"` : "";
  return `<a class="tp-title"${relAttr} href="${esc(tipArticleHref(item, prefix, from))}">${headingInline(item.title)}</a>`;
}

function tipPageJsonLd({ title, description, canonical, date, issueNo, issueCanonical }) {
  const iso = schemaDateTime(date);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        headline: title,
        description,
        inLanguage: "ja",
        datePublished: iso,
        dateModified: iso,
        mainEntityOfPage: canonical,
        url: canonical,
        image: absUrl("/assets/ogp.png"),
        author: authorJsonLd(),
        publisher: publisherJsonLd(),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "トップ", item: absUrl("/") },
          { "@type": "ListItem", position: 2, name: `第${issueNo}号`, item: issueCanonical },
          { "@type": "ListItem", position: 3, name: title, item: canonical },
        ],
      },
    ],
  };
}

export function renderTipPage(item, allTips, index, issuesOldestFirst, { from } = {}) {
  const dict = loadDict(DEFAULT_LANG);
  const prefix = "../../";
  const latest = issuesOldestFirst[issuesOldestFirst.length - 1];
  const canonical = absUrl(`/tips/${item.id}/`);
  const issueCanonical = absUrl(`/${item.date}/`);
  const plainTitle = plainTextFromMarkdown(item.title);
  const title = `${plainTitle}｜${dict.siteName}`;
  const description = plainTextFromMarkdown(item.summary);
  const quoted = item.code ? codeKind(item.code) === "quoted" : false;

  let code = "";
  if (item.code) {
    const lang = langLabel(item.code.lang);
    const badge = quoted ? dict.issue.codeQuoted : dict.issue.codeExample;
    const copyAria = fmt(quoted ? dict.issue.copyAriaQuoted : dict.issue.copyAriaExample, { lang });
    const attr =
      quoted && typeof item.code.attribution === "string" && item.code.attribution.trim()
        ? `<p class="tip-note__text">${esc(item.code.attribution.trim())}</p>`
        : "";
    code = `<div class="tp-code"><figure class="ods-snippet"><figcaption class="ods-snippet__head"><div class="site-snippet-meta"><p class="ods-snippet__title ods-snippet__title--lang">${esc(lang)}</p><span class="ods-badge ods-badge--example">${esc(badge)}</span></div><span class="ods-snippet__actions"><span class="ods-snippet__status" role="status" aria-live="polite"></span><button class="ods-button ods-button--secondary" type="button" data-copy-snippet aria-label="${esc(copyAria)}">${esc(dict.issue.copy)}</button></span></figcaption>${attr}<pre class="ods-snippet__code" tabindex="0"><code>${highlightCode(item.code.lang, item.code.content)}</code></pre></figure>${quoted ? "" : `<p class="site-hero-note-text">${esc(dict.codeNote)}</p>`}</div>`;
  }

  const caution = item.note_type === "caution";
  const note = item.note
    ? `<div class="tip-note${caution ? " tip-note--caution" : ""}"><span class="tip-note__label">${esc(caution ? dict.issue.noteCaution : dict.issue.noteInfo)}</span><p class="tip-note__text">${inlineHtml(item.note)}</p></div>`
    : "";
  const sources = item.links?.length
    ? `<section class="tip-sources" aria-labelledby="sources-heading"><h2 class="tip-sources__title" id="sources-heading">${esc(dict.issue.sourcesTitle)}</h2><ul class="tip-sources__list">${item.links
        .map(
          (l) =>
            `<li><a class="ods-link site-external-link" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(l.label)}</span>${EXTERNAL_ICON}</a></li>`
        )
        .join("")}</ul></section>`
    : "";
  const tags = (item.categories ?? []).length
    ? `<p class="site-category-tags">${item.categories
        .map(
          (c) =>
            `<a class="site-category-tag" href="${esc(`${prefix}articles.html?category=${encodeURIComponent(c)}`)}">${esc(localizedCategoryLabel(dict, c))}</a>`
        )
        .join("")}</p>`
    : "";

  const same = allTips.filter((o) => o.date === item.date && o.id !== item.id);
  const related = relatedTips(item, allTips);
  const sameHtml = same.length
    ? `<section class="tp-section" aria-labelledby="same-heading"><h2 class="ods-heading ods-heading--3" id="same-heading">第${item.issue}号のほかのTips</h2><ul class="tp-list">${same
        .map((o) => `<li><h3 class="ods-heading ods-heading--4">${tipTitleLink(o, prefix, from)}</h3></li>`)
        .join("")}</ul></section>`
    : "";
  const relatedHtml = related.length
    ? `<section class="tp-section" aria-labelledby="related-heading"><h2 class="ods-heading ods-heading--3" id="related-heading">同じカテゴリのほかのTips</h2><ul class="tp-list">${related
        .map(
          (o) =>
            `<li><h3 class="ods-heading ods-heading--4">${tipTitleLink(o, prefix, from)}</h3><span class="tp-list-meta">第${o.issue}号・${esc(o.date)}</span></li>`
        )
        .join("")}</ul></section>`
    : "";

  const neighbor = (o, label, cls, rel) =>
    o
      ? `<div class="tp-neighbor ${cls}"><span class="tp-list-meta">${label}${
          o.date !== item.date ? `<span class="tp-neighbor-issue">／第${o.issue}号</span>` : ""
        }</span>${tipTitleLink(o, prefix, from, rel)}</div>`
      : "";

  const bookmarkBtn = renderBookmarkToggle(item, dict).trim();
  const main = `<div class="site-section">
<div class="site-container site-container--reading">
<nav class="tp-breadcrumb" aria-label="現在地"><ol>
<li><a class="ods-link" href="${prefix}index.html">トップ</a></li>
<li><a class="ods-link" href="${prefix}${item.date}/">第${item.issue}号</a></li>
<li aria-current="page">記事</li>
</ol></nav>
<article class="tp-article" data-article-id="${esc(item.id)}">
<div class="tp-heading">
<div class="tip-card__head"><h1 class="ods-heading ods-heading--2">${headingInline(item.title)}</h1>${bookmarkBtn}</div>
<div class="tp-meta"><p class="tp-date"><time datetime="${esc(item.date)}">${esc(item.date)}</time> 掲載</p>${tags}</div>
</div>
<p class="tip-card__summary">${inlineHtml(item.summary)}</p>
${[code, note, sources].filter(Boolean).join("\n")}
<p class="tp-back"><a class="ods-link" href="${prefix}${item.date}/#tip-${item.number}">← 第${item.issue}号に戻る</a></p>
</article>
${sameHtml || relatedHtml ? `<div class="tp-more">${sameHtml}${relatedHtml}</div>` : ""}
<nav class="issue-footer-nav tp-neighbors" aria-label="前後のTips">
${neighbor(allTips[index - 1], "前の記事", "tp-neighbor--prev", "prev")}
${neighbor(allTips[index + 1], "次の記事", "tp-neighbor--next", "next")}
</nav>
</div>
</div>`;

  return wrapPage({
    lang: DEFAULT_LANG,
    dict,
    title,
    description,
    canonical,
    siteDepth: 2,
    langDepth: 2,
    current: "tip",
    date: item.date,
    articleId: item.id,
    availableLangs: [DEFAULT_LANG],
    latest: { date: latest.json.date, issueNo: latest.issueNo },
    main,
    ogType: "article",
    ogImageAlt: dict.siteName,
    shareText: plainTitle,
    shareUrl: canonical,
    jsonLd: (plainDescription) =>
      tipPageJsonLd({
        title: plainTitle,
        description: plainDescription,
        canonical,
        date: item.date,
        issueNo: item.issue,
        issueCanonical,
      }),
  });
}

export function renderSitemap(issuesOldestFirst, latestDate, translationsMap = null, tipPages = []) {
  const allLangs = LANG_DEFS.map((l) => l.id);
  const entries = [];

  const pushGroup = (pageType, lastmod, langs, date = "") => {
    const alts =
      langs.length > 0
        ? [
            ...langs.map((l) => ({
              hreflang: LANG_BY_ID.get(l).hreflang,
              href: absUrl(pageAbsPath(pageType, l, date)),
            })),
            { hreflang: "x-default", href: absUrl(pageAbsPath(pageType, DEFAULT_LANG, date)) },
          ]
        : [];
    for (const l of langs) {
      entries.push({
        loc: absUrl(pageAbsPath(pageType, l, date)),
        lastmod,
        alts,
      });
    }
  };

  pushGroup("top", latestDate, allLangs);
  pushGroup("articles", latestDate, allLangs);
  pushGroup("about", latestDate, allLangs);
  pushGroup("bookmarks", latestDate, allLangs);

  for (const x of issuesOldestFirst) {
    const date = x.json.date;
    const langs = [DEFAULT_LANG];
    if (translationsMap) {
      for (const l of allLangs) {
        if (l !== DEFAULT_LANG && translationsMap.get(l)?.has(date)) langs.push(l);
      }
    }
    pushGroup("issue", date, langs, date);
  }

  for (const tip of tipPages) {
    const loc = absUrl(`/tips/${tip.id}/`);
    entries.push({
      loc,
      lastmod: tip.date,
      alts: [
        { hreflang: "ja", href: loc },
        { hreflang: "x-default", href: loc },
      ],
    });
  }

  const body = entries
    .map((u) => {
      const altLines = u.alts
        .map((a) => `    <xhtml:link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}" />`)
        .join("\n");
      return `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${esc(u.lastmod)}</lastmod>${altLines ? "\n" + altLines : ""}
  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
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
