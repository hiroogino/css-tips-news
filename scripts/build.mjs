#!/usr/bin/env node
/**
 * data/YYYY-MM-DD.json および data/i18n/{en,zh-hans,ko}/YYYY-MM-DD.json を検証し、
 *   - data/index.json（号一覧：日付の新しい順）
 *   - data/articles.json・{lang}/data/articles.json（公開中の記事一覧：新しい号が先）
 *   - posts/YYYY-MM-DD.md（同じ内容の Markdown）
 *   - 日本語（ルート）と多言語（en / zh-hans / ko）の静的ページ
 *   - 開始日以降の日本語 Tips 個別ページ（tips/<記事ID>/index.html）
 *   - sitemap.xml（hreflang 付き）/ robots.txt
 * を生成する。毎朝 JSON を足した後にこれを実行する。
 *
 * 使い方: node scripts/build.mjs
 */
import { readdir, readFile, writeFile, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTICLE_ID_RE,
  DATE_RE,
  buildArticlesIndex,
  codeKind,
  validateArticleIdUniqueness,
  validateArticlesIndex,
  validateIssue,
  visibleSections,
} from "./lib/validate-issue.mjs";
import { collectVisibleTips, hasTipPage, loadTipPagesFrom } from "./lib/tip-pages.mjs";
import {
  DEFAULT_LANG,
  NON_DEFAULT_LANGS,
  buildLocalizedArticlesIndex,
  loadAndValidateTranslations,
  loadDict,
} from "./lib/i18n.mjs";
import {
  SITE_NAME,
  renderAboutPage,
  renderArticlesPage,
  renderBookmarksPage,
  renderIndexPage,
  renderIssuePage,
  renderPostsIndex,
  renderRobots,
  renderSitemap,
  renderTipPage,
  loadCloudflareWebAnalyticsToken,
  loadGoogleSiteVerification,
} from "./lib/pages.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");
const POSTS_DIR = path.join(ROOT, "posts");
const ABOUT_TEMPLATE = path.join(ROOT, "templates", "about-main.html");

