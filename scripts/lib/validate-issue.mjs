/**
 * 1号分 JSON の検証。scripts/build.mjs と scripts/check.mjs で共通利用する。
 */

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  if (!isValidDate(issue.date)) err(`date が YYYY-MM-DD 形式の正しい日付ではありません: ${issue.date}`);
  else if (matchFileName && `${issue.date}.json` !== file) err(`date (${issue.date}) とファイル名が一致しません`);
  if (issue.title !== undefined && typeof issue.title !== "string") err("title は文字列にしてください");
  if (issue.intro !== undefined && typeof issue.intro !== "string") err("intro は文字列にしてください");
  if (issue.issue !== undefined && !Number.isInteger(issue.issue)) err("issue（号数）は整数にしてください");
  if (!Array.isArray(issue.sections) || issue.sections.length === 0) {
    err("sections は1つ以上の配列にしてください");
    return errors;
  }

  const seen = new Set();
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
      else if (seen.has(it.number)) err(`${w}.number (${it.number}) が重複しています`);
      else seen.add(it.number);
      if (typeof it?.title !== "string" || !it.title.trim()) err(`${w}.title がありません`);
      if (typeof it?.summary !== "string" || !it.summary.trim()) err(`${w}.summary がありません`);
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
