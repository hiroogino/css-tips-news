#!/usr/bin/env node
/**
 * 公開済みの全号について、リンク切れと削除されたX投稿を洗い出す。
 * ファイルや JSON は変更しない。
 *
 * 使い方:
 *   node scripts/check-links.mjs
 *   node scripts/check-links.mjs --json
 *   node scripts/check-links.mjs --timeout=20000
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATE_RE } from "./lib/validate-issue.mjs";
import {
  DEFAULT_TIMEOUT_MS,
  checkHttp,
  checkXPostPublic,
  collectIssueLinks,
  extractXPost,
  isTcoUrl,
  mapPool,
} from "./lib/links.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");

function usage() {
  console.log(`使い方: node scripts/check-links.mjs [--json] [--timeout=ミリ秒]

  --json         結果を JSON で出す
  --timeout=N    1件あたりの待ち時間。省略時は ${DEFAULT_TIMEOUT_MS} ミリ秒
`);
}

function parseArgs(argv) {
  const opts = { json: false, timeoutMs: DEFAULT_TIMEOUT_MS, help: false };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--json") opts.json = true;
    else if (arg.startsWith("--timeout=")) {
      const n = Number(arg.slice("--timeout=".length));
      if (!Number.isFinite(n) || n <= 0) throw new Error("--timeout は正の数にしてください");
      opts.timeoutMs = n;
    } else {
      throw new Error(`不明な引数です: ${arg}`);
    }
  }
  return opts;
}

function classify(http, x) {
  if (!http.ok) {
    if (http.error === "タイムアウト") return "timeout";
    return "broken";
  }
  if (x.applicable && !x.ok) return "x_unavailable";
  return "ok";
}

function statusLabel(kind) {
  if (kind === "broken") return "リンク切れ";
  if (kind === "timeout") return "タイムアウト";
  if (kind === "x_unavailable") return "削除・非公開の疑い";
  return "問題なし";
}

async function loadAllLinks() {
  const files = (await readdir(DATA_DIR))
    .filter((f) => DATE_RE.test(f.replace(/\.json$/, "")) && f.endsWith(".json"))
    .sort();
  const rows = [];
  for (const f of files) {
    const json = JSON.parse(await readFile(path.join(DATA_DIR, f), "utf8"));
    rows.push(...collectIssueLinks(json, f));
  }
  return { files, rows };
}

function toMarkdown(report) {
  const lines = [
    "# 公開後リンクチェック",
    "",
    `- 確認日時: ${report.checked_at}`,
    `- 対象: ${report.issue_count}号 / ${report.link_count}件`,
    `- 問題なし: ${report.ok_count}件`,
    `- 要確認: ${report.problem_count}件`,
    "",
  ];
  if (report.problems.length === 0) {
    lines.push("リンク切れ、および削除・非公開の疑いは見つかりませんでした。", "");
    return lines.join("\n");
  }
  lines.push("## 要確認のリンク", "");
  lines.push("| 号 | 記事 | 状態 | URL | 詳細 |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const p of report.problems) {
    const detail = [p.http_error, p.x_error, p.expanded_url && p.expanded_url !== p.url ? `展開先: ${p.expanded_url}` : null]
      .filter(Boolean)
      .join(" / ");
    lines.push(
      `| ${p.date} | ${p.number}. ${String(p.title).replaceAll("|", "\\|")} | ${statusLabel(p.kind)} | ${p.url} | ${detail.replaceAll("|", "\\|")} |`
    );
  }
  lines.push("");
  lines.push("この一覧は確認用です。記事や JSON の削除・非表示は自動では行いません。");
  lines.push("");
  return lines.join("\n");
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
  if (opts.help) {
    usage();
    process.exit(0);
  }

  const { files, rows } = await loadAllLinks();
  const checked = await mapPool(rows, 5, async (row) => {
    const http = await checkHttp(row.url, opts.timeoutMs);
    let xUrl = row.url;
    if (http.expandedUrl && extractXPost(http.expandedUrl)) xUrl = http.expandedUrl;
    const x = extractXPost(xUrl) || extractXPost(row.url) || isTcoUrl(row.url)
      ? await checkXPostPublic(extractXPost(xUrl) ? xUrl : row.url, opts.timeoutMs)
      : { applicable: false, ok: true, status: null, error: null };
    const kind = classify(http, x);
    return {
      date: row.date,
      file: row.file,
      number: row.number,
      title: row.title,
      hidden: row.hidden,
      label: row.label,
      url: row.url,
      expanded_url: http.expandedUrl,
      http_status: http.status,
      http_ok: http.ok,
      http_error: http.error,
      x_checked: x.applicable,
      x_ok: x.applicable ? x.ok : null,
      x_status: x.status,
      x_error: x.error,
      kind,
    };
  });

  const problems = checked.filter((r) => r.kind !== "ok");
  const report = {
    checked_at: new Date().toISOString(),
    issue_count: files.length,
    link_count: checked.length,
    ok_count: checked.filter((r) => r.kind === "ok").length,
    problem_count: problems.length,
    problems,
    results: checked,
  };

  if (opts.json) console.log(JSON.stringify(report, null, 2));
  else process.stdout.write(toMarkdown(report));

  if (problems.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
