/**
 * CSS・HTML Tips：クライアント側レンダリング
 *
 * - data/index.json（号一覧）を読み、URL の ?date=YYYY-MM-DD で指定された号を表示する。
 *   指定がなければ最新号。
 * - 毎朝 data/YYYY-MM-DD.json を1つ足して `node scripts/build.mjs` を実行すれば、
 *   index.json が更新され、このサイトにも自動で反映される（HTML の再生成は不要）。
 *
 * 参照はすべて相対パス。GitHub Pages のプロジェクトページ
 * （https://<user>.github.io/<repo>/）でも動く。
 */

const SITE_NAME = "CSS・HTML Tips";
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

const $ = (id) => document.getElementById(id);

/** テキストを HTML に埋め込む前のエスケープ */
function esc(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * エスケープ済みテキスト中の、ハイフンを含む英数トークンを一塊にする。
 * 対象は [A-Za-z0-9-] のみ（少なくとも1つの "-" と1つの英数字）。
 * 実体参照やタグはマッチしない。コードブロックには使わない。
 * 囲むだけで文字は変えないので、コピー時のハイフンは ASCII の "-" のまま。
 */
function protectHyphenTokens(escaped) {
  return escaped.replace(
    /(?<![A-Za-z0-9-])(?=[A-Za-z0-9-]*-)(?=[A-Za-z0-9-]*[A-Za-z0-9])[A-Za-z0-9-]+(?![A-Za-z0-9-])/g,
    (token) => `<span class="token-nowrap">${token}</span>`
  );
}

/**
 * インライン記法だけを HTML にする小さな変換。
 *   `code`            → <code>
 *   [label](https://) → <a>（外部リンク）
 * それ以外はすべてエスケープするので、JSON に HTML が混ざっても安全。
 * 本文・見出し・リンク文字のハイフン付き英数は、エスケープのあとで一塊にする。
 * href には適用しない。
 */
function inline(text) {
  const re = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let out = "";
  let last = 0;
  for (const m of String(text).matchAll(re)) {
    out += protectHyphenTokens(esc(text.slice(last, m.index)));
    if (m[1] !== undefined) {
      out += `<code>${protectHyphenTokens(esc(m[1]))}</code>`;
    } else {
      out += `<a href="${esc(m[3])}" rel="noopener noreferrer" target="_blank">${protectHyphenTokens(esc(m[2]))}<span class="visually-hidden">（新しいタブで開く）</span></a>`;
    }
    last = m.index + m[0].length;
  }
  out += protectHyphenTokens(esc(text.slice(last)));
  return out;
}

function formatDateJa(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const w = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y}年${m}月${d}日（${w}曜日）`;
}

function formatDateShort(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const w = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")}（${w}）`;
}

/** 番号を 2 桁にする（1 → "01"）。表示用のみで、id や URL には使わない */
function pad2(n) {
  return String(n).padStart(2, "0");
}

function issueHref(date) {
  return `./?date=${encodeURIComponent(date)}`;
}

