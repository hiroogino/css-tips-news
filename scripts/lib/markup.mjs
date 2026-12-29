/**
 * 静的 HTML 生成用のテキスト変換。
 * JSON のインライン記法（`code` と [label](url)）だけを HTML にし、それ以外はエスケープする。
 */

export function esc(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const INLINE_RE = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

/** 本文向け。インラインコードと Markdown リンクを変換する。 */
export function inlineHtml(text, { codeClass = "site-inline-code" } = {}) {
  const src = String(text ?? "");
  let out = "";
  let last = 0;
  for (const m of src.matchAll(INLINE_RE)) {
    out += esc(src.slice(last, m.index));
    if (m[1] !== undefined) {
      out += `<code class="${codeClass}">${esc(m[1])}</code>`;
    } else {
      out += `<a class="ods-link" href="${esc(m[3])}" rel="noopener noreferrer" target="_blank">${esc(m[2])}</a>`;
    }
    last = m.index + m[0].length;
  }
  out += esc(src.slice(last));
  return out;
}

/** 見出し向け。リンク記法は文字だけ残し、コードはインラインコードにする。 */
export function headingInline(text) {
  const src = String(text ?? "");
  let out = "";
  let last = 0;
  for (const m of src.matchAll(INLINE_RE)) {
    out += formatHeadingText(src.slice(last, m.index));
    if (m[1] !== undefined) {
      out += `<code class="site-inline-code">${esc(m[1])}</code>`;
    } else {
      out += formatHeadingText(m[2]);
    }
    last = m.index + m[0].length;
  }
  out += formatHeadingText(src.slice(last));
  return out;
}

/**
 * 見出しのプレーンテキストに <wbr> と site-keep を入れる。
 * 中黒「・」はカタカナ語に含めず、確認案どおり「語・」の直後で折れるようにする。
 * 日付とカタカナ語は一塊にする。数字＋空白＋カタカナ語（例: 7 パターン）も一塊にする。
 */
export function formatHeadingText(text) {
  const src = String(text ?? "");
  if (!src) return "";
  // U+30FB の「・」はカタカナブロックに含まれるが、行頭に落とさないよう区切りとして扱う
  const re =
    /(\d{4}-\d{2}-\d{2})|([\u30A1-\u30FA\u30FC-\u30FF]{2,})|([・：:、。])|(\s+)|([^・：:、。\s\u30A1-\u30FA\u30FC-\u30FF]+)|([\u30A1-\u30FA\u30FC-\u30FF])/g;
  const tokens = [...src.matchAll(re)].map((m) => {
    if (m[1]) return { type: "date", text: m[1] };
    if (m[2]) return { type: "kata", text: m[2] };
    if (m[3]) return { type: "punct", text: m[3] };
    if (m[4]) return { type: "space", text: m[4] };
    if (m[5]) return { type: "text", text: m[5] };
    return { type: "kana", text: m[6] };
  });
  let out = "";
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    const after = tokens[i + 2];
    if (t.type === "text" && /^\d+$/.test(t.text) && next?.type === "space" && after?.type === "kata") {
      out += `<span class="site-keep">${esc(t.text + next.text + after.text)}</span>`;
      i += 2;
      continue;
    }
    if (t.type === "date" || t.type === "kata") {
      out += `<span class="site-keep">${esc(t.text)}</span>`;
    } else if (t.type === "punct" || t.type === "space") {
      out += `${esc(t.text)}<wbr>`;
    } else {
      out += esc(t.text);
    }
  }
  return out;
}

export function langLabel(lang) {
  const raw = String(lang ?? "code").trim();
  if (!raw) return "CODE";
  if (/^(js|javascript)$/i.test(raw)) return "JS";
  if (/^(ts|typescript)$/i.test(raw)) return "TS";
  if (/^html?$/i.test(raw)) return "HTML";
  if (/^css$/i.test(raw)) return "CSS";
  return raw.toUpperCase();
}

