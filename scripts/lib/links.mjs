/**
 * リンク確認の共通処理。
 * - URL の正規化、X のポスト ID / アカウント抽出
 * - t.co の展開、HTTP 確認、X 投稿の oEmbed 確認
 */

export const DEFAULT_TIMEOUT_MS = 15000;
export const USER_AGENT =
  "Mozilla/5.0 (compatible; CSS-HTML-Tips-check/1.0; +https://github.com/hiroogino/css-tips-news)";

const X_HOSTS = new Set([
  "x.com",
  "www.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
  "mobile.x.com",
]);

export function parseUrl(raw) {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

export function isTcoUrl(raw) {
  const u = parseUrl(raw);
  if (!u) return false;
  return u.hostname === "t.co" || u.hostname === "www.t.co";
}

export function extractXPost(raw) {
  const u = parseUrl(raw);
  if (!u || !X_HOSTS.has(u.hostname.toLowerCase())) return null;
  const m = u.pathname.match(/^\/([^/]+)\/status(?:es)?\/(\d+)/i);
  if (!m) return null;
  return { account: m[1], postId: m[2] };
}

export function extractXAccount(raw) {
  const post = extractXPost(raw);
  if (post) return post.account;
  const u = parseUrl(raw);
  if (!u || !X_HOSTS.has(u.hostname.toLowerCase())) return null;
  const m = u.pathname.match(/^\/([^/]+)\/?$/);
  if (!m) return null;
  const name = m[1];
  if (["home", "explore", "search", "i", "intent", "share", "hashtag"].includes(name.toLowerCase())) return null;
  return name;
}

export function normalizeUrl(raw) {
  const u = parseUrl(raw);
  if (!u) return String(raw).trim();
  u.hash = "";
  u.hostname = u.hostname.toLowerCase();
  if ((u.protocol === "https:" && u.port === "443") || (u.protocol === "http:" && u.port === "80")) u.port = "";
  if (u.pathname.length > 1 && u.pathname.endsWith("/")) u.pathname = u.pathname.slice(0, -1);
  const post = extractXPost(u.toString());
  if (post) return `https://x.com/${post.account.toLowerCase()}/status/${post.postId}`;
  return u.toString();
}

export function collectIssueLinks(issue, file) {
  const rows = [];
  for (const [si, sec] of (issue.sections ?? []).entries()) {
    for (const [ii, item] of (sec.items ?? []).entries()) {
      for (const [li, link] of (item.links ?? []).entries()) {
        if (!link?.url) continue;
        rows.push({
          file,
          date: issue.date,
          section: sec.title,
          number: item.number,
          title: item.title,
          hidden: item.hidden === true,
          label: link.label,
          url: link.url,
          where: `sections[${si}].items[${ii}].links[${li}]`,
        });
      }
    }
  }
  return rows;
}

async function fetchWithTimeout(url, { timeoutMs = DEFAULT_TIMEOUT_MS, method = "GET", redirect = "follow" } = {}) {
  const res = await fetch(url, {
    method,
    redirect,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "*/*",
    },
  });
  return res;
}

export async function expandUrl(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const chain = [url];
  let current = url;
  for (let i = 0; i < 8; i++) {
    let res;
    try {
      res = await fetchWithTimeout(current, { timeoutMs, method: "GET", redirect: "manual" });
    } catch (e) {
      return { ok: false, url, finalUrl: current, chain, error: e.name === "TimeoutError" || e.name === "AbortError" ? "タイムアウト" : e.message };
    }
    const status = res.status;
    const location = res.headers.get("location");
    if (status >= 300 && status < 400 && location) {
      current = new URL(location, current).toString();
      chain.push(current);
      continue;
    }
    return { ok: status >= 200 && status < 400, url, finalUrl: current, chain, status, error: status >= 400 ? `HTTP ${status}` : null };
  }
  return { ok: false, url, finalUrl: current, chain, error: "リダイレクトが多すぎます" };
}

export async function checkHttp(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  let target = url;
  let expansion = null;
  if (isTcoUrl(url)) {
    expansion = await expandUrl(url, timeoutMs);
    if (!expansion.ok && expansion.error && !expansion.status) {
      return {
        url,
        checkedUrl: url,
        expandedUrl: expansion.finalUrl,
        ok: false,
        status: expansion.status ?? null,
        error: `t.co を展開できませんでした（${expansion.error}）`,
      };
    }
    target = expansion.finalUrl || url;
  }

  const tryOnce = async (method) => {
    const res = await fetchWithTimeout(target, { timeoutMs, method, redirect: "follow" });
    return res;
  };

  try {
    let res;
    try {
      res = await tryOnce("HEAD");
      if (res.status === 405 || res.status === 501 || res.status === 403) {
        res = await tryOnce("GET");
      }
    } catch {
      res = await tryOnce("GET");
    }
    const finalUrl = res.url || target;
    const ok = res.status >= 200 && res.status < 400;
    return {
      url,
      checkedUrl: target,
      expandedUrl: isTcoUrl(url) ? target : finalUrl !== url ? finalUrl : null,
      ok,
      status: res.status,
      error: ok ? null : `HTTP ${res.status}`,
    };
  } catch (e) {
    const timedOut = e.name === "TimeoutError" || e.name === "AbortError";
    return {
      url,
      checkedUrl: target,
      expandedUrl: isTcoUrl(url) ? target : null,
      ok: false,
      status: null,
      error: timedOut ? "タイムアウト" : e.message,
    };
  }
}

export async function checkXPostPublic(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const post = extractXPost(url);
  if (!post) return { applicable: false, ok: true, status: null, error: null };
  const endpoint = `https://publish.twitter.com/oembed?omit_script=true&url=${encodeURIComponent(`https://x.com/${post.account}/status/${post.postId}`)}`;
  try {
    const res = await fetchWithTimeout(endpoint, { timeoutMs, method: "GET", redirect: "follow" });
    if (res.status === 404) {
      return { applicable: true, ok: false, status: 404, error: "Xの投稿が見つからないか、公開されていません" };
    }
    if (res.status < 200 || res.status >= 400) {
      return { applicable: true, ok: false, status: res.status, error: `oEmbed が HTTP ${res.status} を返しました` };
    }
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== "object") {
      return { applicable: true, ok: false, status: res.status, error: "oEmbed の応答を読めませんでした" };
    }
    return { applicable: true, ok: true, status: res.status, error: null, author: data.author_name ?? null };
  } catch (e) {
    const timedOut = e.name === "TimeoutError" || e.name === "AbortError";
    return { applicable: true, ok: false, status: null, error: timedOut ? "oEmbed がタイムアウトしました" : e.message };
  }
}

export async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }
  const n = Math.max(1, Math.min(limit, items.length || 1));
  await Promise.all(Array.from({ length: n }, run));
  return results;
}
