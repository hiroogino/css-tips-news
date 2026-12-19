#!/usr/bin/env node
/**
 * data/YYYY-MM-DD.json を検証し、
 *   - data/index.json（号一覧：日付の新しい順）
 *   - posts/YYYY-MM-DD.md（同じ内容の Markdown）
 * を生成する。ビルド不要のサイトだが、毎朝 JSON を足した後にこれを実行して一覧と Markdown を更新する。
 *
 * 使い方: node scripts/build.mjs
 */
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATE_RE, codeKind, validateIssue, visibleSections } from "./lib/validate-issue.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");
const POSTS_DIR = path.join(ROOT, "posts");
const SITE_NAME = "CSS・HTML Tips";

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
        // 1件目が元投稿、2件目以降は補足リンクとして「（…）」で続ける
        const [main, ...extra] = it.links.map((l) => `[${l.label}](${l.url})`);
        lines.push(main + (extra.length ? `（${extra.join("、")}）` : ""), "");
      }
    }
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

async function main() {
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
  if (errors.length) {
    console.error("検証エラー:\n" + errors.map((e) => "  - " + e).join("\n"));
    process.exit(1);
  }

  issues.sort((a, b) => a.json.date.localeCompare(b.json.date));
  // 号数: JSON に issue があればそれを使い、なければ古い順の連番
  const withNo = issues.map((x, i) => ({ ...x, issueNo: x.json.issue ?? i + 1 }));

  await mkdir(POSTS_DIR, { recursive: true });
  for (const x of withNo) {
    await writeFile(path.join(POSTS_DIR, `${x.json.date}.md`), toMarkdown(x.json, x.issueNo), "utf8");
  }

  const index = {
    site_name: SITE_NAME,
    updated: withNo[withNo.length - 1].json.date,
    issues: withNo
      .map((x) => {
        const sections = visibleSections(x.json);
        return {
          date: x.json.date,
          issue: x.issueNo,
          file: x.file,
          item_count: sections.reduce((n, s) => n + s.items.length, 0),
          sections: sections.map((s) => s.title),
        };
      })
      .reverse(), // 新しい順
  };
  await writeFile(path.join(DATA_DIR, "index.json"), JSON.stringify(index, null, 2) + "\n", "utf8");
  console.log(`OK: ${withNo.length} 号 / data/index.json と posts/*.md を更新しました（最新: ${index.updated}）`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
