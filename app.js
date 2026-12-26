(() => {
  const { PROJECTS, FILTER_CATEGORIES, AI_QUICK_PROMPTS } = window.PORTFOLIO_DATA;

  // ─── App State ───────────────────────────────────────────────────────────
  const state = {
    category: 'All',
    query: '',
    view: 'grid',
    activeCaseIndex: -1,
    activeSlideIndex: 0,
    matchedIds: new Set(),
    aiProvider: localStorage.getItem('portfolio_ai_provider') || 'gemini',
    aiApiKey: localStorage.getItem('portfolio_ai_key') || '',
  };

  // ─── DOM References ──────────────────────────────────────────────────────
  const el = {
    filterPills: document.getElementById('filterPills'),
    worksGrid: document.getElementById('worksGrid'),
    emptyState: document.getElementById('emptyState'),
    aiBanner: document.getElementById('aiBanner'),
    aiBannerText: document.getElementById('aiBannerText'),
    aiSearchInput: document.getElementById('aiSearchInput'),
    inlineSearchWrap: document.getElementById('inlineSearchWrap'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    themeToggle: document.getElementById('themeToggle'),
    themeIconMoon: document.getElementById('themeIconMoon'),
    themeIconSun: document.getElementById('themeIconSun'),
    toast: document.getElementById('toast'),
    // Case Study Modal
    caseModal: document.getElementById('caseModal'),
    caseUrlBar: document.getElementById('caseUrlBar'),
    caseCopyBtn: document.getElementById('caseCopyBtn'),
    caseCloseBtn: document.getElementById('caseCloseBtn'),
    caseScreenshotWrap: document.getElementById('caseScreenshotWrap'),
    caseGalleryMeta: document.getElementById('caseGalleryMeta'),
    caseThumbs: document.getElementById('caseThumbs'),
    caseAvatar: document.getElementById('caseAvatar'),
    caseTitle: document.getElementById('caseTitle'),
    caseMetaLine: document.getElementById('caseMetaLine'),
    caseTags: document.getElementById('caseTags'),
    caseDesc: document.getElementById('caseDesc'),
    caseHighlights: document.getElementById('caseHighlights'),
    caseAiInsight: document.getElementById('caseAiInsight'),
    caseLiveCta: document.getElementById('caseLiveCta'),
    casePrevBtn: document.getElementById('casePrevBtn'),
    caseNextBtn: document.getElementById('caseNextBtn'),
    caseIndexLabel: document.getElementById('caseIndexLabel'),
    caseAskAiBtn: document.getElementById('caseAskAiBtn'),
    // AI Modal
    aiModal: document.getElementById('aiModal'),
    openAiBtn: document.getElementById('openAiBtn'),
    aiCloseBtn: document.getElementById('aiCloseBtn'),
    aiMessages: document.getElementById('aiMessages'),
    aiPrompts: document.getElementById('aiPrompts'),
    aiForm: document.getElementById('aiForm'),
    aiInput: document.getElementById('aiInput'),
    aiSettingsToggle: document.getElementById('aiSettingsToggle'),
    aiSettingsBar: document.getElementById('aiSettingsBar'),
    aiProviderSelect: document.getElementById('aiProviderSelect'),
    aiApiKeyInput: document.getElementById('aiApiKeyInput'),
    aiSaveKeyBtn: document.getElementById('aiSaveKeyBtn'),
    aiEngineMode: document.getElementById('aiEngineMode'),
  };

  // ─── Utilities ───────────────────────────────────────────────────────────
  let toastTimer;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function formatSimpleMarkdown(text) {
    return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code style="font-family:var(--font-mono);font-size:0.9em;padding:1px 5px;border-radius:4px;background:var(--accent-soft);">$1</code>')
      .replace(/\n/g, '<br/>');
  }

  function buildFallbackMarkup(p) {
    return `
      <div class="work-fallback" style="--fallback-a:${p.fallbackA};--fallback-b:${p.fallbackB};">
        <div class="work-fallback-top">
          <span>${escapeHtml(p.domain)}</span>
          <span>● Live</span>
        </div>
        <div>
          <div class="work-fallback-title">${escapeHtml(p.name)}</div>
          <div class="work-fallback-sub">${escapeHtml(p.tagline)}</div>
        </div>
        <div class="work-fallback-bars" aria-hidden="true"><span></span><span></span><span></span></div>
      </div>
    `;
  }

  // ─── Theme Toggle ────────────────────────────────────────────────────────
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const dark = theme === 'dark';
    el.themeIconMoon.style.display = dark ? 'none' : 'block';
    el.themeIconSun.style.display = dark ? 'block' : 'none';
    localStorage.setItem('portfolio_theme', theme);
  }

  applyTheme(localStorage.getItem('portfolio_theme') || 'light');

  el.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  // ─── Semantic Search & Scoring Engine ────────────────────────────────────
  const SYNONYM_MAP = {
    food: ['cafe', 'pizza', 'pizzeria', 'shake', 'thickshake', 'waffle', 'milk', 'dairy', 'menu', 'restaurant', 'dining', 'dessert', 'ghee', 'coffee', 'bistro'],
    cafe: ['coffee', 'bistro', 'food', 'menu', 'nagpur', 'boho', 'tray', 'dineout'],
    nagpur: ['fruffles', 'classmatecafe', 'dfornopizzeria', 'nandanvan', 'tiranga'],
    dairy: ['milk', 'ghee', 'farm', 'hingoli', 'buffalo', 'cow', 'bottle'],
    dashboard: ['portal', 'admin', 'analytics', 'staffdesk', 'support', 'ticket', 'telemetry', 'sheets', 'operations', 'enterprise', 'rbac'],
    support: ['helpdesk', 'ticket', 'azadi', 'sheets', 'telemetry', 'routing', 'sla', 'analytics'],
    ai: ['chakravyuh', 'crm', 'automation', 'whatsapp', 'marketing', 'funnel', 'analytics', 'smart', 'routing', 'ads', 'growth'],
    marketing: ['ads', 'meta', 'google', 'growth', 'osk', 'funnel', 'crm', 'leads', 'chakravyuh', 'campaign'],
    ecommerce: ['store', 'shop', 'order', 'ordering', 'cart', 'tray', 'subscription', 'dairy', 'pizza', 'shake', 'd2c', 'whatsapp'],
    portfolio: ['executive', 'piush', 'bhandari', 'engineering', 'water', 'resume', 'profile', 'leader'],
    mobile: ['app', 'menu', 'qr', 'whatsapp', 'tray', 'responsive', 'studio', 'ordering'],
    website: ['landing', 'agency', 'portfolio', 'brand', 'flagship', 'editorial'],
    whatsapp: ['chakravyuh', 'justfarm', 'fruffles', 'oskgrowth', 'piushbhandari'],
  };

  function tokenizeQuery(q) {
    return q
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(
        (t) =>
          t.length > 1 &&
          ![
            'the', 'and', 'for', 'show', 'me', 'all', 'find', 'list', 'which', 'are', 'with',
            'best', 'sites', 'site', 'website', 'websites', 'projects', 'project', 'like',
            'can', 'you', 'give', 'have', 'that', 'this', 'from', 'what', 'about',
          ].includes(t)
      );
  }

  function scoreProjects(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    if (!q) return [];

    const tokens = tokenizeQuery(q);
    const expanded = new Set(tokens);
    tokens.forEach((tok) => {
      if (SYNONYM_MAP[tok]) SYNONYM_MAP[tok].forEach((s) => expanded.add(s));
      Object.entries(SYNONYM_MAP).forEach(([k, vals]) => {
        if (vals.includes(tok)) {
          expanded.add(k);
          vals.forEach((v) => expanded.add(v));
        }
      });
    });

    return PROJECTS.map((p) => {
      const haystack = [
        p.id,
        p.name,
        p.domain,
        p.tagline,
        p.description,
        p.location,
        p.primaryCategory,
        ...p.categories,
        ...p.tags,
        ...p.highlights,
      ]
        .join(' ')
        .toLowerCase();

      let score = 0;
      if (haystack.includes(q)) score += 12;
      tokens.forEach((t) => {
        if (p.name.toLowerCase().includes(t) || p.domain.toLowerCase().includes(t)) score += 8;
        else if (haystack.includes(t)) score += 4;
      });
      expanded.forEach((t) => {
        if (!tokens.includes(t) && haystack.includes(t)) score += 1.5;
      });

      return { project: p, score };
    })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
  }

  // ─── Render Filter Pills ─────────────────────────────────────────────────
  function getCategoryCount(cat) {
    if (cat === 'All') return PROJECTS.length;
    return PROJECTS.filter((p) => p.categories.includes(cat)).length;
  }

  function renderFilterPills() {
    if (!el.filterPills) return;
    el.filterPills.innerHTML = FILTER_CATEGORIES.map((cat) => {
      const active = state.category === cat;
      const count = getCategoryCount(cat);
      return `
        <button
          type="button"
          role="tab"
          aria-selected="${active}"
          class="filter-pill ${active ? 'active' : ''}"
          data-category="${escapeHtml(cat)}"
        >
          <span>${escapeHtml(cat)}</span>
          <span class="pill-count">${count}</span>
        </button>
      `;
    }).join('');

    el.filterPills.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.category = btn.dataset.category;
        renderFilterPills();
        renderWorks();
      });
    });
  }

  // ─── Render Project Grid / Index ─────────────────────────────────────────
  function getVisibleProjects() {
    let list =
      state.category === 'All'
        ? [...PROJECTS]
        : PROJECTS.filter((p) => p.categories.includes(state.category));

    state.matchedIds = new Set();

    if (state.query.trim()) {
      const scored = scoreProjects(state.query);
      const idOrder = new Map(scored.map((s, idx) => [s.project.id, idx]));
      list = list
        .filter((p) => idOrder.has(p.id))
        .sort((a, b) => idOrder.get(a.id) - idOrder.get(b.id));
      scored.forEach((s) => state.matchedIds.add(s.project.id));
    }

    return list;
  }

  function renderWorks() {
    const visible = getVisibleProjects();
    el.worksGrid.classList.toggle('is-index', state.view === 'index');

    if (state.query.trim()) {
      el.aiBanner.classList.add('visible');
      el.aiBannerText.innerHTML = visible.length
        ? `Matched <strong>${visible.length}</strong> ${visible.length === 1 ? 'project' : 'projects'} for "<strong>${escapeHtml(state.query)}</strong>"`
        : `No match for "<strong>${escapeHtml(state.query)}</strong>"`;
    } else {
      el.aiBanner.classList.remove('visible');
    }

    if (visible.length === 0) {
      el.worksGrid.innerHTML = '';
      el.emptyState.classList.add('visible');
      return;
    }

    el.emptyState.classList.remove('visible');
    el.worksGrid.innerHTML = visible
      .map((p, i) => {
        const fullIdx = PROJECTS.findIndex((x) => x.id === p.id);
        const isMatch = state.matchedIds.has(p.id);
        const delay = Math.min(i * 40, 320);

        return `
          <article class="work-card ${isMatch ? 'is-ai-match' : ''}" style="animation-delay:${delay}ms;">
            <div
              class="work-stage"
              role="button"
              tabindex="0"
              data-open-case="${fullIdx}"
              aria-label="Inspect ${escapeHtml(p.name)}"
            >
              <span class="stage-match-pill">✦ AI match</span>
              <span class="stage-overlay-pill">
                View project
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M7 17L17 7M7 7h10v10" />
                </svg>
              </span>
              ${
                p.gallery && p.gallery.length > 1
                  ? `<span class="stage-screens-badge">${p.gallery.length} screens</span>`
                  : p.loginProtected
                    ? `<span class="stage-screens-badge">Login portal</span>`
                    : ''
              }
              <div class="work-frame">
                <img
                  src="${escapeHtml(p.preview)}"
                  alt="${escapeHtml(p.name)} website preview"
                  loading="eager"
                  decoding="sync"
                  onerror="this.parentElement.innerHTML = decodeURIComponent(this.dataset.fallback)"
                  data-fallback="${encodeURIComponent(buildFallbackMarkup(p))}"
                />
              </div>
            </div>

            <div class="work-footer">
              <button type="button" class="work-identity" data-open-case="${fullIdx}" aria-label="Open ${escapeHtml(p.name)} details">
                <span class="work-avatar" style="background:${p.avatarBg};color:${p.avatarFg};">
                  ${p.iconSvg}
                </span>
                <span class="work-meta-text">
                  <span class="work-name">${escapeHtml(p.name)}</span>
                  <span class="work-domain-row">
                    <span class="work-cat-dot">${escapeHtml(p.primaryCategory)}</span>
                    <span class="work-cat-sep">·</span>
                    <span class="work-domain">${escapeHtml(p.domain)}</span>
                  </span>
                </span>
              </button>

              <a
                href="${escapeHtml(p.url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="work-live-link"
                title="Open ${escapeHtml(p.domain)}"
                aria-label="Open ${escapeHtml(p.name)} live site"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M7 17L17 7M7 7h10v10" />
                </svg>
              </a>
            </div>

            <div class="index-summary">${escapeHtml(p.tagline)}</div>
            <div class="index-tags">
              ${p.categories.slice(0, 2).map((c) => `<span class="tag-chip">${escapeHtml(c)}</span>`).join('')}
            </div>
          </article>
        `;
      })
      .join('');

    el.worksGrid.querySelectorAll('[data-open-case]').forEach((node) => {
      node.addEventListener('click', () => openCaseModal(Number(node.dataset.openCase)));
      if (node.classList.contains('work-stage')) {
        node.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openCaseModal(Number(node.dataset.openCase));
          }
        });
      }
    });
  }

  // ─── View Switcher ───────────────────────────────────────────────────────
  document.querySelectorAll('.view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      document.querySelectorAll('.view-btn').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderWorks();
    });
  });

  // ─── Inline AI Filter Input ──────────────────────────────────────────────
  el.aiSearchInput.addEventListener('input', (e) => {
    state.query = e.target.value;
    el.inlineSearchWrap.classList.toggle('has-value', Boolean(state.query.trim()));
    renderWorks();
  });

  function resetAllFilters() {
    state.category = 'All';
    state.query = '';
    el.aiSearchInput.value = '';
    el.inlineSearchWrap.classList.remove('has-value');
    renderFilterPills();
    renderWorks();
  }

  el.clearSearchBtn.addEventListener('click', () => {
    state.query = '';
    el.aiSearchInput.value = '';
    el.inlineSearchWrap.classList.remove('has-value');
    renderWorks();
    el.aiSearchInput.focus();
  });

  el.resetFiltersBtn.addEventListener('click', resetAllFilters);
  el.emptyResetBtn.addEventListener('click', resetAllFilters);

  // ─── Modal Helpers ───────────────────────────────────────────────────────
  function lockScroll(lock) {
    document.body.style.overflow = lock ? 'hidden' : '';
  }

  function showModal(backdrop) {
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    lockScroll(true);
  }

  function hideModal(backdrop) {
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    if (!el.caseModal.classList.contains('open') && !el.aiModal.classList.contains('open')) {
      lockScroll(false);
    }
  }

  [el.caseModal, el.aiModal].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) hideModal(backdrop);
    });
  });

  // ─── Case Study Modal (with Multi-Screenshot Dashboard Gallery) ─────────
  function renderCaseSlide(p, slideIdx) {
    const slides = p.gallery && p.gallery.length ? p.gallery : [{ src: p.preview, label: p.loginProtected ? 'Login Screen' : 'Live Preview' }];
    const safeSlide = ((slideIdx % slides.length) + slides.length) % slides.length;
    state.activeSlideIndex = safeSlide;
    const current = slides[safeSlide];

    const arrows =
      slides.length > 1
        ? `
          <button type="button" class="shot-arrow prev" id="shotPrevBtn" aria-label="Previous screenshot">‹</button>
          <button type="button" class="shot-arrow next" id="shotNextBtn" aria-label="Next screenshot">›</button>
        `
        : '';

    el.caseScreenshotWrap.classList.remove('is-zoomed');
    el.caseScreenshotWrap.innerHTML = `
      <img
        src="${escapeHtml(current.src)}"
        alt="${escapeHtml(p.name)} — ${escapeHtml(current.label)}"
        style="cursor: zoom-in;"
        title="Click to toggle fit / fill"
        onerror="this.parentElement.innerHTML = decodeURIComponent(this.dataset.fallback)"
        data-fallback="${encodeURIComponent(buildFallbackMarkup(p))}"
      />
      ${arrows}
    `;

    const imgEl = el.caseScreenshotWrap.querySelector('img');
    if (imgEl) {
      imgEl.addEventListener('click', () => {
        el.caseScreenshotWrap.classList.toggle('is-zoomed');
      });
    }

    if (slides.length > 1) {
      el.caseGalleryMeta.innerHTML = `
        <span>Preview: <strong>${escapeHtml(current.label)}</strong></span>
        <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--ink-3);">${safeSlide + 1} / ${slides.length}<span class="case-gallery-zoom-hint"> · Tap image to zoom</span></span>
      `;
      el.caseThumbs.innerHTML = slides
        .map(
          (s, i) => `
            <button type="button" class="case-thumb ${i === safeSlide ? 'active' : ''}" data-slide-idx="${i}" title="${escapeHtml(s.label)}" aria-label="View ${escapeHtml(s.label)}">
              <img src="${escapeHtml(s.src)}" alt="${escapeHtml(s.label)}" />
            </button>
          `
        )
        .join('');
      el.caseThumbs.querySelectorAll('[data-slide-idx]').forEach((btn) =>
        btn.addEventListener('click', () => renderCaseSlide(p, Number(btn.dataset.slideIdx)))
      );
      document.getElementById('shotPrevBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        renderCaseSlide(p, safeSlide - 1);
      });
      document.getElementById('shotNextBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        renderCaseSlide(p, safeSlide + 1);
      });
    } else if (p.loginProtected) {
      el.caseGalleryMeta.innerHTML = `
        <div class="case-gallery-note">
          🔒 <strong>Login required on live site.</strong> This preview shows the portal entry screen. Add inside-dashboard screenshots anytime to display them in this viewer.
        </div>
      `;
      el.caseThumbs.innerHTML = '';
    } else {
      el.caseGalleryMeta.innerHTML = '';
      el.caseThumbs.innerHTML = '';
    }
  }

  function openCaseModal(idx) {
    const safeIdx = ((idx % PROJECTS.length) + PROJECTS.length) % PROJECTS.length;
    state.activeCaseIndex = safeIdx;
    const p = PROJECTS[safeIdx];

    el.caseUrlBar.textContent = p.url;
    el.caseAvatar.style.background = p.avatarBg;
    el.caseAvatar.style.color = p.avatarFg;
    el.caseAvatar.innerHTML = p.iconSvg;
    el.caseTitle.textContent = p.name;
    el.caseMetaLine.textContent = `Live · ${p.location} · ${p.year}`;
    el.caseTags.innerHTML = [...p.categories, ...p.tags.slice(0, 2)]
      .map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`)
      .join('');
    el.caseDesc.textContent = p.description;
    el.caseHighlights.innerHTML = p.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('');
    el.caseAiInsight.textContent = p.aiInsight;
    el.caseLiveCta.href = p.url;
    el.caseIndexLabel.textContent = `${safeIdx + 1} / ${PROJECTS.length}`;

    renderCaseSlide(p, 0);
    showModal(el.caseModal);
  }

  el.caseCloseBtn.addEventListener('click', () => hideModal(el.caseModal));
  el.casePrevBtn.addEventListener('click', () => openCaseModal(state.activeCaseIndex - 1));
  el.caseNextBtn.addEventListener('click', () => openCaseModal(state.activeCaseIndex + 1));

  el.caseCopyBtn.addEventListener('click', async () => {
    const p = PROJECTS[state.activeCaseIndex];
    if (!p) return;
    try {
      await navigator.clipboard.writeText(p.url);
      showToast(`Copied ${p.domain}`);
    } catch {
      showToast(p.url);
    }
  });

  el.caseAskAiBtn.addEventListener('click', () => {
    const p = PROJECTS[state.activeCaseIndex];
    hideModal(el.caseModal);
    openAiModal();
    if (p) {
      handleAiQuery(`Tell me why ${p.name} works well and suggest similar projects.`);
    }
  });

  // ─── AI Assistant Engine ─────────────────────────────────────────────────
  function updateEngineLabel() {
    if (state.aiApiKey) {
      const label = state.aiProvider === 'gemini' ? 'Gemini 2.0 Flash' : 'OpenAI GPT-4o mini';
      el.aiEngineMode.textContent = `Live LLM · ${label}`;
    } else {
      el.aiEngineMode.textContent = 'Instant local AI engine · Optional live API key';
    }
  }

  el.aiProviderSelect.value = state.aiProvider;
  el.aiApiKeyInput.value = state.aiApiKey;
  updateEngineLabel();

  el.aiSettingsToggle.addEventListener('click', () => {
    el.aiSettingsBar.classList.toggle('open');
  });

  el.aiSaveKeyBtn.addEventListener('click', () => {
    state.aiProvider = el.aiProviderSelect.value;
    state.aiApiKey = el.aiApiKeyInput.value.trim();
    localStorage.setItem('portfolio_ai_provider', state.aiProvider);
    if (state.aiApiKey) {
      localStorage.setItem('portfolio_ai_key', state.aiApiKey);
      showToast('Live LLM key saved locally');
    } else {
      localStorage.removeItem('portfolio_ai_key');
      showToast('Using instant local AI engine');
    }
    updateEngineLabel();
    el.aiSettingsBar.classList.remove('open');
  });

  function renderAiPrompts() {
    el.aiPrompts.innerHTML = AI_QUICK_PROMPTS.map(
      (q) => `<button type="button" class="ai-prompt-chip">${escapeHtml(q)}</button>`
    ).join('');
    el.aiPrompts.querySelectorAll('.ai-prompt-chip').forEach((btn) => {
      btn.addEventListener('click', () => handleAiQuery(btn.textContent));
    });
  }

  function appendUserMessage(text) {
    const wrap = document.createElement('div');
    wrap.className = 'ai-msg user';
    wrap.innerHTML = `<div class="ai-bubble">${escapeHtml(text)}</div>`;
    el.aiMessages.appendChild(wrap);
    el.aiMessages.scrollTop = el.aiMessages.scrollHeight;
  }

  function appendAssistantMessage(text, matchedProjects = [], filterHint = null) {
    const wrap = document.createElement('div');
    wrap.className = 'ai-msg assistant';

    const bubble = document.createElement('div');
    bubble.className = 'ai-bubble';
    wrap.appendChild(bubble);

    el.aiMessages.appendChild(wrap);
    el.aiMessages.scrollTop = el.aiMessages.scrollHeight;

    const words = text.split(' ');
    let idx = 0;
    const timer = setInterval(() => {
      idx += 3;
      bubble.innerHTML = formatSimpleMarkdown(words.slice(0, idx).join(' '));
      el.aiMessages.scrollTop = el.aiMessages.scrollHeight;
      if (idx >= words.length) {
        clearInterval(timer);
        if (matchedProjects.length > 0) {
          const cards = document.createElement('div');
          cards.className = 'ai-match-cards';
          cards.innerHTML = matchedProjects
            .map((p) => {
              const pIdx = PROJECTS.findIndex((x) => x.id === p.id);
              return `
                <button type="button" class="ai-mini-card" data-ai-open="${pIdx}">
                  <span class="ai-mini-avatar" style="background:${p.avatarBg};color:${p.avatarFg};">${p.iconSvg}</span>
                  <span>
                    <strong>${escapeHtml(p.name)}</strong>
                    <span>${escapeHtml(p.primaryCategory)} · ${escapeHtml(p.domain)}</span>
                  </span>
                </button>
              `;
            })
            .join('');
          wrap.appendChild(cards);
          cards.querySelectorAll('[data-ai-open]').forEach((btn) => {
            btn.addEventListener('click', () => {
              hideModal(el.aiModal);
              openCaseModal(Number(btn.dataset.aiOpen));
            });
          });
        }

        if (filterHint) {
          const applyBtn = document.createElement('button');
          applyBtn.type = 'button';
          applyBtn.className = 'btn-nav-sm';
          applyBtn.style.alignSelf = 'flex-start';
          applyBtn.textContent = `Apply filter to "My Project" →`;
          applyBtn.addEventListener('click', () => {
            state.category = filterHint.category || 'All';
            state.query = filterHint.query || '';
            el.aiSearchInput.value = state.query;
            el.inlineSearchWrap.classList.toggle('has-value', Boolean(state.query));
            renderFilterPills();
            renderWorks();
            hideModal(el.aiModal);
            document.getElementById('worksHeading').scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
          wrap.appendChild(applyBtn);
        }

        el.aiMessages.scrollTop = el.aiMessages.scrollHeight;
      }
    }, 18);
  }

  function generateLocalAiResponse(query) {
    const q = query.toLowerCase();

    if (q.includes('compare') || q.includes(' vs ')) {
      const mentioned = PROJECTS.filter(
        (p) => q.includes(p.id) || q.includes(p.name.toLowerCase()) || q.includes(p.domain.split('.')[0])
      );
      const [a, b] = mentioned.length >= 2 ? mentioned.slice(0, 2) : [PROJECTS[0], PROJECTS[1]];
      return {
        text: `Here is a quick comparison of **${a.name}** vs **${b.name}**:\n\n• **${a.name}** (${a.primaryCategory}): ${a.tagline}\n• **${b.name}** (${b.primaryCategory}): ${b.tagline}`,
        matches: [a, b],
      };
    }

    if (q.includes('nagpur') || q.includes('food') || q.includes('cafe') || q.includes('restaurant') || q.includes('pizza') || q.includes('shake')) {
      const list = PROJECTS.filter((p) => ['fruffles', 'classmatecafe', 'dfornopizzeria'].includes(p.id));
      return {
        text: `Found **${list.length} Nagpur food & cafe projects**:\n\n• **Dforno Pizzeria** — Wood-fired pizza hero, Half & Half ordering & tray cart.\n• **ClassMate Cafe** — Boho-chic menu app with dietary filters & floating tray.\n• **Fruffles** — Dessert brand with interactive Shake Studio & WhatsApp ordering.`,
        matches: list,
        filterHint: { category: 'All', query: 'Nagpur' },
      };
    }

    if (q.includes('dashboard') || q.includes('portal') || q.includes('support') || q.includes('ops') || q.includes('analytics')) {
      const list = PROJECTS.filter((p) => ['staffdesk', 'supports', 'digitalsupport', 'chakravyuh'].includes(p.id));
      return {
        text: `There are **${list.length} dashboard & operations projects**:\n\n• **StaffDesk** — Client & employee role-based portal.\n• **Support Engine** — Live Google Sheets synced analytics.\n• **Digital Azadi Support** — Dark-mode SLA helpdesk.\n• **Chakravyuh AI** — Unified 27+ tool SaaS dashboard.`,
        matches: list,
        filterHint: { category: 'Web App', query: '' },
      };
    }

    if (q.includes('commerce') || q.includes('store') || q.includes('order') || q.includes('cart') || q.includes('dairy') || q.includes('milk')) {
      const list = PROJECTS.filter((p) => p.categories.includes('E-commerce'));
      return {
        text: `Found **${list.length} ordering & E-commerce projects**: **Just Farm Dairy**, **Dforno Pizzeria**, **ClassMate Cafe**, and **Fruffles**.`,
        matches: list,
        filterHint: { category: 'E-commerce', query: '' },
      };
    }

    if (q.includes('ai') || q.includes('marketing') || q.includes('ads') || q.includes('growth') || q.includes('crm')) {
      const list = PROJECTS.filter((p) => p.categories.includes('AI'));
      return {
        text: `Found **${list.length} AI & automation projects**, led by **Chakravyuh AI** and **OSK Growth Studio**.`,
        matches: list,
        filterHint: { category: 'AI', query: '' },
      };
    }

    const scored = scoreProjects(query);
    if (scored.length > 0) {
      const top = scored.slice(0, 4).map((s) => s.project);
      return {
        text: `Found **${scored.length}** matching ${scored.length === 1 ? 'project' : 'projects'}:\n\n${top.map((p) => `• **${p.name}** (${p.domain}) — ${p.tagline}`).join('\n')}`,
        matches: top,
        filterHint: { category: 'All', query },
      };
    }

    return {
      text: `I can help you search, compare, or filter all **10 live projects**. Try asking about "Nagpur", "dashboards", "e-commerce", "AI", or "Compare Chakravyuh AI vs StaffDesk".`,
      matches: PROJECTS.slice(0, 3),
    };
  }

  async function callLiveLlm(query) {
    const systemContext = `You are a concise assistant for the "My Project" portfolio. Answer strictly from these 10 live projects:\n${PROJECTS.map((p) => `- ${p.name} (${p.url}): ${p.primaryCategory}. ${p.tagline}`).join('\n')}\nKeep responses concise (under 120 words) and bold project names.`;

    if (state.aiProvider === 'gemini') {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(state.aiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemContext}\n\nUser: ${query}` }] }],
          }),
        }
      );
      if (!resp.ok) throw new Error(`Gemini error ${resp.status}`);
      const data = await resp.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.aiApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemContext },
          { role: 'user', content: query },
        ],
        max_tokens: 220,
      }),
    });
    if (!resp.ok) throw new Error(`OpenAI error ${resp.status}`);
    const data = await resp.json();
    return data.choices?.[0]?.message?.content || '';
  }

  async function handleAiQuery(rawText) {
    const text = rawText.trim();
    if (!text) return;
    appendUserMessage(text);
    el.aiInput.value = '';

    const localRes = generateLocalAiResponse(text);

    if (state.aiApiKey) {
      try {
        const liveText = await callLiveLlm(text);
        if (liveText) {
          appendAssistantMessage(liveText, localRes.matches, localRes.filterHint);
          return;
        }
      } catch {
        showToast('Live API failed — using local AI');
      }
    }

    appendAssistantMessage(localRes.text, localRes.matches, localRes.filterHint);
  }

  function seedAiGreeting() {
    if (el.aiMessages.children.length > 0) return;
    appendAssistantMessage(
      `Ask me to find, compare, or filter any of the **10 projects** in **My Project**.`,
      []
    );
  }

  function openAiModal() {
    seedAiGreeting();
    showModal(el.aiModal);
    setTimeout(() => el.aiInput.focus(), 140);
  }

  el.openAiBtn.addEventListener('click', openAiModal);
  el.aiCloseBtn.addEventListener('click', () => hideModal(el.aiModal));
  el.aiForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleAiQuery(el.aiInput.value);
  });

  // ─── Floating WhatsApp Widget ────────────────────────────────────────────
  const waFabBtn = document.getElementById('waFabBtn');
  const waCard = document.getElementById('waCard');
  const waCloseBtn = document.getElementById('waCloseBtn');

  function setWaOpen(open) {
    if (!waCard || !waFabBtn) return;
    waCard.classList.toggle('open', open);
    waCard.setAttribute('aria-hidden', String(!open));
    waFabBtn.setAttribute('aria-expanded', String(open));
  }

  waFabBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setWaOpen(!waCard.classList.contains('open'));
  });

  waCloseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setWaOpen(false);
  });

  document.addEventListener('click', (e) => {
    if (waCard?.classList.contains('open') && !e.target.closest('#waWidget')) {
      setWaOpen(false);
    }
  });

  // ─── Global Keyboard Shortcuts ───────────────────────────────────────────
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (el.aiModal.classList.contains('open')) hideModal(el.aiModal);
      else openAiModal();
      return;
    }

    if (e.key === 'Escape') {
      hideModal(el.caseModal);
      hideModal(el.aiModal);
      setWaOpen(false);
      return;
    }

    if (el.caseModal.classList.contains('open')) {
      if (e.key === 'ArrowRight') openCaseModal(state.activeCaseIndex + 1);
      if (e.key === 'ArrowLeft') openCaseModal(state.activeCaseIndex - 1);
    }
  });

  // ─── Initial Boot ────────────────────────────────────────────────────────
  renderFilterPills();
  renderWorks();
  renderAiPrompts();
})();
