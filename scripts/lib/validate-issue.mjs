/**
 * 1号分 JSON の検証。scripts/build.mjs と scripts/check.mjs で共通利用する。
 */

import { CATEGORIES, CATEGORY_ID_SET } from "./categories.mjs";
import { hasTipPage, tipPageRelUrl } from "./tip-pages.mjs";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ARTICLE_ID_RE = /^\d{4}-\d{2}-\d{2}-\d{2}$/;
export const SCHEMA_VERSION = 2;
export { CATEGORIES };

export function isValidDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function isHiddenItem(item) {
  return item?.hidden === true;
}

export function visibleItems(section) {
  return (section?.items ?? []).filter((item) => !isHiddenItem(item));
}

export function visibleSections(issue) {
  return (issue?.sections ?? [])
    .map((section) => ({ ...section, items: visibleItems(section) }))
    .filter((section) => section.items.length > 0);
}

export function codeKind(code) {
  return code?.kind === "quoted" ? "quoted" : "example";
}

export function formatArticleId(date, number) {
  return `${date}-${String(number).padStart(2, "0")}`;
}

export function articleUrl(date, number) {
  return `./${date}/#tip-${number}`;
}

/**
 * 号内の記事を、セクション順・記事順のまま列挙する。
 * @param {object} issue
 * @returns {{ id: unknown, date: unknown, number: unknown, section: unknown, hidden: boolean, item: object }[]}
 */
export function collectIssueArticles(issue) {
  const rows = [];
  for (const sec of issue?.sections ?? []) {
    for (const item of sec?.items ?? []) {
      rows.push({
        id: item?.id,
        date: issue?.date,
        number: item?.number,
        section: sec?.title,
        hidden: isHiddenItem(item),
        item,
      });
    }
  }
  return rows;
}

/**
 * 公開中（hidden ではない）記事の索引を作る。新しい号が先、号内の並びは JSON のまま。
 * @param {{ json: object, issueNo: number }[]} issuesNewestFirst
 */
export function buildArticlesIndex(issuesNewestFirst) {
  const articles = [];
  for (const entry of issuesNewestFirst) {
    const issue = entry.json;
    for (const sec of visibleSections(issue)) {
      for (const item of sec.items) {
        const row = {
          id: item.id,
          date: issue.date,
          issue: entry.issueNo,
          number: item.number,
          section: sec.title,
          title: item.title,
          summary: item.summary,
          categories: Array.isArray(item.categories) ? [...item.categories] : [],
          url: hasTipPage(issue.date) ? tipPageRelUrl(item.id) : articleUrl(issue.date, item.number),
          hasCode: Boolean(item.code),
        };
        if (item.code) row.codeLang = item.code.lang ?? "";
        row.links = (item.links ?? []).map((l) => ({ label: l.label, url: l.url }));
        articles.push(row);
      }
    }
  }
  return {
    updated: issuesNewestFirst[0]?.json?.date ?? null,
    categories: CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
    articles,
  };
}

export function validateArticleCategories(categories, where) {
  const errors = [];
  if (!Array.isArray(categories)) {
    errors.push(`${where}.categories は1〜3件の配列にしてください`);
    return errors;
  }
  if (categories.length < 1 || categories.length > 3) {
    errors.push(`${where}.categories は1〜3件にしてください`);
  }
  const seen = new Set();
  categories.forEach((id, i) => {
    if (typeof id !== "string" || !id.trim()) {
      errors.push(`${where}.categories[${i}] はカテゴリIDの文字列にしてください`);
      return;
    }
    if (!CATEGORY_ID_SET.has(id)) {
      errors.push(`${where}.categories[${i}] は定義済みのカテゴリIDではありません: ${id}`);
    }
    if (seen.has(id)) errors.push(`${where}.categories に ${id} が重複しています`);
    else seen.add(id);
  });
  return errors;
}

/**
 * 全号をまたいだ記事 ID の一意性を確認する。
 * @param {{ file: string, json: object }[]} issues
 * @returns {string[]}
 */
export function validateArticleIdUniqueness(issues) {
  const errors = [];
  const seen = new Map();
  for (const { file, json } of issues) {
    for (const row of collectIssueArticles(json)) {
      if (typeof row.id !== "string" || !row.id) continue;
      if (!seen.has(row.id)) seen.set(row.id, []);
      seen.get(row.id).push(`${file} 記事${row.number}`);
    }
  }
  for (const [id, places] of seen) {
    if (places.length > 1) {
      errors.push(`記事ID ${id} が重複しています（${places.join("、")}）`);
    }
  }
  return errors;
}

/**
 * data/articles.json を、公開中の記事一覧と照合する。
 * @param {unknown} index
 * @param {{ file: string, json: object, issueNo?: number }[]} issuesNewestFirst
 * @param {{ requireComplete?: boolean }} [options]
 * @returns {string[]}
 */
