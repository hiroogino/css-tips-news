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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");
const POSTS_DIR = path.join(ROOT, "posts");
const SITE_NAME = "CSS・HTML Tips 日報";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const errors = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);

function isValidDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function validate(issue, file) {
  if (typeof issue !== "object" || issue === null || Array.isArray(issue)) {
    return err(file, "ルートはオブジェクトにしてください");
  }
  if (!isValidDate(issue.date)) err(file, `date が YYYY-MM-DD 形式の正しい日付ではありません: ${issue.date}`);
  else if (`${issue.date}.json` !== file) err(file, `date (${issue.date}) とファイル名が一致しません`);
  if (issue.title !== undefined && typeof issue.title !== "string") err(file, "title は文字列にしてください");
  if (issue.intro !== undefined && typeof issue.intro !== "string") err(file, "intro は文字列にしてください");
  if (issue.issue !== undefined && !Number.isInteger(issue.issue)) err(file, "issue（号数）は整数にしてください");
  if (!Array.isArray(issue.sections) || issue.sections.length === 0) {
    return err(file, "sections は1つ以上の配列にしてください");
  }
  const seen = new Set();
  issue.sections.forEach((sec, si) => {
    const where = `sections[${si}]`;
    if (typeof sec?.title !== "string" || !sec.title.trim()) err(file, `${where}.title がありません`);
    if (!Array.isArray(sec?.items) || sec.items.length === 0) return err(file, `${where}.items は1つ以上の配列にしてください`);
    sec.items.forEach((it, ii) => {
      const w = `${where}.items[${ii}]`;
      if (!Number.isInteger(it?.number)) err(file, `${w}.number は整数にしてください`);
      else if (seen.has(it.number)) err(file, `${w}.number (${it.number}) が重複しています`);
      else seen.add(it.number);
      if (typeof it?.title !== "string" || !it.title.trim()) err(file, `${w}.title がありません`);
      if (typeof it?.summary !== "string" || !it.summary.trim()) err(file, `${w}.summary がありません`);
      if (it?.code !== undefined) {
        if (typeof it.code?.content !== "string") err(file, `${w}.code.content がありません`);
        if (it.code?.lang !== undefined && typeof it.code.lang !== "string") err(file, `${w}.code.lang は文字列にしてください`);
      }
      if (it?.note !== undefined && typeof it.note !== "string") err(file, `${w}.note は文字列にしてください`);
      if (it?.note_type !== undefined) {
        if (it.note_type !== "info" && it.note_type !== "caution") {
          err(file, `${w}.note_type は "info" または "caution" にしてください`);
        } else if (typeof it.note !== "string" || !it.note.trim()) {
          err(file, `${w}.note_type を付けるときは note も書いてください`);
        }
      }
      if (it?.links !== undefined) {
        if (!Array.isArray(it.links)) err(file, `${w}.links は配列にしてください`);
        else
          it.links.forEach((l, li) => {
            if (typeof l?.label !== "string" || typeof l?.url !== "string") err(file, `${w}.links[${li}] には label と url が必要です`);
            else if (!/^https?:\/\//.test(l.url)) err(file, `${w}.links[${li}].url は http(s) の URL にしてください`);
          });
      }
    });
  });
}

function toMarkdown(issue, issueNo) {
  const lines = [`# ${issue.title ?? SITE_NAME}（${issue.date}）`, "", `第${issueNo}号`, ""];
  if (issue.intro) lines.push(issue.intro, "");
  for (const sec of issue.sections) {
    lines.push(`## ${sec.title}`, "");
    for (const it of sec.items) {
      lines.push(`### ${it.number}. ${it.title}`, "", it.summary, "");
      if (it.code) {
        lines.push("```" + (it.code.lang ?? ""), it.code.content.replace(/\n$/, ""), "```", "");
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
  for (const f of files) {
    let json;
    try {
      json = JSON.parse(await readFile(path.join(DATA_DIR, f), "utf8"));
    } catch (e) {
      err(f, `JSON として読めません: ${e.message}`);
      continue;
    }
    validate(json, f);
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
      .map((x) => ({
        date: x.json.date,
        issue: x.issueNo,
        file: x.file,
        item_count: x.json.sections.reduce((n, s) => n + s.items.length, 0),
        sections: x.json.sections.map((s) => s.title),
      }))
      .reverse(), // 新しい順
  };
  await writeFile(path.join(DATA_DIR, "index.json"), JSON.stringify(index, null, 2) + "\n", "utf8");
  console.log(`OK: ${withNo.length} 号 / data/index.json と posts/*.md を更新しました（最新: ${index.updated}）`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
