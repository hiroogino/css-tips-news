#!/usr/bin/env node
/**
 * 公開前の機械チェック。
 *
 * 使い方:
 *   node scripts/check.mjs <json-path>
 *   node scripts/check.mjs data/2026-12-20.json --offline
 *
 * 検証内容:
 *   - JSON 構文とスキーマ（build.mjs と共通。記事 categories は1〜3件の定義済みID）
 *   - 全 links[].url の HTTP 存在確認（--offline で省略）
 *   - 既存号との URL / X ポスト ID の重複
 *   - 記事 ID（YYYY-MM-DD-NN）の形式・日付番号との一致・全号での一意性
 *   - data/articles.json の記事 ID 一意性と hidden 記事が含まれていないこと
 *   - config/exclude.json との照合
 *   - intro に「ホームタイムライン」が含まれていないこと
 *
 * エラーがあれば終了コード 1。
 */
import { readdir, readFile } from "node:fs/promises";
import { loadAndValidateTranslations } from "./lib/i18n.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DATE_RE,
  collectIssueArticles,
  validateArticleIdUniqueness,
  validateArticlesIndex,
  validateIssue,
} from "./lib/validate-issue.mjs";
import {
  DEFAULT_TIMEOUT_MS,
  checkHttp,
  checkXPostPublic,
  collectIssueLinks,
  extractXAccount,
  extractXPost,
  isTcoUrl,
  mapPool,
  normalizeUrl,
} from "./lib/links.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");
const EXCLUDE_PATH = path.join(ROOT, "config", "exclude.json");

function usage() {
  console.log(`使い方: node scripts/check.mjs <json-path> [--offline] [--timeout=ミリ秒]

  <json-path>     検査する1号分の JSON
  --offline       ネットワーク確認（HTTP / t.co 展開 / X の公開状態）を省略する
  --timeout=N     1件あたりの待ち時間。省略時は ${DEFAULT_TIMEOUT_MS} ミリ秒
`);
}

function parseArgs(argv) {
  const opts = { offline: false, timeoutMs: DEFAULT_TIMEOUT_MS, jsonPath: null, help: false };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--offline") opts.offline = true;
    else if (arg.startsWith("--timeout=")) {
      const n = Number(arg.slice("--timeout=".length));
      if (!Number.isFinite(n) || n <= 0) throw new Error("--timeout は正の数にしてください");
      opts.timeoutMs = n;
    } else if (arg.startsWith("-")) {
      throw new Error(`不明なオプションです: ${arg}`);
    } else if (!opts.jsonPath) opts.jsonPath = arg;
    else throw new Error(`余分な引数です: ${arg}`);
  }
  return opts;
}

function printSection(title) {
  console.log(`\n## ${title}`);
}

function mark(ok) {
  return ok ? "OK" : "NG";
}

async function loadExclude() {
  let raw;
  try {
    raw = await readFile(EXCLUDE_PATH, "utf8");
  } catch (e) {
    throw new Error(`config/exclude.json を読めません: ${e.message}`);
  }
  let json;
  try {
    json = JSON.parse(raw);
  } catch (e) {
    throw new Error(`config/exclude.json が JSON として読めません: ${e.message}`);
  }
  const accounts = Array.isArray(json.accounts) ? json.accounts.map((s) => String(s).replace(/^@/, "").toLowerCase()) : null;
  const urls = Array.isArray(json.urls) ? json.urls.map((s) => String(s)) : null;
  const postIds = Array.isArray(json.post_ids) ? json.post_ids.map((s) => String(s)) : null;
  if (!accounts || !urls || !postIds) {
    throw new Error("config/exclude.json には accounts / urls / post_ids の配列が必要です");
  }
  return {
    accounts: new Set(accounts),
    urls: new Set(urls.map((u) => normalizeUrl(u))),
    postIds: new Set(postIds),
  };
}

async function loadExistingIssues(targetPath, targetDate) {
  const files = (await readdir(DATA_DIR)).filter((f) => DATE_RE.test(f.replace(/\.json$/, "")) && f.endsWith(".json"));
  const issues = [];
  for (const f of files) {
    const full = path.join(DATA_DIR, f);
    if (path.resolve(full) === path.resolve(targetPath)) continue;
    let json;
    try {
      json = JSON.parse(await readFile(full, "utf8"));
    } catch {
      continue;
    }
    if (targetDate && json.date === targetDate) continue;
    issues.push({ file: f, json });
  }
  return issues;
}

async function loadAllIssueFiles() {
  const files = (await readdir(DATA_DIR)).filter((f) => DATE_RE.test(f.replace(/\.json$/, "")) && f.endsWith(".json")).sort();
  const issues = [];
  for (const f of files) {
    let json;
    try {
      json = JSON.parse(await readFile(path.join(DATA_DIR, f), "utf8"));
    } catch {
      continue;
    }
    issues.push({ file: f, json });
  }
  return issues;
}

function withIssueNumbers(issuesOldestFirst) {
  return issuesOldestFirst.map((x, i) => ({ ...x, issueNo: x.json.issue ?? i + 1 }));
}