async function fetchJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${path} を読み込めませんでした（HTTP ${res.status}）`);
  return res.json();
}

function showStatus(message, isError = false) {
  const el = $("status");
  el.hidden = false;
  el.textContent = message;
  el.classList.toggle("status--error", isError);
}

/* ---------- 描画 ---------- */

/** note_type が "caution" のときだけ「注意」。未指定と "info" は「補足」 */
function noteLabel(item) {
  return item.note_type === "caution" ? "注意" : "補足";
}

function isHiddenItem(item) {
  return item?.hidden === true;
}

function visibleItems(section) {
  return (section.items ?? []).filter((item) => !isHiddenItem(item));
}

function visibleSections(sections) {
  return (sections ?? [])
    .map((section) => ({ ...section, items: visibleItems(section) }))
    .filter((section) => section.items.length > 0);
}

function codeKindLabel(code) {
  return code?.kind === "quoted" ? "引用" : "例";
}

function renderCode(code) {
  const lang = code.lang ?? "code";
  const kind = codeKindLabel(code);
  const attribution =
    code.kind === "quoted" && typeof code.attribution === "string" && code.attribution.trim()
      ? `<p class="code__attribution">${esc(code.attribution.trim())}</p>`
      : "";
  return `<figure class="code">
         <figcaption class="code__caption">
           <span class="code__kind">${kind}</span>
           <span class="code__lang">${esc(lang)}</span>
         </figcaption>
         ${attribution}
         <pre class="code__pre" tabindex="0"><code>${esc(code.content.replace(/\n$/, ""))}</code></pre>
       </figure>`;
}

function renderItem(item) {
  const code = item.code ? renderCode(item.code) : "";
  const note = item.note
    ? `<p class="tip__note${item.note_type === "caution" ? " tip__note--caution" : ""}"><span class="tip__note-label">${noteLabel(item)}</span>${inline(item.note)}</p>`
    : "";
  const links = item.links?.length
    ? `<p class="tip__links">${item.links
        .map(
          (l, i) =>
            `<a class="tip__source${i > 0 ? " tip__source--extra" : ""}" href="${esc(l.url)}" rel="noopener noreferrer" target="_blank">${esc(l.label)}<span aria-hidden="true"> ↗</span><span class="visually-hidden">（新しいタブで開く）</span></a>`
        )
        .join("")}</p>`
    : "";

  return `<article class="tip" id="tip-${item.number}" aria-labelledby="tip-${item.number}-title">
      <h3 class="tip__title" id="tip-${item.number}-title"><span class="tip__no">${esc(pad2(item.number))}</span><span class="tip__title-text">${inline(item.title)}</span></h3>
      <p class="tip__summary">${inline(item.summary)}</p>
      ${code}
      ${note}
      ${links}
    </article>`;
}

function renderSections(sections) {
  return visibleSections(sections)
    .map(
      (sec, i) => `<section class="category" aria-labelledby="cat-${i}">
        <h2 class="category__title" id="cat-${i}"><span class="category__name">${protectHyphenTokens(esc(sec.title)).replaceAll("・", "・<wbr />")}</span></h2>
        ${sec.items.map(renderItem).join("\n")}
      </section>`
    )
    .join("\n");
}

/** 号内の目次（記事一覧） */
function renderContents(sections) {
  const items = visibleSections(sections).flatMap((s) => s.items);
  return `<nav class="contents" aria-labelledby="contents-title">
      <h2 class="contents__title" id="contents-title">本日の目次</h2>
      <ol class="contents__list">
        ${items.map((it) => `<li><a href="#tip-${it.number}"><span class="contents__no">${esc(pad2(it.number))}</span><span class="contents__text">${inline(it.title)}</span></a></li>`).join("")}
      </ol>
    </nav>`;
}

function renderPager(prev, next) {
  const prevHtml = prev
    ? `<a class="pager__link pager__link--prev" href="${issueHref(prev.date)}" rel="prev"><span class="pager__dir">◀ 前号</span><span class="pager__date">${formatDateShort(prev.date)}　第${prev.issue}号</span></a>`
    : `<span class="pager__link pager__link--prev pager__link--disabled" aria-disabled="true"><span class="pager__dir">◀ 前号</span><span class="pager__date">（創刊号です）</span></span>`;
  const nextHtml = next
    ? `<a class="pager__link pager__link--next" href="${issueHref(next.date)}" rel="next"><span class="pager__dir">次号 ▶</span><span class="pager__date">${formatDateShort(next.date)}　第${next.issue}号</span></a>`
    : `<span class="pager__link pager__link--next pager__link--disabled" aria-disabled="true"><span class="pager__dir">次号 ▶</span><span class="pager__date">（最新号です）</span></span>`;
  return `<nav class="pager" aria-label="前後の号への移動">
      ${prevHtml}
      <a class="pager__archive" href="#archive">バックナンバー <span aria-hidden="true">↓</span></a>
      ${nextHtml}
    </nav>`;
}

function renderArchive(issues, currentDate) {
  const list = $("archive-list");
  list.innerHTML = issues
    .map((iss) => {
      const current = iss.date === currentDate;
      return `<li class="archive__item${current ? " archive__item--current" : ""}">
          <a href="${issueHref(iss.date)}"${current ? ' aria-current="page"' : ""}>
            <span class="archive__no">第${esc(String(iss.issue))}号</span>
            <time class="archive__date" datetime="${esc(iss.date)}">${formatDateShort(iss.date)}</time>
            <span class="archive__count">${iss.item_count}件</span>
            <span class="archive__cats">${iss.sections.map((c) => `<span class="archive__cat">${esc(c)}</span>`).join('<span class="archive__sep" aria-hidden="true">／</span>')}</span>
          </a>
        </li>`;
    })
    .join("");
  $("archive").hidden = false;
}

function renderIssue(issue, meta, issues) {
  const idx = issues.findIndex((i) => i.date === meta.date);
  const next = idx > 0 ? issues[idx - 1] : null; // 一覧は新しい順
  const prev = idx < issues.length - 1 ? issues[idx + 1] : null;
  const count = visibleSections(issue.sections).reduce((n, s) => n + s.items.length, 0);

  $("issue-meta").innerHTML = `<time datetime="${esc(issue.date)}">${formatDateJa(issue.date)}</time><span>第${meta.issue}号</span><span>全${count}本</span>`;
  document.title = `${SITE_NAME} ${formatDateShort(issue.date)} 第${meta.issue}号`;

  $("issue").innerHTML = `
    ${issue.intro ? `<p class="lead">${inline(issue.intro)}</p>` : ""}
    ${renderContents(issue.sections)}
    ${renderSections(issue.sections)}
    ${renderPager(prev, next)}
  `;
  renderArchive(issues, meta.date);
}

/* ---------- 起動 ---------- */

async function main() {
  try {
    const index = await fetchJson("data/index.json");
    const issues = index.issues ?? [];
    if (issues.length === 0) return showStatus("まだ号がありません。");

    const requested = new URLSearchParams(location.search).get("date");
    let meta = issues[0];
    if (requested) {
      const found = issues.find((i) => i.date === requested);
      if (found) meta = found;
      else showStatus(`${requested} の号は見つからなかったため、最新号（${issues[0].date}）を表示しています。`, true);
    }

    const issue = await fetchJson(`data/${meta.file}`);
    renderIssue(issue, meta, issues);
  } catch (e) {
    console.error(e);
    showStatus(`読み込みに失敗しました：${e.message}`, true);
  }
}

main();
