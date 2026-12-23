(() => {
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
      menuBtn.setAttribute("aria-label", isOpen ? "メニューを閉じる" : "メニューを開く");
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
        statusEl.textContent = ok ? "コピーしました" : "コピーできませんでした";
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          statusEl.textContent = "";
        }, 2000);
      }
    });
  });

  // お気に入り（localStorage に記事IDだけを残す）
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

  const normalizeIds = (value) => {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    const ids = [];
    for (const item of value) {
      if (typeof item !== "string" || !ARTICLE_ID_RE.test(item) || seen.has(item)) continue;
      seen.add(item);
      ids.push(item);
    }
    return ids;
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
    memoryIds.splice(0, memoryIds.length, ...next);
    if (!canUseLocalStorage()) return false;
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  };

  const isSaved = (id) => readBookmarkIds().includes(id);

  const setSaved = (id, saved) => {
    if (!ARTICLE_ID_RE.test(id)) return readBookmarkIds();
    const current = readBookmarkIds().filter((item) => item !== id);
    if (saved) current.push(id);
    writeBookmarkIds(current);
    return current;
  };

  const updateCountIndicators = () => {
    const count = readBookmarkIds().length;
    document.querySelectorAll("[data-bookmark-count]").forEach((el) => {
      if (count > 0) {
        el.hidden = false;
        el.textContent = String(count);
        el.setAttribute("aria-label", `お気に入り ${count}件`);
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

  const ensureToast = () => {
    if (toastEl instanceof HTMLElement) return toastEl;
    toastEl = document.createElement("div");
    toastEl.className = "site-bookmark-toast";
    toastEl.hidden = true;
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.setAttribute("data-bookmark-toast", "");
    document.body.appendChild(toastEl);
    toastEl.addEventListener("click", (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-bookmark-toast-close]")) {
        hideToast();
      }
    });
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
  };

  const showToast = ({ message, showListLink }) => {
    const el = ensureToast();
    el.replaceChildren();

    const text = document.createElement("p");
    text.className = "site-bookmark-toast__text";
    text.textContent = message;
    el.appendChild(text);

    const actions = document.createElement("div");
    actions.className = "site-bookmark-toast__actions";

    if (showListLink) {
      const link = document.createElement("a");
      link.className = "ods-link";
      link.href = bookmarksPageHref();
      link.textContent = "一覧を見る";
      actions.appendChild(link);
    }

    const closeBtn = document.createElement("button");
    closeBtn.className = "site-bookmark-toast__close";
    closeBtn.type = "button";
    closeBtn.setAttribute("data-bookmark-toast-close", "");
    closeBtn.setAttribute("aria-label", "通知を閉じる");
    closeBtn.textContent = "閉じる";
    actions.appendChild(closeBtn);
    el.appendChild(actions);

    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      hideToast();
    }, 4000);
  };

  const syncToggleButton = (btn) => {
    const id = btn.getAttribute("data-bookmark-toggle");
    if (!id) return;
    const saved = isSaved(id);
    const label = saved ? "お気に入りから外す" : "お気に入りに追加";
    btn.setAttribute("aria-pressed", saved ? "true" : "false");
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
  };

  const syncAllToggles = () => {
    document.querySelectorAll("[data-bookmark-toggle]").forEach((btn) => {
      if (btn instanceof HTMLButtonElement) syncToggleButton(btn);
    });
  };

  const esc = (str) =>
    String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  const inlineHtml = (text) => {
    const src = String(text ?? "");
    const re = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    let out = "";
    let last = 0;
    for (const m of src.matchAll(re)) {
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
    const re = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    let out = "";
    let last = 0;
    for (const m of src.matchAll(re)) {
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

    showStatus("お気に入りを読み込んでいます。");

    let articles = [];
    let categoryRows = [];
    try {
      const res = await fetch(articlesSrc, { credentials: "same-origin" });
      if (!res.ok) throw new Error("bad status");
      const json = await res.json();
      articles = Array.isArray(json?.articles) ? json.articles : [];
      categoryRows = Array.isArray(json?.categories) ? json.categories : [];
    } catch {
      showStatus("お気に入りの一覧を読み込めませんでした。時間をおいて再度お試しください。");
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
      const issue = article.issue != null ? `第${article.issue}号` : "";
      const section = typeof article.section === "string" ? article.section : "";
      meta.textContent = [date, issue, section].filter(Boolean).join(" ・ ");

      const title = document.createElement("h2");
      title.className = "ods-heading ods-heading--3";
      const link = document.createElement("a");
      link.className = "ods-link";
      const href =
        typeof article.url === "string" && article.url
          ? article.url
          : `./${date}/#tip-${article.number ?? ""}`;
      link.href = href;
      link.innerHTML = headingHtml(article.title ?? "");
      title.appendChild(link);

      const summary = document.createElement("p");
      summary.className = "site-bookmark-card__summary";
      summary.innerHTML = inlineHtml(article.summary ?? "");

      const tags = renderCategoryTagList(article.categories, categoryLabels, "./");

      const actions = document.createElement("div");
      actions.className = "site-bookmark-card__actions";
      const removeBtn = document.createElement("button");
      removeBtn.className = "site-bookmark-remove";
      removeBtn.type = "button";
      removeBtn.setAttribute("data-bookmark-remove", article.id);
      removeBtn.setAttribute("aria-label", "お気に入りから外す");
      removeBtn.textContent = "お気に入りから外す";
      actions.appendChild(removeBtn);

      card.append(meta, title, summary);
      if (tags) card.appendChild(tags);
      card.appendChild(actions);
      li.appendChild(card);
      listEl.appendChild(li);
    }
  };

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const toggle = target.closest("[data-bookmark-toggle]");
    if (toggle instanceof HTMLButtonElement) {
      const id = toggle.getAttribute("data-bookmark-toggle");
      if (!id) return;
      const nextSaved = !isSaved(id);
      setSaved(id, nextSaved);
      syncToggleButton(toggle);
      updateCountIndicators();
      showToast({
        message: nextSaved ? "お気に入りに追加しました" : "お気に入りから外しました",
        showListLink: nextSaved,
      });
      if (bookmarksRoot) renderBookmarksPage();
      return;
    }

    const remove = target.closest("[data-bookmark-remove]");
    if (remove instanceof HTMLButtonElement) {
      const id = remove.getAttribute("data-bookmark-remove");
      if (!id) return;
      setSaved(id, false);
      updateCountIndicators();
      showToast({
        message: "お気に入りから外しました",
        showListLink: false,
      });
      renderBookmarksPage();
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== BOOKMARKS_KEY && event.key !== null) return;
    syncAllToggles();
    updateCountIndicators();
    if (bookmarksRoot) renderBookmarksPage();
  });

  const articlesRoot = document.querySelector("[data-articles-root]");

  const articlesPageHref = (categoryId) => {
    const path = "articles.html";
    if (!categoryId) return path;
    return `${path}?category=${encodeURIComponent(categoryId)}`;
  };

  const renderArticlesPage = async () => {
    if (!(articlesRoot instanceof HTMLElement)) return;
    const filtersEl = articlesRoot.querySelector("[data-articles-filters]");
    const countEl = articlesRoot.querySelector("[data-articles-count]");
    const statusEl = articlesRoot.querySelector("[data-articles-status]");
    const listEl = articlesRoot.querySelector("[data-articles-list]");
    const articlesSrc = articlesRoot.getAttribute("data-articles-src") || "./data/articles.json";

    const showStatus = (message) => {
      if (statusEl instanceof HTMLElement) {
        statusEl.hidden = false;
        statusEl.textContent = message;
      }
    };

    showStatus("記事一覧を読み込んでいます。");

    let articles = [];
    let categoryRows = [];
    try {
      const res = await fetch(articlesSrc, { credentials: "same-origin" });
      if (!res.ok) throw new Error("bad status");
      const json = await res.json();
      articles = Array.isArray(json?.articles) ? json.articles : [];
      categoryRows = Array.isArray(json?.categories) ? json.categories : [];
    } catch {
      showStatus("記事一覧を読み込めませんでした。時間をおいて再度お試しください。");
      return;
    }

    const categories = [];
    const categoryLabels = new Map();
    const validIds = new Set();
    for (const row of categoryRows) {
      if (!row || typeof row.id !== "string" || typeof row.label !== "string") continue;
      categories.push({ id: row.id, label: row.label });
      categoryLabels.set(row.id, row.label);
      validIds.add(row.id);
    }

    const published = articles.filter(
      (article) => article && typeof article.id === "string" && ARTICLE_ID_RE.test(article.id)
    );

    const counts = new Map(categories.map((c) => [c.id, 0]));
    for (const article of published) {
      for (const id of Array.isArray(article.categories) ? article.categories : []) {
        if (counts.has(id)) counts.set(id, counts.get(id) + 1);
      }
    }

    if (filtersEl instanceof HTMLElement) {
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
      filtersEl.appendChild(makeChip("", "すべて", published.length));
      for (const cat of categories) {
        filtersEl.appendChild(makeChip(cat.id, cat.label, counts.get(cat.id) ?? 0));
      }
    }

    const readRequestedCategory = () => {
      const raw = new URLSearchParams(location.search).get("category");
      if (raw == null || raw === "") return { id: "", unknown: false };
      if (validIds.has(raw)) return { id: raw, unknown: false };
      return { id: "", unknown: true, raw };
    };

    const applyFilter = (categoryId, { unknown = false, unknownRaw = "" } = {}) => {
      const selected = categoryId && validIds.has(categoryId) ? categoryId : "";
      if (filtersEl instanceof HTMLElement) {
        filtersEl.querySelectorAll("[data-category-filter]").forEach((btn) => {
          if (!(btn instanceof HTMLButtonElement)) return;
          const id = btn.getAttribute("data-category-filter") || "";
          btn.setAttribute("aria-pressed", id === selected ? "true" : "false");
        });
      }

      const visible = selected
        ? published.filter((article) => Array.isArray(article.categories) && article.categories.includes(selected))
        : published;

      if (countEl instanceof HTMLElement) {
        countEl.textContent = `${visible.length}件の記事`;
      }

      if (unknown) {
        showStatus(`指定されたカテゴリ「${unknownRaw}」は見つからなかったため、すべての記事を表示しています。`);
      } else if (visible.length === 0) {
        showStatus(selected ? "このカテゴリの記事はまだありません。" : "公開中の記事はありません。");
      } else if (statusEl instanceof HTMLElement) {
        statusEl.hidden = true;
        statusEl.textContent = "";
      }

      if (!(listEl instanceof HTMLElement)) return;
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
        const issue = article.issue != null ? `第${article.issue}号` : "";
        meta.textContent = [date, issue].filter(Boolean).join(" ・ ");

        const bookmarkBtn = document.createElement("button");
        bookmarkBtn.className = "site-bookmark-toggle";
        bookmarkBtn.type = "button";
        bookmarkBtn.setAttribute("data-bookmark-toggle", article.id);
        bookmarkBtn.setAttribute("aria-pressed", "false");
        bookmarkBtn.setAttribute("aria-label", "お気に入りに追加");
        bookmarkBtn.setAttribute("title", "お気に入りに追加");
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
        link.innerHTML = headingHtml(article.title ?? "");
        title.appendChild(link);

        const summary = document.createElement("p");
        summary.className = "site-article-card__summary";
        summary.innerHTML = inlineHtml(article.summary ?? "");

        card.append(head, title, summary);
        const tags = renderCategoryTagList(article.categories, categoryLabels, "./");
        if (tags) card.appendChild(tags);
        li.appendChild(card);
        listEl.appendChild(li);
      }
    };

    const writeCategoryUrl = (categoryId, mode) => {
      const next = articlesPageHref(categoryId);
      const current = `${location.pathname.split("/").pop() || "articles.html"}${location.search}`;
      if (current === next) return;
      if (mode === "replace") history.replaceState({ category: categoryId || "" }, "", next);
      else history.pushState({ category: categoryId || "" }, "", next);
    };

    const syncFromLocation = (mode = "none") => {
      const requested = readRequestedCategory();
      applyFilter(requested.id, { unknown: requested.unknown, unknownRaw: requested.raw || "" });
      if (requested.unknown && mode !== "none") writeCategoryUrl("", "replace");
      else if (!requested.unknown && requested.id === "" && location.search && mode !== "none") {
        writeCategoryUrl("", "replace");
      }
    };

    if (filtersEl instanceof HTMLElement) {
      filtersEl.addEventListener("click", (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const btn = target.closest("[data-category-filter]");
        if (!(btn instanceof HTMLButtonElement)) return;
        const id = btn.getAttribute("data-category-filter") || "";
        writeCategoryUrl(id, "push");
        applyFilter(id);
      });
    }

    window.addEventListener("popstate", () => {
      if (!articlesRoot.isConnected) return;
      syncFromLocation("none");
    });

    const initial = readRequestedCategory();
    applyFilter(initial.id, { unknown: initial.unknown, unknownRaw: initial.raw || "" });
    if (initial.unknown || ((new URLSearchParams(location.search).get("category") ?? "") === "" && location.search)) {
      writeCategoryUrl("", "replace");
    }
  };

  syncAllToggles();
  updateCountIndicators();
  if (bookmarksRoot) renderBookmarksPage();
  if (articlesRoot) renderArticlesPage();
})();