function indexExisting(issues) {
  const urls = new Map();
  const postIds = new Map();
  for (const { file, json } of issues) {
    for (const row of collectIssueLinks(json, file)) {
      const key = normalizeUrl(row.url);
      if (!urls.has(key)) urls.set(key, []);
      urls.get(key).push(row);
      const post = extractXPost(row.url);
      if (post) {
        if (!postIds.has(post.postId)) postIds.set(post.postId, []);
        postIds.get(post.postId).push(row);
      }
    }
  }
  return { urls, postIds };
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    usage();
    process.exit(1);
  }
  if (opts.help || !opts.jsonPath) {
    usage();
    process.exit(opts.help ? 0 : 1);
  }

  const jsonPath = path.resolve(opts.jsonPath);
  const fileLabel = path.relative(ROOT, jsonPath) || jsonPath;
  const errors = [];
  const warnings = [];
  const notes = [];

  console.log("CSS・HTML Tips 機械チェック");
  console.log(`対象: ${fileLabel}`);
  console.log(`通信確認: ${opts.offline ? "しない（--offline）" : "する"}`);

  let raw;
  try {
    raw = await readFile(jsonPath, "utf8");
  } catch (e) {
    console.error(`ファイルを読めません: ${e.message}`);
    process.exit(1);
  }

  printSection("JSON 構文");
  let issue;
  try {
    issue = JSON.parse(raw);
    console.log(`[${mark(true)}] JSON として読めました`);
  } catch (e) {
    console.log(`[${mark(false)}] JSON として読めません: ${e.message}`);
    process.exit(1);
  }

  printSection("スキーマ");
  const schemaErrors = validateIssue(issue, path.basename(jsonPath), {
    matchFileName: DATE_RE.test(path.basename(jsonPath).replace(/\.json$/, "")),
  });
  if (schemaErrors.length === 0) console.log(`[${mark(true)}] 必須項目・型・番号と記事IDの重複はありません`);
  else {
    for (const msg of schemaErrors) {
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }

  printSection("記事ID");
  const allIssues = await loadAllIssueFiles();
  const targetFile = path.basename(jsonPath);
  const uniquenessIssues = allIssues.filter((x) => x.file !== targetFile && x.json.date !== issue.date);
  uniquenessIssues.push({ file: targetFile, json: issue });
  const idErrors = validateArticleIdUniqueness(uniquenessIssues);
  const localIds = collectIssueArticles(issue);
  if (idErrors.length === 0) {
    console.log(`[${mark(true)}] 記事ID ${localIds.length}件は形式・日付番号と一致し、全号で重複していません`);
  } else {
    for (const msg of idErrors) {
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }

  const articlesPath = path.join(DATA_DIR, "articles.json");
  try {
    const articlesIndex = JSON.parse(await readFile(articlesPath, "utf8"));
    const numbered = withIssueNumbers(
      uniquenessIssues
        .filter((x) => typeof x.json?.date === "string")
        .sort((a, b) => a.json.date.localeCompare(b.json.date))
    );
    const articlesErrors = validateArticlesIndex(articlesIndex, [...numbered].reverse(), { requireComplete: false });
    if (articlesErrors.length === 0) {
      const hiddenInIndex = (articlesIndex.articles ?? []).filter((a) => a?.hidden === true).length;
      console.log(
        `[${mark(true)}] data/articles.json の記事IDは一意で、hidden の記事は含まれていません（${articlesIndex.articles?.length ?? 0}件 / hidden ${hiddenInIndex}件）`
      );
    } else {
      for (const msg of articlesErrors) {
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      }
    }
  } catch (e) {
    if (e && e.code === "ENOENT") {
      console.log("[注意] data/articles.json がまだありません。node scripts/build.mjs で生成されます");
      warnings.push("data/articles.json がまだありません");
    } else {
      const msg = `data/articles.json を読めません: ${e.message}`;
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }

  printSection("リード文");
  if (typeof issue.intro === "string" && issue.intro.includes("ホームタイムライン")) {
    const msg = "intro に「ホームタイムライン」が含まれています。公開投稿だけを対象とする表現に直してください";
    console.log(`[${mark(false)}] ${msg}`);
    errors.push(msg);
  } else {
    console.log(`[${mark(true)}] intro に「ホームタイムライン」は含まれていません`);
  }

  const links = collectIssueLinks(issue, path.basename(jsonPath));
  printSection("除外リスト");
  let exclude;
  try {
    exclude = await loadExclude();
    console.log(
      `読み込み: アカウント ${exclude.accounts.size}件 / URL ${exclude.urls.size}件 / ポストID ${exclude.postIds.size}件`
    );
  } catch (e) {
    console.log(`[${mark(false)}] ${e.message}`);
    errors.push(e.message);
    exclude = { accounts: new Set(), urls: new Set(), postIds: new Set() };
  }

  let excludeHits = 0;
  for (const row of links) {
    const post = extractXPost(row.url);
    const account = (post?.account || extractXAccount(row.url) || "").toLowerCase();
    const reasons = [];
    if (account && exclude.accounts.has(account)) reasons.push(`除外アカウント @${account}`);
    if (exclude.urls.has(normalizeUrl(row.url))) reasons.push("除外URL");
    if (post && exclude.postIds.has(post.postId)) reasons.push(`除外ポストID ${post.postId}`);
    if (reasons.length) {
      excludeHits++;
      const msg = `${row.where} ${row.url} は除外リストに一致します（${reasons.join("、")}）`;
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
  }
  if (excludeHits === 0) console.log(`[${mark(true)}] 除外リストに一致するリンクはありません`);

  printSection("既存号との重複");
  const existing = await loadExistingIssues(jsonPath, issue.date);
  const indexed = indexExisting(existing);
  let dupHits = 0;
  const seenInFile = { urls: new Map(), postIds: new Map() };
  for (const row of links) {
    const key = normalizeUrl(row.url);
    const post = extractXPost(row.url);
    const urlHits = indexed.urls.get(key) ?? [];
    const idHits = post ? indexed.postIds.get(post.postId) ?? [] : [];
    if (urlHits.length) {
      dupHits++;
      const where = urlHits.map((h) => `${h.file} 記事${h.number}`).join("、");
      const msg = `${row.where} の URL が既存号と重複しています: ${row.url}（${where}）`;
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    } else if (idHits.length) {
      dupHits++;
      const where = idHits.map((h) => `${h.file} 記事${h.number}`).join("、");
      const msg = `${row.where} の X ポストID ${post.postId} が既存号と重複しています（${where}）`;
      console.log(`[${mark(false)}] ${msg}`);
      errors.push(msg);
    }
    if (seenInFile.urls.has(key)) {
      warnings.push(`${row.where} の URL が同じファイル内でも使われています: ${row.url}`);
    } else seenInFile.urls.set(key, row);
    if (post) {
      if (seenInFile.postIds.has(post.postId)) {
        warnings.push(`${row.where} の X ポストID ${post.postId} が同じファイル内でも使われています`);
      } else seenInFile.postIds.set(post.postId, row);
    }
  }
  if (dupHits === 0) console.log(`[${mark(true)}] 既存の他号と重なる URL / X ポストID はありません（比較対象 ${existing.length}号）`);
  for (const w of warnings.filter((w) => w.includes("同じファイル内"))) {
    console.log(`[注意] ${w}`);
  }

  printSection("リンクの存在確認");
  if (opts.offline) {
    console.log("[省略] --offline のため HTTP 確認は行いません");
  } else if (links.length === 0) {
    console.log("[OK] 確認するリンクはありません");
  } else {
    const results = await mapPool(links, 5, async (row) => {
      const http = await checkHttp(row.url, opts.timeoutMs);
      let x = { applicable: false, ok: true };
      const candidate = http.expandedUrl && extractXPost(http.expandedUrl) ? http.expandedUrl : row.url;
      if (extractXPost(candidate) || extractXPost(row.url) || isTcoUrl(row.url)) {
        const xUrl = extractXPost(candidate) ? candidate : extractXPost(row.url) ? row.url : http.expandedUrl;
        if (xUrl && extractXPost(xUrl)) x = await checkXPostPublic(xUrl, opts.timeoutMs);
      }
      return { row, http, x };
    });
    for (const { row, http, x } of results) {
      const expanded = http.expandedUrl && http.expandedUrl !== row.url ? ` → ${http.expandedUrl}` : "";
      if (!http.ok) {
        const msg = `${row.where} ${row.url}${expanded} を確認できませんでした（${http.error}）`;
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      } else if (x.applicable && !x.ok) {
        const msg = `${row.where} ${row.url}${expanded} のX投稿を公開状態として確認できませんでした（${x.error}）`;
        console.log(`[${mark(false)}] ${msg}`);
        errors.push(msg);
      } else {
        const extra = x.applicable ? " / X投稿は公開中" : "";
        console.log(`[${mark(true)}] ${row.url}${expanded} （HTTP ${http.status}${extra}）`);
      }
    }
  }

  printSection("多言語翻訳データ");
  const allForI18n = withIssueNumbers(
    [...existing, { file: path.basename(jsonPath), json: issue }].sort((a, b) => a.json.date.localeCompare(b.json.date))
  );
  const { map: trMap, errors: i18nErrors } = loadAndValidateTranslations(allForI18n);
  if (i18nErrors.length) {
    for (const e of i18nErrors) {
      console.log(`[${mark(false)}] ${e}`);
      errors.push(e);
    }
  } else {
    const counts = [...trMap.entries()].map(([l, m]) => `${l}:${m.size}号`).join(" / ");
    console.log(`[${mark(true)}] 多言語翻訳データの整合性に問題ありません（${counts}）`);
  }

  if (warnings.length) {
    printSection("注意（終了コードには影響しません）");
    for (const w of warnings) console.log(`- ${w}`);
  }

  console.log("\n## 結果");
  if (errors.length) {
    console.log(`エラー ${errors.length}件。この号は公開前に直してください。`);
    process.exit(1);
  }
  console.log("エラーはありません。");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