/**
 * meta description / JSON-LD 向け。Markdown 記号を除いたプレーンテキストにする。
 * インラインコードの中身とリンクのラベルは残し、バッククォート・強調記号・リンク記法だけを外す。
 */
export function plainTextFromMarkdown(text) {
  let src = String(text ?? "");
  src = src.replace(/`([^`]+)`/g, "$1");
  src = src.replaceAll("`", "");
  src = src.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1");
  src = src.replace(/\*\*([^*]+)\*\*/g, "$1");
  src = src.replace(/__([^_]+)__/g, "$1");
  src = src.replaceAll("**", "");
  src = src.replaceAll("__", "");
  return src.replace(/\s+/g, " ").trim();
}

export function firstSentence(text, lang = "ja") {
  const src = String(text ?? "").trim();
  if (!src) return "";
  if (lang === "ja" || lang === "zh-hans") {
    const m = src.match(/^[\s\S]*?[。．]/);
    return (m ? m[0] : src).trim();
  }
  // 英語・韓国語など：インラインコード（`...`）内のドットを避けて最初の文末で切る
  let inCode = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "`") {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (ch === "。" || ch === "．") {
      return src.slice(0, i + 1).trim();
    }
    if (ch === "." || ch === "!" || ch === "?") {
      const next = src[i + 1];
      if (next === undefined || /\s/.test(next)) {
        return src.slice(0, i + 1).trim();
      }
    }
  }
  return src;
}

export function highlightCode(lang, content) {
  const src = String(content ?? "").replace(/\n$/, "");
  const kind = String(lang ?? "").toLowerCase();
  if (kind === "css") return highlightCss(src);
  if (kind === "html" || kind === "htm") return highlightHtml(src);
  return esc(src);
}

function highlightCss(src) {
  return src
    .split("\n")
    .map((line) => highlightCssLine(line))
    .join("\n");
}

function highlightCssLine(line) {
  if (/^\s*\/\*/.test(line) || /^\s*\*/.test(line)) return esc(line);
  const brace = line.match(/^(\s*)(.*?)(\s*\{.*)$/);
  if (brace && !/^\s*[\w-]+\s*:/.test(line)) {
    return `${esc(brace[1])}<span class="ods-snippet__sel">${esc(brace[2])}</span>${esc(brace[3])}`;
  }
  const prop = line.match(/^(\s*)([-\w]+)(\s*:\s*)(.*)$/);
  if (prop) {
    return `${esc(prop[1])}<span class="ods-snippet__prop">${esc(prop[2])}</span>${esc(prop[3])}<span class="ods-snippet__val">${esc(prop[4])}</span>`;
  }
  if (/^\s*\}/.test(line) || /^\s*$/.test(line)) return esc(line);
  if (line.trim()) return `<span class="ods-snippet__sel">${esc(line)}</span>`;
  return esc(line);
}

function highlightHtml(src) {
  return src.replace(/<!--[\s\S]*?-->|<\/?[^>]+>|[^<]+/g, (chunk) => {
    if (chunk.startsWith("<!--")) return esc(chunk);
    if (chunk.startsWith("<")) return highlightHtmlTag(chunk);
    return esc(chunk);
  });
}

function highlightHtmlTag(tag) {
  const m = tag.match(/^(<\/?)([^\s/>]+)([\s\S]*?)(\/?)(>)$/);
  if (!m) return esc(tag);
  const [, open, name, rest, selfClose, close] = m;
  let out = `<span class="ods-snippet__sel">${esc(open + name)}</span>`;
  const attrRe = /([^\s=]+)(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+)?|(\s+)/g;
  for (const a of rest.matchAll(attrRe)) {
    if (a[4]) {
      out += esc(a[4]);
      continue;
    }
    out += `<span class="ods-snippet__prop">${esc(a[1])}</span>`;
    if (a[2]) out += esc(a[2]);
    if (a[3]) out += `<span class="ods-snippet__val">${esc(a[3])}</span>`;
  }
  out += `<span class="ods-snippet__sel">${esc(selfClose + close)}</span>`;
  return out;
}