export function validateArticlesIndex(index, issuesNewestFirst, options = {}) {
  const requireComplete = options.requireComplete ?? true;
  const errors = [];
  const err = (msg) => errors.push(`articles.json: ${msg}`);

  if (typeof index !== "object" || index === null || Array.isArray(index)) {
    err("ルートはオブジェクトにしてください");
    return errors;
  }
  if (!Array.isArray(index.articles)) {
    err("articles は配列にしてください");
    return errors;
  }
  if (!Array.isArray(index.categories)) {
    err("categories は配列にしてください");
  } else {
    if (index.categories.length !== CATEGORIES.length) {
      err(`categories の件数（${index.categories.length}）が定義（${CATEGORIES.length}）と一致しません`);
    }
    CATEGORIES.forEach((expected, i) => {
      const row = index.categories[i];
      if (typeof row !== "object" || row === null || Array.isArray(row)) {
        err(`categories[${i}] はオブジェクトにしてください`);
        return;
      }
      if (row.id !== expected.id) err(`categories[${i}].id は ${expected.id} にしてください`);
      if (row.label !== expected.label) err(`categories[${i}].label は ${expected.label} にしてください`);
    });
  }

  const hiddenIds = new Set();
  const published = [];
  for (const entry of issuesNewestFirst) {
    for (const row of collectIssueArticles(entry.json)) {
      if (row.hidden) hiddenIds.add(row.id);
      else published.push({ ...row, issueNo: entry.issueNo, file: entry.file });
    }
  }
  const publishedById = new Map(published.map((row) => [row.id, row]));

  const seen = new Set();
  index.articles.forEach((article, i) => {
    const where = `articles[${i}]`;
    if (typeof article !== "object" || article === null || Array.isArray(article)) {
      err(`${where} はオブジェクトにしてください`);
      return;
    }
    if (article.hidden === true) err(`${where} に hidden の記事が含まれています`);
    if (typeof article.id !== "string" || !ARTICLE_ID_RE.test(article.id)) {
      err(`${where}.id が YYYY-MM-DD-NN 形式ではありません: ${article.id}`);
    } else if (seen.has(article.id)) {
      err(`記事ID ${article.id} が重複しています`);
    } else {
      seen.add(article.id);
    }
    if (hiddenIds.has(article.id)) {
      err(`${where} の記事ID ${article.id} は hidden のため索引に含めてはいけません`);
    }
    const source = publishedById.get(article.id);
    if (typeof article.id === "string" && ARTICLE_ID_RE.test(article.id) && !source) {
      err(`${where} の記事ID ${article.id} は公開中の記事にありません`);
    }
    if (source) {
      if (article.date !== source.date) err(`${where}.date が号の日付と一致しません`);
      if (article.number !== source.number) err(`${where}.number が号内番号と一致しません`);
      if (source.issueNo !== undefined && article.issue !== source.issueNo) {
        err(`${where}.issue が号数と一致しません`);
      }
      if (article.section !== source.section) err(`${where}.section がカテゴリ見出しと一致しません`);
      if (article.title !== source.item.title) err(`${where}.title が記事タイトルと一致しません`);
      if (article.summary !== source.item.summary) err(`${where}.summary が記事の要点と一致しません`);
      const expectedCategories = Array.isArray(source.item.categories) ? source.item.categories : [];
      if (!Array.isArray(article.categories)) {
        err(`${where}.categories は配列にしてください`);
      } else if (
        article.categories.length !== expectedCategories.length ||
        article.categories.some((id, i) => id !== expectedCategories[i])
      ) {
        err(`${where}.categories が記事のカテゴリと一致しません`);
      }
      const expectedUrl = hasTipPage(source.date) ? tipPageRelUrl(source.id) : articleUrl(source.date, source.number);
      if (article.url !== expectedUrl) err(`${where}.url は ${expectedUrl} にしてください`);
      const hasCode = Boolean(source.item.code);
      if (article.hasCode !== hasCode) err(`${where}.hasCode が記事のコード有無と一致しません`);
      if (hasCode) {
        const lang = source.item.code.lang ?? "";
        if (article.codeLang !== lang) err(`${where}.codeLang が記事のコード言語と一致しません`);
      } else if (article.codeLang !== undefined) {
        err(`${where}.codeLang はコードがある記事にだけ付けてください`);
      }
    }
  });

  if (requireComplete) {
    if (index.articles.length !== published.length) {
      err(`公開中の記事数（${published.length}）と索引の件数（${index.articles.length}）が一致しません`);
    }
    for (const row of published) {
      if (typeof row.id === "string" && !seen.has(row.id)) {
        err(`公開中の記事ID ${row.id} が索引にありません`);
      }
    }
  }
  return errors;
}

/**
 * @param {unknown} issue
 * @param {string} file 表示用のファイル名
 * @param {{ matchFileName?: boolean }} [options]
 * @returns {string[]}
 */
