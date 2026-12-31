/**
 * Tips 個別ページの開始日と、公開記事の横断一覧。
 * config/tip-pages.json の from 以降の日本語号だけに個別ページを作る。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATE_RE, visibleSections } from "./validate-issue.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CONFIG_PATH = path.join(ROOT, "config", "tip-pages.json");

let cachedFrom = null;

export function loadTipPagesFrom() {
  if (cachedFrom) return cachedFrom;
  let raw;
  try {
    raw = JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
  } catch (e) {
    throw new Error(`config/tip-pages.json を読めません: ${e.message}`);
  }
  const from = raw?.from;
  if (typeof from !== "string" || !DATE_RE.test(from)) {
    throw new Error("config/tip-pages.json の from は YYYY-MM-DD にしてください");
  }
  cachedFrom = from;
  return from;
}

export function hasTipPage(date, from = loadTipPagesFrom()) {
  return typeof date === "string" && DATE_RE.test(date) && date >= from;
}

export function tipPageRelUrl(id) {
  return `./tips/${id}/`;
}

export function schemaDateTime(date) {
  return `${date}T08:00:00+09:00`;
}

/**
 * 公開中の記事を、古い号から・号内は JSON の順で列挙する。
 * @param {{ json: object, issueNo: number }[]} issuesOldestFirst
 */
export function collectVisibleTips(issuesOldestFirst) {
  const tips = [];
  for (const entry of issuesOldestFirst) {
    for (const sec of visibleSections(entry.json)) {
      for (const item of sec.items) {
        tips.push({
          ...item,
          date: entry.json.date,
          issue: entry.issueNo,
        });
      }
    }
  }
  return tips;
}

/** 同じ号を除き、共通カテゴリが多い順・同じなら新しい順で最大3件。 */
export function relatedTips(item, all) {
  return all
    .filter((o) => o.date !== item.date)
    .map((o, order) => ({
      o,
      order,
      score: (o.categories ?? []).filter((c) => (item.categories ?? []).includes(c)).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.order - a.order)
    .slice(0, 3)
    .map((x) => x.o);
}
