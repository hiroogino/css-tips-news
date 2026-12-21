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
})();
