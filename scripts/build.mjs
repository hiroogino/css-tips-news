#!/usr/bin/env node
/**
 * data/YYYY-MM-DD.json を検証し、
 *   - data/index.json（号一覧：日付の新しい順）
 *   - data/articles.json（公開中の記事一覧：新しい号が先）
 *   - posts/YYYY-MM-DD.md（同じ内容の Markdown）
 *   - index.html / articles.html / about.html / bookmarks.html / YYYY-MM-DD/index.html（H-9 の静的ページ）
 *   - sitemap.xml / robots.txt
 * を生成する。毎朝 JSON を足した後にこれを実行する。
 *
 * 使い方: node scripts/build.mjs
 */
import { readdir, readFile, writeFile, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DATE_RE,
  buildArticlesIndex,
  codeKind,
  validateArticleIdUniqueness,
  validateArticlesIndex,
  validateIssue,
  visibleSections,
} from "./lib/validate-issue.mjs";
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
  loadCloudflareWebAnalyticsToken,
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

async function removeStaleIssueDirs(keepDates) {
  const entries = await readdir(ROOT, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !DATE_RE.test(entry.name) || keepDates.has(entry.name)) continue;
    const indexPath = path.join(ROOT, entry.name, "index.html");
    try {
      await stat(indexPath);
    } catch {
      continue;
    }
    await rm(path.join(ROOT, entry.name), { recursive: true, force: true });
  }
}

async function main() {
  loadCloudflareWebAnalyticsToken();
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

  await mkdir(POSTS_DIR, { recursive: true });
  for (const x of withNo) {
    await writeFile(path.join(POSTS_DIR, `${x.json.date}.md`), toMarkdown(x.json, x.issueNo), "utf8");
  }
  await writeFile(path.join(POSTS_DIR, "index.html"), renderPostsIndex(newestFirst), "utf8");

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

  const articlesIndex = buildArticlesIndex(newestFirst);
  const articlesErrors = validateArticlesIndex(articlesIndex, newestFirst);
  if (articlesErrors.length) {
    console.error("検証エラー:\n" + articlesErrors.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }
  await writeFile(path.join(DATA_DIR, "articles.json"), JSON.stringify(articlesIndex, null, 2) + "\n", "utf8");

  const aboutMain = await readFile(ABOUT_TEMPLATE, "utf8");
  await writeFile(path.join(ROOT, "index.html"), renderIndexPage(withNo), "utf8");
  await writeFile(path.join(ROOT, "articles.html"), renderArticlesPage(latest, articlesIndex), "utf8");
  await writeFile(path.join(ROOT, "about.html"), renderAboutPage(latest, aboutMain), "utf8");
  await writeFile(path.join(ROOT, "bookmarks.html"), renderBookmarksPage(latest), "utf8");

  const keepDates = new Set(withNo.map((x) => x.json.date));
  for (const x of withNo) {
    const dir = path.join(ROOT, x.json.date);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), renderIssuePage(x, withNo), "utf8");
  }
  await removeStaleIssueDirs(keepDates);

  await writeFile(path.join(ROOT, "sitemap.xml"), renderSitemap(withNo, latest.json.date), "utf8");
  await writeFile(path.join(ROOT, "robots.txt"), renderRobots(), "utf8");

  console.log(
    `OK: ${withNo.length} 号 / data/index.json・data/articles.json・posts/*.md・静的HTML（articles.html・bookmarks.html を含む）・sitemap.xml・robots.txt を更新しました（最新: ${index.updated}）`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