export function validateIssue(issue, file, options = {}) {
  const errors = [];
  const err = (msg) => errors.push(`${file}: ${msg}`);
  const matchFileName = options.matchFileName ?? DATE_RE.test(String(file).replace(/\.json$/, ""));

  if (typeof issue !== "object" || issue === null || Array.isArray(issue)) {
    err("ルートはオブジェクトにしてください");
    return errors;
  }
  if (issue.schema_version !== undefined) {
    if (!Number.isInteger(issue.schema_version) || issue.schema_version < 1) {
      err("schema_version は 1 以上の整数にしてください");
    } else if (issue.schema_version > SCHEMA_VERSION) {
      err(`schema_version (${issue.schema_version}) はこのビルドが扱える上限 ${SCHEMA_VERSION} を超えています`);
    }
  }
  if (!isValidDate(issue.date)) err(`date が YYYY-MM-DD 形式の正しい日付ではありません: ${issue.date}`);
  else if (matchFileName && `${issue.date}.json` !== file) err(`date (${issue.date}) とファイル名が一致しません`);
  if (issue.title !== undefined && typeof issue.title !== "string") err("title は文字列にしてください");
  if (issue.intro !== undefined && typeof issue.intro !== "string") err("intro は文字列にしてください");
  if (issue.issue !== undefined && !Number.isInteger(issue.issue)) err("issue（号数）は整数にしてください");
  if (!Array.isArray(issue.sections) || issue.sections.length === 0) {
    err("sections は1つ以上の配列にしてください");
    return errors;
  }

  const seenNumbers = new Set();
  const seenIds = new Set();
  issue.sections.forEach((sec, si) => {
    const where = `sections[${si}]`;
    if (typeof sec?.title !== "string" || !sec.title.trim()) err(`${where}.title がありません`);
    if (!Array.isArray(sec?.items) || sec.items.length === 0) {
      err(`${where}.items は1つ以上の配列にしてください`);
      return;
    }
    sec.items.forEach((it, ii) => {
      const w = `${where}.items[${ii}]`;
      if (!Number.isInteger(it?.number)) err(`${w}.number は整数にしてください`);
      else if (it.number < 1 || it.number > 99) err(`${w}.number は 1 から 99 の整数にしてください`);
      else if (seenNumbers.has(it.number)) err(`${w}.number (${it.number}) が重複しています`);
      else seenNumbers.add(it.number);

      if (typeof it?.id !== "string" || !it.id.trim()) err(`${w}.id がありません`);
      else if (!ARTICLE_ID_RE.test(it.id)) err(`${w}.id が YYYY-MM-DD-NN 形式ではありません: ${it.id}`);
      else {
        if (seenIds.has(it.id)) err(`${w}.id (${it.id}) が重複しています`);
        else seenIds.add(it.id);
        if (isValidDate(issue.date) && Number.isInteger(it?.number) && it.number >= 1 && it.number <= 99) {
          const expected = formatArticleId(issue.date, it.number);
          if (it.id !== expected) err(`${w}.id (${it.id}) は号の日付と番号から作る ${expected} にしてください`);
        }
      }

      if (typeof it?.title !== "string" || !it.title.trim()) err(`${w}.title がありません`);
      if (typeof it?.summary !== "string" || !it.summary.trim()) err(`${w}.summary がありません`);
      for (const msg of validateArticleCategories(it?.categories, w)) err(msg);
      if (it?.hidden !== undefined && typeof it.hidden !== "boolean") {
        err(`${w}.hidden は true または false にしてください`);
      }
      if (it?.code !== undefined) {
        if (typeof it.code?.content !== "string") err(`${w}.code.content がありません`);
        if (it.code?.lang !== undefined && typeof it.code.lang !== "string") err(`${w}.code.lang は文字列にしてください`);
        if (it.code?.kind !== undefined && it.code.kind !== "example" && it.code.kind !== "quoted") {
          err(`${w}.code.kind は "example" または "quoted" にしてください`);
        }
        if (it.code?.attribution !== undefined && typeof it.code.attribution !== "string") {
          err(`${w}.code.attribution は文字列にしてください`);
        }
      }
      if (it?.note !== undefined && typeof it.note !== "string") err(`${w}.note は文字列にしてください`);
      if (it?.note_type !== undefined) {
        if (it.note_type !== "info" && it.note_type !== "caution") {
          err(`${w}.note_type は "info" または "caution" にしてください`);
        } else if (typeof it.note !== "string" || !it.note.trim()) {
          err(`${w}.note_type を付けるときは note も書いてください`);
        }
      }
      if (it?.links !== undefined) {
        if (!Array.isArray(it.links)) err(`${w}.links は配列にしてください`);
        else
          it.links.forEach((l, li) => {
            if (typeof l?.label !== "string" || typeof l?.url !== "string") err(`${w}.links[${li}] には label と url が必要です`);
            else if (!/^https?:\/\//.test(l.url)) err(`${w}.links[${li}].url は http(s) の URL にしてください`);
          });
      }
    });
  });
  return errors;
}
