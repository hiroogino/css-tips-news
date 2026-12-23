/**
 * 多言語対応（ja / en / zh-hans / ko）の辞書・翻訳データ読み込み・検証・パス解決。
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES } from "./categories.mjs";
import { DATE_RE, codeKind, visibleSections } from "./validate-issue.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CONFIG_I18N_DIR = path.join(ROOT, "config", "i18n");
const DATA_I18N_DIR = path.join(ROOT, "data", "i18n");

export const DEFAULT_LANG = "ja";
export const LANG_DEFS = [
  { id: "ja", dir: "", htmlLang: "ja", hreflang: "ja", ogLocale: "ja_JP", nativeName: "日本語" },
  { id: "en", dir: "en", htmlLang: "en", hreflang: "en", ogLocale: "en_US", nativeName: "English" },
  { id: "zh-hans", dir: "zh-hans", htmlLang: "zh-Hans", hreflang: "zh-Hans", ogLocale: "zh_CN", nativeName: "简体中文" },
  { id: "ko", dir: "ko", htmlLang: "ko", hreflang: "ko", ogLocale: "ko_KR", nativeName: "한국어" },
];
export const LANG_IDS = LANG_DEFS.map((l) => l.id);
export const NON_DEFAULT_LANGS = LANG_DEFS.filter((l) => l.id !== DEFAULT_LANG).map((l) => l.id);
export const LANG_BY_ID = new Map(LANG_DEFS.map((l) => [l.id, l]));

const dictCache = new Map();

export function loadDict(lang) {
  if (dictCache.has(lang)) return dictCache.get(lang);
  const filePath = path.join(CONFIG_I18N_DIR, `${lang}.json`);
  const dict = JSON.parse(readFileSync(filePath, "utf8"));
  dictCache.set(lang, dict);
  return dict;
}

export function fmt(template, vars = {}) {
  return String(template ?? "").replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function sitePrefix(siteDepth) {
  return siteDepth === 0 ? "./" : "../".repeat(siteDepth);
}

export function langPrefix(langDepth) {
  return langDepth === 0 ? "./" : "../".repeat(langDepth);
}

export function langUrlPrefix(lang) {
  const def = LANG_BY_ID.get(lang);
  if (!def || !def.dir) return "";
  return `/${def.dir}`;
}

export function localizedCategoryLabel(dict, id) {
  return dict?.categories?.[id] ?? id;
}

/**
 * 翻訳ファイル（data/i18n/{lang}/YYYY-MM-DD.json）を読み込み、日本語元データと照合・検証する。
 * 戻り値: { map: Map<lang, Map<date, translationJson>>, errors: string[] }
 */
export function loadAndValidateTranslations(jaIssuesWithNo) {
  const jaByDate = new Map(jaIssuesWithNo.map((x) => [x.json.date, x]));
  const map = new Map(NON_DEFAULT_LANGS.map((l) => [l, new Map()]));
  const errors = [];

  for (const lang of NON_DEFAULT_LANGS) {
    const dir = path.join(DATA_I18N_DIR, lang);
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir)
      .filter((f) => DATE_RE.test(f.replace(/\.json$/, "")) && f.endsWith(".json"))
      .sort();

    for (const f of files) {
      const rel = `data/i18n/${lang}/${f}`;
      const expectedDate = f.replace(/\.json$/, "");
      let json;
      try {
        json = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
      } catch (e) {
        errors.push(`${rel}: JSON として読めません: ${e.message}`);
        continue;
      }

      if (json.date !== expectedDate) {
        errors.push(`${rel}: date ("${json.date}") がファイル名 ("${expectedDate}") と一致しません`);
      }
      if (json.lang !== lang) {
        errors.push(`${rel}: lang ("${json.lang}") がフォルダ名 ("${lang}") と一致しません`);
      }
      if (json.status !== "published" && json.status !== "draft") {
        errors.push(`${rel}: status は "published" または "draft" にしてください`);
      }

      const jaEntry = jaByDate.get(expectedDate);
      if (!jaEntry) {
        errors.push(`${rel}: 対応する日本語データ data/${expectedDate}.json が見つかりません`);
        continue;
      }

      const jaSections = visibleSections(jaEntry.json);
      const jaItemsById = new Map();
      for (const sec of jaEntry.json.sections ?? []) {
        for (const it of sec.items ?? []) {
          jaItemsById.set(it.id, it);
        }
      }

      if (!Array.isArray(json.sections) || json.sections.length !== jaSections.length) {
        errors.push(`${rel}: sections の件数 (${json.sections?.length ?? 0}) が日本語の公開セクション数 (${jaSections.length}) と一致しません`);
      } else {
        json.sections.forEach((sec, idx) => {
          if (sec.index !== idx + 1) {
            errors.push(`${rel}: sections[${idx}].index は ${idx + 1} にしてください`);
          }
          if (typeof sec.title !== "string" || !sec.title.trim()) {
            errors.push(`${rel}: sections[${idx}].title が空です`);
          }
        });
      }

      if (!json.items || typeof json.items !== "object" || Array.isArray(json.items)) {
        errors.push(`${rel}: items は記事IDをキーにしたオブジェクトにしてください`);
        continue;
      }

      for (const [id, trItem] of Object.entries(json.items)) {
        const jaItem = jaItemsById.get(id);
        if (!jaItem) {
          errors.push(`${rel}: items["${id}"] は日本語データに存在しません`);
          continue;
        }
        if ("code" in trItem) {
          errors.push(`${rel}: items["${id}"] に code 本体を含めないでください（必要なら code_replacements を使用）`);
        }
        if ("links" in trItem) {
          errors.push(`${rel}: items["${id}"] に links URL を含めないでください（link_labels を使用）`);
        }
        if (trItem.link_labels !== undefined) {
          const jaLinks = jaItem.links ?? [];
          if (!Array.isArray(trItem.link_labels) || trItem.link_labels.length !== jaLinks.length) {
            errors.push(`${rel}: items["${id}"].link_labels の件数が日本語の links (${jaLinks.length}件) と一致しません`);
          }
        }
      }

      if (json.status === "published") {
        if (typeof json.intro !== "string" || !json.intro.trim()) {
          errors.push(`${rel}: published なのに intro が空です`);
        }
        for (const sec of jaSections) {
          for (const jaItem of sec.items) {
            const tr = json.items[jaItem.id];
            if (!tr) {
              errors.push(`${rel}: 公開記事 ${jaItem.id} の翻訳がありません`);
              continue;
            }
            if (typeof tr.title !== "string" || !tr.title.trim()) {
              errors.push(`${rel}: ${jaItem.id} の title が空です`);
            }
            if (typeof tr.summary !== "string" || !tr.summary.trim()) {
              errors.push(`${rel}: ${jaItem.id} の summary が空です`);
            }
            if (jaItem.note && (typeof tr.note !== "string" || !tr.note.trim())) {
              errors.push(`${rel}: ${jaItem.id} の note が空です`);
            }
          }
        }
        map.get(lang).set(expectedDate, json);
      }
    }
  }

  return { map, errors };
}

