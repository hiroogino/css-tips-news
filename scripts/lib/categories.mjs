/**
 * 横断カテゴリの単一の定義。config/categories.json を読み、検証と HTML 生成で使う。
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CATEGORIES_PATH = path.join(ROOT, "config", "categories.json");

function loadCategories() {
  const raw = JSON.parse(readFileSync(CATEGORIES_PATH, "utf8"));
  if (!Array.isArray(raw?.categories) || raw.categories.length === 0) {
    throw new Error("config/categories.json には categories 配列が必要です");
  }
  const list = [];
  const seen = new Set();
  for (const [i, row] of raw.categories.entries()) {
    if (typeof row?.id !== "string" || !row.id.trim()) {
      throw new Error(`config/categories.json categories[${i}].id がありません`);
    }
    if (typeof row?.label !== "string" || !row.label.trim()) {
      throw new Error(`config/categories.json categories[${i}].label がありません`);
    }
    if (seen.has(row.id)) {
      throw new Error(`config/categories.json の id が重複しています: ${row.id}`);
    }
    seen.add(row.id);
    list.push({ id: row.id, label: row.label });
  }
  return list;
}

export const CATEGORIES = loadCategories();
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
export const CATEGORY_ID_SET = new Set(CATEGORY_IDS);
export const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

export function categoryLabel(id) {
  return CATEGORY_BY_ID.get(id)?.label ?? id;
}

export function articlesHref(depth, categoryId = "") {
  const prefix = depth === 0 ? "./" : "../".repeat(depth);
  if (!categoryId) return `${prefix}articles.html`;
  return `${prefix}articles.html?category=${encodeURIComponent(categoryId)}`;
}
