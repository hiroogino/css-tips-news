(() => {
  // ページ埋め込みの多言語UI辞書（日本語デフォルトにフォールバック）
  const DEFAULT_I18N = {
    menuOpen: "メニューを開く",
    menuClose: "メニューを閉じる",
    copied: "コピーしました",
    copyFailed: "コピーできませんでした",
    bookmarksCountAria: "お気に入り {count}件",
    viewList: "一覧を見る",
    closeToastAria: "通知を閉じる",
    close: "閉じる",
    bookmarkAdd: "お気に入りに追加",
    bookmarkRemove: "お気に入りから外す",
    bookmarkAdded: "お気に入りに追加しました",
    bookmarkRemoved: "お気に入りから外しました",
    bookmarksLoading: "お気に入りを読み込んでいます。",
    bookmarksError: "お気に入りの一覧を読み込めませんでした。時間をおいて再度お試しください。",
    articlesLoading: "記事一覧を読み込んでいます。",
    articlesError: "記事一覧を読み込めませんでした。時間をおいて再度お試しください。",
    all: "すべて",
    articlesCount: "{count}件の記事",
    unknownCategory: "指定されたカテゴリ「{category}」は見つからなかったため、すべての記事を表示しています。",
    emptyCategory: "このカテゴリの記事はまだありません。",
    emptyArticles: "公開中の記事はありません。",
    issueShort: "第{n}号",
    metaSep: " ・ ",
    untranslatedBadge: "日本語",
    untranslatedBanner: "{date} 号は現在日本語版のみ公開しています。",
    untranslatedBannerLink: "日本語版で読む",
    backToTopAria: "ページ上部へ戻る",
    loadMore: "もっと見る（残り {n} 件）",
    searchLabel: "記事を検索",
    searchPlaceholder: "キーワード・プロパティ名で検索（例：grid, popover）",
    searchClear: "検索をクリア",
    emptySearch: "該当する記事がありません",
    clearFilters: "条件をクリア",
  };

  let I18N = DEFAULT_I18N;
  const i18nEl = document.getElementById("site-i18n");
  if (i18nEl?.textContent) {
    try {
      const parsed = JSON.parse(i18nEl.textContent);
      if (parsed && typeof parsed === "object") {
        I18N = { ...DEFAULT_I18N, ...parsed };
      }
    } catch {
      I18N = DEFAULT_I18N;
    }
  }

  const t = (key, vars = {}) => {
    const raw = typeof I18N[key] === "string" ? I18N[key] : DEFAULT_I18N[key] ?? key;
    return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
  };

  // SP ヘッダーメニュー開閉（ODS Header.tsx の挙動に合わせる）
  const header = document.querySelector(".ods-header");
  const menuBtn = header?.querySelector(".ods-header__menu-button");
  const panel = header?.querySelector(".ods-header__panel");
  const backdrop = header?.querySelector(".ods-header__backdrop");

  const closeIconMarkup = `<svg class="ods-header__close-icon" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false"><path d="M1.414 1.414L18.586 18.586" stroke="currentColor" stroke-width="2"></path><path d="M18.586 1.414L1.414 18.586" stroke="currentColor" stroke-width="2"></path></svg>`;
  const barsIconMarkup = `<span class="ods-header__bars" aria-hidden="true"><span class="ods-header__bar-line"></span><span class="ods-header__bar-line"></span><span class="ods-header__bar-line"></span></span>`;

  if (header && menuBtn && panel) {
    let isOpen = false;

    const placeBackdrop = () => {
      if (!backdrop || !isOpen) return;
      backdrop.style.top = `${panel.getBoundingClientRect().bottom}px`;
    };

    const setMenuOpen = (nextOpen, restoreFocus = false) => {
      isOpen = nextOpen;
      header.classList.toggle("ods-header--open", isOpen);
      menuBtn.setAttribute("aria-expanded", String(isOpen));
      menuBtn.setAttribute("aria-label", isOpen ? t("menuClose") : t("menuOpen"));
      menuBtn.innerHTML = isOpen ? closeIconMarkup : barsIconMarkup;
      document.body.style.overflow = isOpen ? "hidden" : "";
      if (isOpen) {
        requestAnimationFrame(placeBackdrop);
      } else if (restoreFocus) {
        menuBtn.focus();
      }
    };

    menuBtn.addEventListener("click", () => setMenuOpen(!isOpen, isOpen));
    backdrop?.addEventListener("click", () => setMenuOpen(false, true));
    panel.addEventListener("click", (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest("a[href]")) {
        setMenuOpen(false, false);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (isOpen && event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false, true);
      }
    });
    window.addEventListener("resize", () => {
      if (isOpen && window.matchMedia("(width >= 769px)").matches) {
        setMenuOpen(false, false);
      } else {
        placeBackdrop();
      }
    });
  }

  // 言語切替メニュー（JS不要で開閉・遷移できる <details> の補助）
  const langSwitchers = document.querySelectorAll("[data-lang-switcher]");
  const syncSwitcherQuery = () => {
    const search = location.search || "";
    document.querySelectorAll("[data-lang-switcher] a[data-preserve-query]").forEach((a) => {
      if (!(a instanceof HTMLAnchorElement)) return;
      const baseHref = a.getAttribute("data-base-href") || a.getAttribute("href") || "";
      if (!a.getAttribute("data-base-href")) a.setAttribute("data-base-href", baseHref.split("?")[0]);
      const cleanBase = a.getAttribute("data-base-href") || "";
      a.setAttribute("href", search ? `${cleanBase}${search}` : cleanBase);
    });
  };
  syncSwitcherQuery();

  langSwitchers.forEach((details) => {
    if (!(details instanceof HTMLDetailsElement)) return;
    details.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a[data-preserve-hash]");
      if (link instanceof HTMLAnchorElement && location.hash) {
        const base = (link.getAttribute("href") || "").split("#")[0];
        link.setAttribute("href", `${base}${location.hash}`);
      }
    });
    document.addEventListener("click", (event) => {
      if (!details.open) return;
      const target = event.target;
      if (target instanceof Node && !details.contains(target)) {
        details.open = false;
      }
    });
    document.addEventListener("keydown", (event) => {
      if (details.open && event.key === "Escape") {
        details.open = false;
        const summary = details.querySelector("summary");
        if (summary instanceof HTMLElement) summary.focus();
      }
    });
  });

  // 未翻訳号からの言語切替時にトップページで短い案内を表示
  const untranslatedNotice = document.querySelector("[data-untranslated-notice]");
  if (untranslatedNotice instanceof HTMLElement) {
    const params = new URLSearchParams(location.search);
    const date = params.get("untranslated");
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const jaRoot = untranslatedNotice.getAttribute("data-ja-root") || "../";
      const textEl = untranslatedNotice.querySelector("[data-untranslated-text]");
      const linkEl = untranslatedNotice.querySelector("[data-untranslated-link]");
      const closeBtn = untranslatedNotice.querySelector("[data-untranslated-close]");
      if (textEl) textEl.textContent = t("untranslatedBanner", { date });
      if (linkEl instanceof HTMLAnchorElement) {
        linkEl.setAttribute("href", `${jaRoot}${date}/`);
        linkEl.textContent = t("untranslatedBannerLink");
      }
      untranslatedNotice.hidden = false;
      if (closeBtn instanceof HTMLButtonElement) {
        closeBtn.addEventListener("click", () => {
          untranslatedNotice.hidden = true;
          params.delete("untranslated");
          const nextSearch = params.toString();
          const nextUrl = `${location.pathname}${nextSearch ? `?${nextSearch}` : ""}${location.hash}`;
          history.replaceState(null, "", nextUrl);
        });
      }
    }
  }

  // CodeSnippet コピーボタン
  const copyButtons = document.querySelectorAll("[data-copy-snippet]");
  copyButtons.forEach((btn) => {
    let timer = null;
    btn.addEventListener("click", async () => {
      const figure = btn.closest(".ods-snippet");
      const codeEl = figure?.querySelector(".ods-snippet__code code");
      const statusEl = figure?.querySelector(".ods-snippet__status");
      if (!codeEl) return;
      const text = codeEl.textContent ?? "";
      let ok = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          ok = document.execCommand("copy");
        } catch {
          ok = false;
        }
        ta.remove();
      }
      if (statusEl) {
        statusEl.textContent = ok ? t("copied") : t("copyFailed");
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          statusEl.textContent = "";
        }, 2000);
      }
    });
  });

  // お気に入り（localStorage に記事IDだけを残す。全言語で共通）
  const BOOKMARKS_KEY = "cssTipsBookmarksV1";
  const ARTICLE_ID_RE = /^\d{4}-\d{2}-\d{2}-\d{2}$/;
  const memoryIds = [];
  let storageAvailable = null;

  const canUseLocalStorage = () => {
    if (storageAvailable !== null) return storageAvailable;
    try {
      const storage = window.localStorage;
      const probe = "__cssTipsBookmarksProbe";
      storage.setItem(probe, "1");
      storage.removeItem(probe);
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    return storageAvailable;
  };

  const normalizeIds = (rawList) => {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
      if (typeof item === "string" && ARTICLE_ID_RE.test(item) && !seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    }
    return out;
  };

  const readBookmarkIds = () => {
    if (!canUseLocalStorage()) return [...memoryIds];
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_KEY);
      if (!raw) return [];
      return normalizeIds(JSON.parse(raw));
    } catch {
      return [];
    }
  };

  const writeBookmarkIds = (ids) => {
    const next = normalizeIds(ids);
    if (!canUseLocalStorage()) {
      memoryIds.splice(0, memoryIds.length, ...next);
      return next;
    }
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    } catch {
      memoryIds.splice(0, memoryIds.length, ...next);
    }
    return next;
  };

  const isSaved = (id) => readBookmarkIds().includes(id);

  const toggleBookmarkId = (id) => {
    if (!ARTICLE_ID_RE.test(id)) return false;
    const current = readBookmarkIds();
    const exists = current.includes(id);
    const next = exists ? current.filter((x) => x !== id) : [...current, id];
    writeBookmarkIds(next);
    return !exists;
  };

  const updateCountIndicators = () => {
    const count = readBookmarkIds().length;
    document.querySelectorAll("[data-bookmark-count]").forEach((el) => {
      if (count > 0) {
        el.hidden = false;
        el.textContent = String(count);
        el.setAttribute("aria-label", t("bookmarksCountAria", { count }));
      } else {
        el.hidden = true;
        el.textContent = "";
        el.removeAttribute("aria-label");
      }
    });
  };

  const bookmarksPageHref = () => {
    const headerLink = document.querySelector('.ods-header__link[href$="bookmarks.html"]');
    const href = headerLink?.getAttribute("href");
    return href || "./bookmarks.html";
  };

  let toastTimer = null;
  let toastEl = null;
  let syncBackToTopToastOffset = () => {};
  let refreshCardReveal = () => {};

  const ensureToast = () => {
    if (toastEl instanceof HTMLElement) return toastEl;
    toastEl = document.createElement("div");
    toastEl.className = "site-toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.setAttribute("aria-atomic", "true");
    toastEl.hidden = true;
    document.body.appendChild(toastEl);
    return toastEl;
  };

  const hideToast = () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (toastEl instanceof HTMLElement) {
      toastEl.hidden = true;
      toastEl.replaceChildren();
    }
    syncBackToTopToastOffset();
  };

  const showToast = ({ message, showLink = false }) => {
    const el = ensureToast();
    el.replaceChildren();

    const inner = document.createElement("div");
    inner.className = "site-toast__inner";

    const text = document.createElement("p");
    text.className = "site-toast__message";
    text.textContent = message;
    inner.appendChild(text);

    const actions = document.createElement("div");
    actions.className = "site-toast__actions";

    if (showLink) {
      const link = document.createElement("a");
      link.className = "ods-link site-toast__link";
      link.href = bookmarksPageHref();
      link.textContent = t("viewList");
      actions.appendChild(link);
    }

    const closeBtn = document.createElement("button");
    closeBtn.className = "site-toast__close";
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", t("closeToastAria"));
    closeBtn.textContent = t("close");
    closeBtn.addEventListener("click", hideToast);
    actions.appendChild(closeBtn);

    inner.appendChild(actions);
    el.appendChild(inner);
    el.hidden = false;
    syncBackToTopToastOffset();

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      hideToast();
    }, 4000);
  };

  const syncToggleButton = (btn) => {
    const id = btn.getAttribute("data-bookmark-toggle");
    if (!id) return;
    const saved = isSaved(id);
    const label = saved ? t("bookmarkRemove") : t("bookmarkAdd");
    btn.setAttribute("aria-pressed", saved ? "true" : "false");
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
  };

  const syncAllToggles = () => {
    document.querySelectorAll("[data-bookmark-toggle]").forEach(syncToggleButton);
  };

  const esc = (str) =>
    String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  const INLINE_RE = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

  const inlineHtml = (text) => {
    const src = String(text ?? "");
    let out = "";
    let last = 0;
    for (const m of src.matchAll(INLINE_RE)) {
      out += esc(src.slice(last, m.index));
      if (m[1] !== undefined) {
        out += `<code class="site-inline-code">${esc(m[1])}</code>`;
      } else {
        out += `<a class="ods-link" href="${esc(m[3])}" rel="noopener noreferrer" target="_blank">${esc(m[2])}</a>`;
      }
      last = m.index + m[0].length;
    }
    out += esc(src.slice(last));
    return out;
  };

  const headingHtml = (text) => {
    const src = String(text ?? "");
    let out = "";
    let last = 0;
    for (const m of src.matchAll(INLINE_RE)) {
      out += esc(src.slice(last, m.index));
      if (m[1] !== undefined) {
        out += `<code class="site-inline-code">${esc(m[1])}</code>`;
      } else {
        out += esc(m[2]);
      }
      last = m.index + m[0].length;
    }
    out += esc(src.slice(last));
    return out;
  };

  const renderCategoryTagList = (categoryIds, labels, hrefPrefix) => {
    const ids = Array.isArray(categoryIds) ? categoryIds.filter((id) => typeof id === "string" && id) : [];
    if (ids.length === 0) return null;
    const wrap = document.createElement("p");
    wrap.className = "site-category-tags";
    for (const id of ids) {
      const link = document.createElement("a");
      link.className = "site-category-tag";
      link.href = `${hrefPrefix}articles.html?category=${encodeURIComponent(id)}`;
      link.textContent = labels.get(id) || id;
      wrap.appendChild(link);
    }
    return wrap;
  };

  const appendUntranslatedBadge = (container, article) => {
    if (article?.translated !== false) return;
    const badge = document.createElement("span");
    badge.className = "site-lang-badge";
    badge.textContent = t("untranslatedBadge");
    container.append(" ", badge);
  };

  const bookmarksRoot = document.querySelector("[data-bookmarks-root]");

  const renderBookmarksPage = async () => {
    if (!(bookmarksRoot instanceof HTMLElement)) return;
    const statusEl = bookmarksRoot.querySelector("[data-bookmarks-status]");
    const emptyEl = bookmarksRoot.querySelector("[data-bookmarks-empty]");
    const listEl = bookmarksRoot.querySelector("[data-bookmarks-list]");
    const articlesSrc = bookmarksRoot.getAttribute("data-articles-src") || "./data/articles.json";
    const latestHref = bookmarksRoot.getAttribute("data-latest-href") || "./";

    const showStatus = (message) => {
      if (statusEl instanceof HTMLElement) {
        statusEl.hidden = false;
        statusEl.textContent = message;
      }
      if (emptyEl instanceof HTMLElement) emptyEl.hidden = true;
      if (listEl instanceof HTMLElement) {
        listEl.hidden = true;
        listEl.replaceChildren();
      }
    };

    showStatus(t("bookmarksLoading"));

    let articles = [];
    let categoryRows = [];
    try {
      const res = await fetch(articlesSrc, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      articles = Array.isArray(json?.articles) ? json.articles : [];
      categoryRows = Array.isArray(json?.categories) ? json.categories : [];
    } catch {
      showStatus(t("bookmarksError"));
      return;
    }

    const categoryLabels = new Map();
    for (const row of categoryRows) {
      if (row && typeof row.id === "string" && typeof row.label === "string") {
        categoryLabels.set(row.id, row.label);
      }
    }

    const byId = new Map();
    for (const article of articles) {
      if (article && typeof article.id === "string" && ARTICLE_ID_RE.test(article.id)) {
        byId.set(article.id, article);
      }
    }

    const savedIds = readBookmarkIds();
    const matched = savedIds.map((id) => byId.get(id)).filter(Boolean);
    matched.sort((a, b) => {
      const dateCmp = String(b.date ?? "").localeCompare(String(a.date ?? ""));
      if (dateCmp) return dateCmp;
      return Number(a.number ?? 0) - Number(b.number ?? 0);
    });

    if (statusEl instanceof HTMLElement) statusEl.hidden = true;

    if (matched.length === 0) {
      if (listEl instanceof HTMLElement) {
        listEl.hidden = true;
        listEl.replaceChildren();
      }
      if (emptyEl instanceof HTMLElement) {
        emptyEl.hidden = false;
        const latestLink = emptyEl.querySelector("a.ods-button");
        if (latestLink instanceof HTMLAnchorElement) latestLink.href = latestHref;
      }
      return;
    }

    if (emptyEl instanceof HTMLElement) emptyEl.hidden = true;
    if (!(listEl instanceof HTMLElement)) return;
    listEl.hidden = false;
    listEl.replaceChildren();

    for (const article of matched) {
      const li = document.createElement("li");
      const card = document.createElement("article");
      card.className = "ods-card site-bookmark-card";
      card.setAttribute("data-article-id", article.id);

      const meta = document.createElement("p");
      meta.className = "site-bookmark-card__meta";
      const date = typeof article.date === "string" ? article.date : "";
      const issue = article.issue != null ? t("issueShort", { n: article.issue }) : "";
      const section = typeof article.section === "string" ? article.section : "";
      meta.textContent = [date, issue, section].filter(Boolean).join(t("metaSep"));
      appendUntranslatedBadge(meta, article);

      const title = document.createElement("h2");
      title.className = "ods-heading ods-heading--3";
      const link = document.createElement("a");
      link.className = "ods-link";
      const href =
        typeof article.url === "string" && article.url
          ? article.url
          : `./${date}/#tip-${article.number ?? ""}`;
      link.href = href;
      if (article.translated === false) {
        link.setAttribute("lang", "ja");
        link.setAttribute("hreflang", "ja");
      }
      link.innerHTML = headingHtml(article.title ?? "");
      title.appendChild(link);

      const summary = document.createElement("p");
      summary.className = "site-bookmark-card__summary";
      if (article.translated === false) summary.setAttribute("lang", "ja");
      summary.innerHTML = inlineHtml(article.summary ?? "");

      const tags = renderCategoryTagList(article.categories, categoryLabels, "./");

      const actions = document.createElement("div");
      actions.className = "site-bookmark-card__actions";
      const removeBtn = document.createElement("button");
      removeBtn.className = "ods-button ods-button--secondary";
      removeBtn.type = "button";
      removeBtn.setAttribute("data-bookmark-remove", article.id);
      removeBtn.setAttribute("aria-label", t("bookmarkRemove"));
      removeBtn.textContent = t("bookmarkRemove");
      actions.appendChild(removeBtn);

      card.append(meta, title, summary, actions);
      if (tags) card.appendChild(tags);
      li.appendChild(card);
      listEl.appendChild(li);
    }
  };

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const toggleBtn = target.closest("[data-bookmark-toggle]");
    if (toggleBtn instanceof HTMLButtonElement) {
      const id = toggleBtn.getAttribute("data-bookmark-toggle");
      if (!id) return;
      const nextSaved = toggleBookmarkId(id);
      syncAllToggles();
      updateCountIndicators();
      showToast({
        message: nextSaved ? t("bookmarkAdded") : t("bookmarkRemoved"),
        showLink: nextSaved,
      });
      return;
    }

    const removeBtn = target.closest("[data-bookmark-remove]");
    if (removeBtn instanceof HTMLButtonElement) {
      const id = removeBtn.getAttribute("data-bookmark-remove");
      if (!id) return;
      writeBookmarkIds(readBookmarkIds().filter((x) => x !== id));
      syncAllToggles();
      updateCountIndicators();
      showToast({
        message: t("bookmarkRemoved"),
        showLink: false,
      });
      renderBookmarksPage().then(() => refreshCardReveal());
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== BOOKMARKS_KEY) return;
    syncAllToggles();
    updateCountIndicators();
    if (bookmarksRoot) renderBookmarksPage().then(() => refreshCardReveal());
  });

  const articlesRoot = document.querySelector("[data-articles-root]");

  const articlesPageHref = (categoryId, query = "") => {
    const params = new URLSearchParams();
    const q = String(query ?? "");
    if (q.trim()) {
      params.set("q", q);
    } else if (categoryId) {
      params.set("category", categoryId);
    }
    const qs = params.toString();
    return qs ? `articles.html?${qs}` : "articles.html";
  };

  const normalizeSearchText = (value) => String(value ?? "").normalize("NFKC").toLowerCase();

  const splitSearchTerms = (query) =>
    normalizeSearchText(query)
      .split(/[\s\u3000]+/u)
      .filter(Boolean);

  const queryForUrl = (query) => {
    const value = String(query ?? "");
    return value.trim() ? value : "";
  };

  const isSearchActive = (query) => splitSearchTerms(query).length > 0;

  const renderArticlesPage = async () => {
    if (!(articlesRoot instanceof HTMLElement)) return;
    const filtersEl = articlesRoot.querySelector("[data-articles-filters]");
    const countEl = articlesRoot.querySelector("[data-articles-count]");
    const statusEl = articlesRoot.querySelector("[data-articles-status]");
    const listEl = articlesRoot.querySelector("[data-articles-list]");
    const loadMoreBtn = articlesRoot.querySelector("[data-articles-load-more]");
    const loadMoreWrap = articlesRoot.querySelector("[data-articles-load-more-wrap]");
    const searchForm = articlesRoot.querySelector("[data-articles-search]");
    const searchInput = articlesRoot.querySelector("[data-articles-search-input]");
    const searchClearBtn = articlesRoot.querySelector("[data-articles-search-clear]");
    const emptyEl = articlesRoot.querySelector("[data-articles-empty]");
    const emptyClearBtn = articlesRoot.querySelector("[data-articles-empty-clear]");
    const articlesSrc = articlesRoot.getAttribute("data-articles-src") || "./data/articles.json";
    const ARTICLES_PAGE_SIZE = 24;
    let visibleLimit = ARTICLES_PAGE_SIZE;
    let selectedCategory = "";
    let searchQuery = "";

    const setLoadMoreVisible = (visible, remaining = 0) => {
      if (loadMoreBtn instanceof HTMLButtonElement) {
        loadMoreBtn.hidden = !visible;
        if (visible) loadMoreBtn.textContent = t("loadMore", { n: remaining });
      }
      if (loadMoreWrap instanceof HTMLElement) loadMoreWrap.hidden = !visible;
    };

    const applyArticlesPaging = () => {
      if (!(listEl instanceof HTMLElement)) {
        setLoadMoreVisible(false);
        return;
      }
      const items = [...listEl.children].filter((el) => el instanceof HTMLElement);
      items.forEach((li, index) => {
        li.hidden = index >= visibleLimit;
      });
      const remaining = Math.max(0, items.length - visibleLimit);
      setLoadMoreVisible(remaining > 0, remaining);
    };

    const showStatus = (message) => {
      if (statusEl instanceof HTMLElement) {
        statusEl.hidden = false;
        statusEl.textContent = message;
      }
    };

    showStatus(t("articlesLoading"));

    let articles = [];
    let categoryRows = [];
    try {
      const res = await fetch(articlesSrc, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      articles = Array.isArray(json?.articles) ? json.articles : [];
      categoryRows = Array.isArray(json?.categories) ? json.categories : [];
    } catch {
      showStatus(t("articlesError"));
      return;
    }

    const categoryLabels = new Map();
    const validIds = new Set();
    for (const row of categoryRows) {
      if (row && typeof row.id === "string" && typeof row.label === "string") {
        validIds.add(row.id);
        categoryLabels.set(row.id, row.label);
      }
    }

    const published = articles.filter((a) => a && typeof a.id === "string" && ARTICLE_ID_RE.test(a.id));
    const counts = new Map();
    for (const id of validIds) counts.set(id, 0);
    for (const article of published) {
      if (!Array.isArray(article.categories)) continue;
      for (const id of article.categories) {
        if (counts.has(id)) counts.set(id, counts.get(id) + 1);
      }
    }

    if (filtersEl instanceof HTMLElement && categoryRows.length > 0) {
      filtersEl.replaceChildren();
      const makeChip = (id, label, count) => {
        const btn = document.createElement("button");
        btn.className = "site-filter-chip";
        btn.type = "button";
        btn.setAttribute("data-category-filter", id);
        btn.setAttribute("aria-pressed", "false");
        btn.textContent = `${label} (${count})`;
        return btn;
      };
      filtersEl.appendChild(makeChip("", t("all"), published.length));
      for (const row of categoryRows) {
        filtersEl.appendChild(makeChip(row.id, row.label, counts.get(row.id) ?? 0));
      }
    }

    const readRequestedCategory = () => {
      const raw = new URLSearchParams(location.search).get("category");
      if (raw === null || raw === "") return { id: "", unknown: false };
      if (validIds.has(raw)) return { id: raw, unknown: false };
      return { id: "", unknown: true, raw };
    };

    const readRequestedQuery = () => new URLSearchParams(location.search).get("q") ?? "";

    const articleSearchHaystack = (article) => {
      const labels = Array.isArray(article.categories)
        ? article.categories.map((id) => categoryLabels.get(id) || id)
        : [];
      return normalizeSearchText([article.title, article.summary, ...labels].filter(Boolean).join(" "));
    };

    const articleMatchesQuery = (article, terms) => {
      if (terms.length === 0) return true;
      const haystack = articleSearchHaystack(article);
      return terms.every((term) => haystack.includes(term));
    };

    const syncSearchClearButton = () => {
      if (!(searchClearBtn instanceof HTMLButtonElement) || !(searchInput instanceof HTMLInputElement)) return;
      searchClearBtn.hidden = searchInput.value.length === 0;
    };

    const setEmptyStateVisible = (visible) => {
      if (emptyEl instanceof HTMLElement) emptyEl.hidden = !visible;
    };

    const revealFilteredCards = () => {
      refreshCardReveal();
      requestAnimationFrame(() => {
        refreshCardReveal();
        const viewportH = window.innerHeight || 0;
        document.querySelectorAll(".site-article-card").forEach((card) => {
          if (!(card instanceof HTMLElement)) return;
          if (card.closest("[hidden]")) return;
          if (!card.classList.contains("is-card-pending")) return;
          const rect = card.getBoundingClientRect();
          if (rect.bottom > 0 && rect.top < viewportH) {
            card.classList.remove("is-card-pending", "is-card-revealing");
            card.style.removeProperty("opacity");
            card.style.removeProperty("transform");
          }
        });
      });
    };

    const syncSearchChrome = (searching) => {
      articlesRoot.classList.toggle("is-searching", searching);
      if (filtersEl instanceof HTMLElement) filtersEl.hidden = searching;
      if (emptyClearBtn instanceof HTMLButtonElement) {
        emptyClearBtn.textContent = searching ? t("searchClear") : t("clearFilters");
      }
    };

    const applyFilter = (categoryId, { unknown = false, unknownRaw = "", query = searchQuery } = {}) => {
      visibleLimit = ARTICLES_PAGE_SIZE;
      const selected = categoryId && validIds.has(categoryId) ? categoryId : "";
      selectedCategory = selected;
      searchQuery = String(query ?? "");
      const terms = splitSearchTerms(searchQuery);
      const searching = terms.length > 0;
      syncSearchChrome(searching);
      if (filtersEl instanceof HTMLElement) {
        filtersEl.querySelectorAll("[data-category-filter]").forEach((btn) => {
          if (!(btn instanceof HTMLButtonElement)) return;
          const id = btn.getAttribute("data-category-filter") || "";
          btn.setAttribute("aria-pressed", id === selected ? "true" : "false");
        });
      }

      const visible = published.filter((article) => {
        if (!searching && selected && !(Array.isArray(article.categories) && article.categories.includes(selected))) {
          return false;
        }
        return articleMatchesQuery(article, terms);
      });

      if (countEl instanceof HTMLElement) {
        countEl.textContent = t("articlesCount", { count: visible.length });
      }

      const hasActiveFilters = Boolean(selected) || searching;
      if (unknown && !searching) {
        showStatus(t("unknownCategory", { category: unknownRaw }));
        setEmptyStateVisible(false);
      } else if (visible.length === 0 && hasActiveFilters) {
        if (statusEl instanceof HTMLElement) {
          statusEl.hidden = true;
          statusEl.textContent = "";
        }
        setEmptyStateVisible(true);
      } else if (visible.length === 0) {
        showStatus(t("emptyArticles"));
        setEmptyStateVisible(false);
      } else if (statusEl instanceof HTMLElement) {
        statusEl.hidden = true;
        statusEl.textContent = "";
        setEmptyStateVisible(false);
      } else {
        setEmptyStateVisible(false);
      }

      if (!(listEl instanceof HTMLElement)) {
        setLoadMoreVisible(false);
        return;
      }
      listEl.hidden = visible.length === 0;
      listEl.replaceChildren();

      for (const article of visible) {
        const li = document.createElement("li");
        const card = document.createElement("article");
        card.className = "ods-card site-article-card";
        card.setAttribute("data-article-id", article.id);
        if (Array.isArray(article.categories)) {
          card.setAttribute("data-categories", article.categories.join(" "));
        }

        const head = document.createElement("div");
        head.className = "site-article-card__head";

        const meta = document.createElement("p");
        meta.className = "site-article-card__meta";
        const date = typeof article.date === "string" ? article.date : "";
        const issue = article.issue != null ? t("issueShort", { n: article.issue }) : "";
        const hasTipPage = typeof article.url === "string" && article.url.startsWith("./tips/");
        if (hasTipPage && date && issue) {
          meta.append(document.createTextNode(date + t("metaSep")));
          const issueLink = document.createElement("a");
          issueLink.className = "ods-link tp-issue-link";
          issueLink.href = "./" + date + "/#tip-" + (article.number ?? "");
          issueLink.textContent = issue;
          meta.append(issueLink);
        } else {
          meta.textContent = [date, issue].filter(Boolean).join(t("metaSep"));
        }
        appendUntranslatedBadge(meta, article);

        const bookmarkBtn = document.createElement("button");
        bookmarkBtn.className = "site-bookmark-toggle";
        bookmarkBtn.type = "button";
        bookmarkBtn.setAttribute("data-bookmark-toggle", article.id);
        bookmarkBtn.setAttribute("aria-pressed", "false");
        bookmarkBtn.setAttribute("aria-label", t("bookmarkAdd"));
        bookmarkBtn.setAttribute("title", t("bookmarkAdd"));
        bookmarkBtn.innerHTML = `<svg class="site-bookmark-toggle__icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="site-bookmark-toggle__heart" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
        syncToggleButton(bookmarkBtn);

        head.append(meta, bookmarkBtn);

        const title = document.createElement("h2");
        title.className = "ods-heading ods-heading--3";
        const link = document.createElement("a");
        link.className = "ods-link";
        const href =
          typeof article.url === "string" && article.url
            ? article.url
            : `./${date}/#tip-${article.number ?? ""}`;
        link.href = href;
        if (article.translated === false) {
          link.setAttribute("lang", "ja");
          link.setAttribute("hreflang", "ja");
        }
        link.innerHTML = headingHtml(article.title ?? "");
        title.appendChild(link);

        const summary = document.createElement("p");
        summary.className = "site-article-card__summary";
        if (article.translated === false) summary.setAttribute("lang", "ja");
        summary.innerHTML = inlineHtml(article.summary ?? "");

        card.append(head, title, summary);
        const tags = renderCategoryTagList(article.categories, categoryLabels, "./");
        if (tags) card.appendChild(tags);
        li.appendChild(card);
        listEl.appendChild(li);
      }
      applyArticlesPaging();
      revealFilteredCards();
    };

    const writeArticlesUrl = (categoryId, query, mode) => {
      const next = articlesPageHref(categoryId, queryForUrl(query));
      const current = `${location.pathname.split("/").pop() || "articles.html"}${location.search}`;
      if (current !== next) {
        const state = { category: categoryId || "", q: queryForUrl(query) };
        if (mode === "replace") history.replaceState(state, "", next);
        else history.pushState(state, "", next);
      }
      syncSwitcherQuery();
    };

    const applySearchQuery = (query, { syncInput = false } = {}) => {
      searchQuery = String(query ?? "");
      if (syncInput && searchInput instanceof HTMLInputElement) searchInput.value = searchQuery;
      syncSearchClearButton();
    };

    const syncFromLocation = (mode = "none") => {
      const requested = readRequestedCategory();
      const requestedQuery = readRequestedQuery();
      applySearchQuery(requestedQuery, { syncInput: true });
      applyFilter(requested.id, {
        unknown: requested.unknown,
        unknownRaw: requested.raw || "",
        query: requestedQuery,
      });
      if (mode !== "none") {
        const nextCategory = requested.unknown ? "" : requested.id;
        writeArticlesUrl(nextCategory, requestedQuery, "replace");
      } else {
        syncSwitcherQuery();
      }
    };

    if (searchForm instanceof HTMLFormElement) {
      searchForm.hidden = false;
      searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
      });
    }
    if (searchInput instanceof HTMLInputElement) {
      searchInput.placeholder = t("searchPlaceholder");
      const searchLabel = searchForm?.querySelector("label[for='articles-search']");
      if (searchLabel) searchLabel.textContent = t("searchLabel");
    }
    if (searchClearBtn instanceof HTMLButtonElement) {
      searchClearBtn.setAttribute("aria-label", t("searchClear"));
    }
    if (emptyEl instanceof HTMLElement) {
      const emptyMessage = emptyEl.querySelector("[data-articles-empty-message]");
      if (emptyMessage) emptyMessage.textContent = t("emptySearch");
    }
    if (emptyClearBtn instanceof HTMLButtonElement) {
      emptyClearBtn.textContent = t("clearFilters");
    }

    if (searchInput instanceof HTMLInputElement) {
      searchInput.addEventListener("input", () => {
        applySearchQuery(searchInput.value);
        writeArticlesUrl(selectedCategory, searchQuery, "replace");
        applyFilter(selectedCategory, { query: searchQuery });
      });
    }

    if (searchClearBtn instanceof HTMLButtonElement) {
      searchClearBtn.addEventListener("click", () => {
        applySearchQuery("", { syncInput: true });
        writeArticlesUrl(selectedCategory, "", "replace");
        applyFilter(selectedCategory, { query: "" });
        if (searchInput instanceof HTMLInputElement) searchInput.focus();
      });
    }

    if (emptyClearBtn instanceof HTMLButtonElement) {
      emptyClearBtn.addEventListener("click", () => {
        const searching = isSearchActive(searchQuery);
        applySearchQuery("", { syncInput: true });
        if (searching) {
          writeArticlesUrl(selectedCategory, "", "replace");
          applyFilter(selectedCategory, { query: "" });
        } else {
          writeArticlesUrl("", "", "replace");
          applyFilter("", { query: "" });
        }
        if (searchInput instanceof HTMLInputElement) searchInput.focus();
      });
    }

    if (filtersEl instanceof HTMLElement) {
      filtersEl.addEventListener("click", (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const btn = target.closest("[data-category-filter]");
        if (!(btn instanceof HTMLButtonElement)) return;
        const id = btn.getAttribute("data-category-filter") || "";
        writeArticlesUrl(id, searchQuery, "push");
        applyFilter(id, { query: searchQuery });
      });
    }

    if (loadMoreBtn instanceof HTMLButtonElement) {
      loadMoreBtn.addEventListener("click", () => {
        visibleLimit += ARTICLES_PAGE_SIZE;
        applyArticlesPaging();
        revealFilteredCards();
      });
    }

    window.addEventListener("popstate", () => {
      if (!articlesRoot.isConnected) return;
      syncFromLocation("none");
    });

    syncFromLocation("replace");
  };

  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const backToTopBtn = document.querySelector("[data-back-to-top]");
  const BACK_TO_TOP_THRESHOLD = 400;

  const setBackToTopVisible = (visible) => {
    if (!(backToTopBtn instanceof HTMLButtonElement)) return;
    if (visible) {
      backToTopBtn.hidden = false;
      backToTopBtn.inert = false;
    } else {
      if (document.activeElement === backToTopBtn) {
        const skip = document.querySelector(".site-skip-link");
        if (skip instanceof HTMLElement) skip.focus();
      }
      backToTopBtn.hidden = true;
      backToTopBtn.inert = true;
    }
  };

  syncBackToTopToastOffset = () => {
    if (!(backToTopBtn instanceof HTMLButtonElement)) return;
    const toastVisible = toastEl instanceof HTMLElement && !toastEl.hidden;
    backToTopBtn.classList.toggle("site-back-to-top--toast", toastVisible);
    if (toastVisible) {
      const height = Math.ceil(toastEl.getBoundingClientRect().height);
      backToTopBtn.style.setProperty("--site-toast-offset", `${height}px`);
    } else {
      backToTopBtn.style.removeProperty("--site-toast-offset");
    }
  };

  const updateBackToTop = () => {
    setBackToTopVisible(window.scrollY >= BACK_TO_TOP_THRESHOLD);
    syncBackToTopToastOffset();
  };

  if (backToTopBtn instanceof HTMLButtonElement) {
    backToTopBtn.setAttribute("aria-label", t("backToTopAria"));
    backToTopBtn.addEventListener("click", () => {
      const reduce = prefersReducedMotion();
      window.scrollTo({ top: 0, left: 0, behavior: reduce ? "auto" : "smooth" });
      const main = document.getElementById("main");
      if (main instanceof HTMLElement) {
        if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
        main.focus({ preventScroll: true });
      }
    });
    window.addEventListener("scroll", updateBackToTop, { passive: true });
    window.addEventListener("resize", syncBackToTopToastOffset);
    updateBackToTop();
  }

  const CARD_SELECTOR =
    ".site-latest-card, .site-article-card, .tip-card, .site-bookmark-card, .ods-list__date-item";
  let cardRevealObserver = null;
  let cardRevealSafetyTimer = null;
  const revealedCards = new WeakSet();

  const collectCards = () =>
    [...document.querySelectorAll(CARD_SELECTOR)].filter((el) => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.closest("[hidden]")) return false;
      return true;
    });

  const canUseCardReveal = () =>
    typeof IntersectionObserver === "function" && !prefersReducedMotion();

  const clearCardRevealState = (card) => {
    card.classList.remove("is-card-pending", "is-card-revealing");
    card.style.removeProperty("opacity");
    card.style.removeProperty("transform");
  };

  const showCardsImmediately = (cards) => {
    document.documentElement.classList.remove("js-card-reveal");
    for (const card of cards) {
      clearCardRevealState(card);
      revealedCards.add(card);
    }
    document.querySelectorAll(".is-card-pending, .is-card-revealing").forEach((el) => {
      if (el instanceof HTMLElement) clearCardRevealState(el);
    });
  };

  const disconnectCardReveal = () => {
    if (cardRevealObserver) {
      cardRevealObserver.disconnect();
      cardRevealObserver = null;
    }
    if (cardRevealSafetyTimer) {
      clearTimeout(cardRevealSafetyTimer);
      cardRevealSafetyTimer = null;
    }
  };

  const revealCard = (card) => {
    if (!(card instanceof HTMLElement)) return;
    revealedCards.add(card);
    card.classList.remove("is-card-pending");
    card.classList.add("is-card-revealing");
    const finish = () => {
      card.classList.remove("is-card-revealing");
      card.removeEventListener("transitionend", onEnd);
    };
    const onEnd = (event) => {
      if (event.target !== card) return;
      if (event.propertyName && event.propertyName !== "opacity" && event.propertyName !== "transform") return;
      finish();
    };
    card.addEventListener("transitionend", onEnd);
    window.setTimeout(finish, 500);
  };

  const revealStuckVisibleCards = () => {
    const viewportH = window.innerHeight || 0;
    for (const card of collectCards()) {
      if (!card.classList.contains("is-card-pending")) continue;
      const rect = card.getBoundingClientRect();
      const inView = rect.bottom > 0 && rect.top < viewportH;
      if (!inView) continue;
      if (cardRevealObserver) cardRevealObserver.unobserve(card);
      revealCard(card);
    }
  };

  refreshCardReveal = () => {
    disconnectCardReveal();
    const cards = collectCards();

    if (!canUseCardReveal() || cards.length === 0) {
      showCardsImmediately(cards);
      return;
    }

    document.documentElement.classList.add("js-card-reveal");

    const viewportH = window.innerHeight || 0;
    const deferred = [];
    for (const card of cards) {
      if (revealedCards.has(card)) {
        clearCardRevealState(card);
        continue;
      }
      const top = card.getBoundingClientRect().top;
      if (top < viewportH * 1.08) {
        revealedCards.add(card);
        clearCardRevealState(card);
      } else {
        card.classList.remove("is-card-revealing");
        card.classList.add("is-card-pending");
        deferred.push(card);
      }
    }

    if (deferred.length === 0) return;

    cardRevealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const card = entry.target;
          if (!(card instanceof HTMLElement)) continue;
          cardRevealObserver?.unobserve(card);
          revealCard(card);
        }
      },
      { root: null, rootMargin: "0px 0px -5% 0px", threshold: 0 }
    );
    for (const card of deferred) cardRevealObserver.observe(card);

    cardRevealSafetyTimer = window.setTimeout(revealStuckVisibleCards, 900);
  };

  window.addEventListener(
    "scroll",
    () => {
      revealStuckVisibleCards();
    },
    { passive: true }
  );

  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => {
    refreshCardReveal();
  });

  syncAllToggles();
  updateCountIndicators();
  if (bookmarksRoot) {
    renderBookmarksPage().then(() => refreshCardReveal());
  } else if (articlesRoot) {
    renderArticlesPage().then(() => refreshCardReveal());
  } else {
    refreshCardReveal();
  }
})();