function toMarkdown(issue, issueNo) {
  const lines = [`# ${issue.title ?? SITE_NAME}（${issue.date}）`, "", `第${issueNo}号`, ""];
  if (issue.intro) lines.push(issue.intro, "");
  for (const sec of visibleSections(issue)) {
    lines.push(`## ${sec.title}`, "");
    for (const it of sec.items) {
      lines.push(`### ${it.number}. ${it.title}`, "", it.summary, "");
      if (it.code) {
        const kind = codeKind(it.code);
        const lang = it.code.lang ?? "";
        if (kind === "quoted") {
          const attr = it.code.attribution?.trim();
          lines.push(attr ? `引用（${lang || "code"}）：${attr}` : `引用（${lang || "code"}）`, "");
        } else {
          lines.push(`例（${lang || "code"}）`, "");
        }
        lines.push("```" + lang, it.code.content.replace(/\n$/, ""), "```", "");
      }
      if (it.note) lines.push(it.note, "");
      if (it.links?.length) {
        const [main, ...extra] = it.links.map((l) => `[${l.label}](${l.url})`);
        lines.push(main + (extra.length ? `（${extra.join("、")}）` : ""), "");
      }
    }
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

async function removeStaleTipDirs(baseDir, keepIds) {
  let entries;
  try {
    entries = await readdir(baseDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || !ARTICLE_ID_RE.test(entry.name) || keepIds.has(entry.name)) continue;
    await rm(path.join(baseDir, entry.name), { recursive: true, force: true });
  }
}

async function removeStaleIssueDirs(baseDir, keepDates) {
  let entries;
  try {
    entries = await readdir(baseDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || !DATE_RE.test(entry.name) || keepDates.has(entry.name)) continue;
    const indexPath = path.join(baseDir, entry.name, "index.html");
    try {
      await stat(indexPath);
    } catch {
      continue;
    }
    await rm(path.join(baseDir, entry.name), { recursive: true, force: true });
  }
}

async function main() {
  loadCloudflareWebAnalyticsToken();
  loadGoogleSiteVerification();
  const files = (await readdir(DATA_DIR)).filter((f) => DATE_RE.test(f.replace(/\.json$/, "")) && f.endsWith(".json")).sort();
  if (files.length === 0) {
    console.error("data/YYYY-MM-DD.json が見つかりません");
    process.exit(1);
  }
  const issues = [];
  const errors = [];
  for (const f of files) {
    let json;
    try {
      json = JSON.parse(await readFile(path.join(DATA_DIR, f), "utf8"));
    } catch (e) {
      errors.push(`${f}: JSON として読めません: ${e.message}`);
      continue;
    }
    errors.push(...validateIssue(json, f, { matchFileName: true }));
    issues.push({ file: f, json });
  }
  errors.push(...validateArticleIdUniqueness(issues));
  if (errors.length) {
    console.error("検証エラー:\n" + errors.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }

  issues.sort((a, b) => a.json.date.localeCompare(b.json.date));
  const withNo = issues.map((x, i) => ({ ...x, issueNo: x.json.issue ?? i + 1 }));
  const latest = withNo[withNo.length - 1];
  const newestFirst = [...withNo].reverse();

  // 翻訳データ検証
  const { map: translationsMap, errors: i18nErrors } = loadAndValidateTranslations(withNo);
  if (i18nErrors.length) {
    console.error("翻訳データ検証エラー:\n" + i18nErrors.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }

  // 号ごとに公開済みの言語一覧を集計
  const availableLangsByDate = new Map();
  for (const x of withNo) {
    const langs = [DEFAULT_LANG];
    for (const lang of NON_DEFAULT_LANGS) {
      if (translationsMap.get(lang)?.has(x.json.date)) langs.push(lang);
    }
    availableLangsByDate.set(x.json.date, langs);
  }

  // Markdown アーカイブ（日本語）
  await mkdir(POSTS_DIR, { recursive: true });
  for (const x of withNo) {
    await writeFile(path.join(POSTS_DIR, `${x.json.date}.md`), toMarkdown(x.json, x.issueNo), "utf8");
  }
  await writeFile(path.join(POSTS_DIR, "index.html"), renderPostsIndex(newestFirst), "utf8");

  // data/index.json
  const index = {
    site_name: SITE_NAME,
    updated: latest.json.date,
    issues: newestFirst.map((x) => {
      const sections = visibleSections(x.json);
      return {
        date: x.json.date,
        issue: x.issueNo,
        file: x.file,
        item_count: sections.reduce((n, s) => n + s.items.length, 0),
        sections: sections.map((s) => s.title),
      };
    }),
  };
  await writeFile(path.join(DATA_DIR, "index.json"), JSON.stringify(index, null, 2) + "\n", "utf8");

  // data/articles.json（日本語）
  const articlesIndex = buildArticlesIndex(newestFirst);
  const articlesErrors = validateArticlesIndex(articlesIndex, newestFirst);
  if (articlesErrors.length) {
    console.error("検証エラー:\n" + articlesErrors.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }
  await writeFile(path.join(DATA_DIR, "articles.json"), JSON.stringify(articlesIndex, null, 2) + "\n", "utf8");

  // 日本語ページ（ルート）
  const aboutMainJa = await readFile(ABOUT_TEMPLATE, "utf8");
  await writeFile(path.join(ROOT, "index.html"), renderIndexPage(withNo, { lang: DEFAULT_LANG }), "utf8");
  await writeFile(path.join(ROOT, "articles.html"), renderArticlesPage(latest, articlesIndex, { lang: DEFAULT_LANG }), "utf8");
  await writeFile(path.join(ROOT, "about.html"), renderAboutPage(latest, aboutMainJa, { lang: DEFAULT_LANG }), "utf8");
  await writeFile(path.join(ROOT, "bookmarks.html"), renderBookmarksPage(latest, { lang: DEFAULT_LANG }), "utf8");

  const keepDatesJa = new Set(withNo.map((x) => x.json.date));
  for (const x of withNo) {
    const dir = path.join(ROOT, x.json.date);
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "index.html"),
      renderIssuePage(x, withNo, {
        lang: DEFAULT_LANG,
        availableLangs: availableLangsByDate.get(x.json.date),
      }),
      "utf8"
    );
  }
  await removeStaleIssueDirs(ROOT, keepDatesJa);

  // 日本語の Tips 個別ページ（開始日以降の号だけ）
  const tipFrom = loadTipPagesFrom();
  const allTips = collectVisibleTips(withNo);
  const keepTipIds = new Set();
  let tipPagesCount = 0;
  const tipsRoot = path.join(ROOT, "tips");
  await mkdir(tipsRoot, { recursive: true });
  for (const [index, item] of allTips.entries()) {
    if (!hasTipPage(item.date, tipFrom) || typeof item.id !== "string") continue;
    keepTipIds.add(item.id);
    const dir = path.join(tipsRoot, item.id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), renderTipPage(item, allTips, index, withNo, { from: tipFrom }), "utf8");
    tipPagesCount += 1;
  }
  await removeStaleTipDirs(tipsRoot, keepTipIds);

  // 多言語ページ（en / zh-hans / ko）
  let translatedPagesCount = 0;
  for (const lang of NON_DEFAULT_LANGS) {
    const dict = loadDict(lang);
    const translationsByDate = translationsMap.get(lang);
    const langRoot = path.join(ROOT, lang);
    const langDataDir = path.join(langRoot, "data");
    await mkdir(langDataDir, { recursive: true });

    const latestForLang = newestFirst.find((x) => translationsByDate?.has(x.json.date)) ?? latest;
    const localizedArticles = buildLocalizedArticlesIndex(newestFirst, lang, translationsByDate, dict);
    await writeFile(path.join(langDataDir, "articles.json"), JSON.stringify(localizedArticles, null, 2) + "\n", "utf8");

    const aboutTemplatePath = path.join(ROOT, "templates", "i18n", lang, "about-main.html");
    const aboutMain = await readFile(aboutTemplatePath, "utf8");

    await writeFile(
      path.join(langRoot, "index.html"),
      renderIndexPage(withNo, { lang, translationsByDate }),
      "utf8"
    );
    await writeFile(
      path.join(langRoot, "articles.html"),
      renderArticlesPage(latestForLang, localizedArticles, { lang }),
      "utf8"
    );
    await writeFile(
      path.join(langRoot, "about.html"),
      renderAboutPage(latestForLang, aboutMain, { lang }),
      "utf8"
    );
    await writeFile(
      path.join(langRoot, "bookmarks.html"),
      renderBookmarksPage(latestForLang, { lang }),
      "utf8"
    );

    const keepDatesLang = new Set();
    for (const x of withNo) {
      const tr = translationsByDate?.get(x.json.date);
      if (!tr) continue;
      keepDatesLang.add(x.json.date);
      const dir = path.join(langRoot, x.json.date);
      await mkdir(dir, { recursive: true });
      await writeFile(
        path.join(dir, "index.html"),
        renderIssuePage(x, withNo, {
          lang,
          translation: tr,
          translationsByDate,
          availableLangs: availableLangsByDate.get(x.json.date),
        }),
        "utf8"
      );
      translatedPagesCount += 1;
    }
    await removeStaleIssueDirs(langRoot, keepDatesLang);
  }

  const sitemapTips = allTips.filter((item) => hasTipPage(item.date, tipFrom));
  await writeFile(path.join(ROOT, "sitemap.xml"), renderSitemap(withNo, latest.json.date, translationsMap, sitemapTips), "utf8");
  await writeFile(path.join(ROOT, "robots.txt"), renderRobots(), "utf8");

  console.log(
    `OK: ${withNo.length} 号 / 個別ページ ${tipPagesCount}件 / 多言語（en・zh-hans・ko、翻訳済み号ページ計${translatedPagesCount}ページ）・data/index.json・data/articles.json・posts/*.md・静的HTML・sitemap.xml・robots.txt を更新しました（最新: ${index.updated}）`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