/**
 * 日本語の号データに翻訳を合成する。
 * hidden・categories・code本体・links[].url は必ず日本語元データから引き継ぐ。
 */
export function applyTranslationToIssue(jaIssue, tr) {
  if (!tr) return jaIssue;
  const jaVisible = visibleSections(jaIssue);
  const secTitleByIdx = new Map((tr.sections ?? []).map((s) => [s.index, s.title]));

  let visibleIdx = 0;
  const sections = (jaIssue.sections ?? []).map((sec) => {
    const hasVisible = (sec.items ?? []).some((it) => it?.hidden !== true);
    if (hasVisible) visibleIdx += 1;
    const translatedSecTitle = hasVisible ? (secTitleByIdx.get(visibleIdx) ?? sec.title) : sec.title;

    const items = (sec.items ?? []).map((item) => {
      if (item?.hidden === true) return item;
      const trItem = tr.items?.[item.id];
      if (!trItem) return item;

      let code = item.code;
      if (code && codeKind(code) !== "quoted" && trItem.code_replacements && typeof trItem.code_replacements === "object") {
        let nextContent = code.content;
        for (const [from, to] of Object.entries(trItem.code_replacements)) {
          if (typeof from === "string" && typeof to === "string" && from) {
            nextContent = nextContent.replaceAll(from, to);
          }
        }
        code = { ...code, content: nextContent };
      } else if (code && trItem.code_attribution && codeKind(code) === "quoted") {
        code = { ...code, attribution: trItem.code_attribution };
      }

      const links = (item.links ?? []).map((l, idx) => ({
        label: Array.isArray(trItem.link_labels) && typeof trItem.link_labels[idx] === "string" && trItem.link_labels[idx].trim()
          ? trItem.link_labels[idx]
          : l.label,
        url: l.url,
      }));

      return {
        ...item,
        title: trItem.title ?? item.title,
        summary: trItem.summary ?? item.summary,
        note: trItem.note ?? item.note,
        code,
        links,
      };
    });

    return { ...sec, title: translatedSecTitle, items };
  });

  return {
    ...jaIssue,
    title: tr.title ?? jaIssue.title,
    intro: tr.intro ?? jaIssue.intro,
    sections,
  };
}

/**
 * 言語別の articles.json を生成する。
 * お気に入り共有のため全公開記事を含め、未翻訳号は日本語本文＋日本語版への相対URL（../YYYY-MM-DD/#tip-N）にする。
 */
export function buildLocalizedArticlesIndex(issuesNewestFirst, lang, translationsByDate, dict) {
  const articles = [];
  for (const entry of issuesNewestFirst) {
    const tr = lang === DEFAULT_LANG ? null : translationsByDate?.get(entry.json.date) ?? null;
    const isTranslated = lang === DEFAULT_LANG || Boolean(tr);
    const issue = tr ? applyTranslationToIssue(entry.json, tr) : entry.json;
    const urlBase = isTranslated ? `./${issue.date}/` : `../${issue.date}/`;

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
          url: `${urlBase}#tip-${item.number}`,
          hasCode: Boolean(item.code),
          translated: isTranslated,
        };
        if (!isTranslated) row.sourceLang = DEFAULT_LANG;
        if (item.code) row.codeLang = item.code.lang ?? "";
        row.links = (item.links ?? []).map((l) => ({ label: l.label, url: l.url }));
        articles.push(row);
      }
    }
  }
  return {
    updated: issuesNewestFirst[0]?.json?.date ?? null,
    lang,
    categories: CATEGORIES.map((c) => ({ id: c.id, label: localizedCategoryLabel(dict, c.id) })),
    articles,
  };
}
