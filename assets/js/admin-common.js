/**
 * Shared Admin Shell, Auth Guard, Sidebar, Sync Status Badge & Save Helper.
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});
  const { resolveUrl, escapeHtml } = PongalPortal.config;
  const { t, toggleLang, applyTranslations } = PongalPortal.i18n;

  function renderAdminShell(activeKey, pageTitleText) {
    const session = PongalPortal.auth.requireAuth();
    if (!session) return null;

    const sidebarMount = document.getElementById('adminSidebarMount');
    const topbarMount = document.getElementById('adminTopbarMount');

    const navItems = [
      { key: 'dashboard', href: 'admin/dashboard.html', icon: 'bi-speedometer2', label: t('admin_nav_dashboard') },
      { key: 'categories', href: 'admin/categories.html', icon: 'bi-tags-fill', label: t('admin_nav_categories') },
      { key: 'games', href: 'admin/games.html', icon: 'bi-controller', label: t('admin_nav_games') },
      { key: 'participants', href: 'admin/participants.html', icon: 'bi-person-lines-fill', label: t('admin_nav_participants') },
      { key: 'teams', href: 'admin/teams.html', icon: 'bi-people-fill', label: t('admin_nav_teams') },
      { key: 'winners', href: 'admin/winners.html', icon: 'bi-trophy-fill', label: t('admin_nav_winners') },
      { key: 'settings', href: 'admin/settings.html', icon: 'bi-gear-fill', label: t('admin_nav_settings') }
    ];

    if (sidebarMount) {
      sidebarMount.innerHTML = `
        <div class="admin-sidebar-backdrop" id="adminSidebarBackdrop"></div>
        <aside class="admin-sidebar" id="adminSidebar">
          <div class="brand-box d-flex align-items-center justify-content-between">
            <a href="${resolveUrl('admin/dashboard.html')}" class="text-decoration-none text-white d-flex align-items-center gap-2">
              <img src="${resolveUrl('assets/images/PongalLogo.png')}" alt="Pongal Festival Logo" width="38" height="38" style="object-fit: contain;">
              <div>
                <div class="fw-bold lh-sm">${escapeHtml(t('admin_panel_title'))}</div>
                <small class="text-warning opacity-75">Live Portal Sync</small>
              </div>
            </a>
            <button class="btn btn-sm text-white d-lg-none" id="closeSidebarBtn" type="button" aria-label="Close">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>

          <nav class="py-3 flex-grow-1">
            ${navItems
              .map(
                (item) => `
              <a href="${resolveUrl(item.href)}" class="admin-nav-link ${activeKey === item.key ? 'active' : ''}">
                <i class="bi ${item.icon}"></i>
                <span>${escapeHtml(item.label)}</span>
              </a>`
              )
              .join('')}
          </nav>

          <div class="p-3 border-top border-secondary border-opacity-25">
            <a href="${resolveUrl('index.html')}" class="btn btn-outline-warning btn-sm w-100 mb-2">
              <i class="bi bi-box-arrow-up-right me-1"></i>${escapeHtml(t('admin_view_public'))}
            </a>
            <button type="button" class="btn btn-outline-light btn-sm w-100" id="adminLogoutBtn">
              <i class="bi bi-box-arrow-right me-1"></i>${escapeHtml(t('admin_logout'))}
            </button>
          </div>
        </aside>
      `;

      const sidebar = document.getElementById('adminSidebar');
      const backdrop = document.getElementById('adminSidebarBackdrop');
      const closeBtn = document.getElementById('closeSidebarBtn');
      const closeMenu = () => {
        sidebar.classList.remove('open');
        backdrop.classList.remove('show');
      };
      if (closeBtn) closeBtn.addEventListener('click', closeMenu);
      if (backdrop) backdrop.addEventListener('click', closeMenu);

      document.getElementById('adminLogoutBtn').addEventListener('click', () => {
        PongalPortal.auth.logout();
      });
    }

    if (topbarMount) {
      const badgeCls = session.mode === 'serverless' ? 'sync-badge-live' : 'sync-badge-offline';
      const badgeIcon = session.mode === 'serverless' ? 'bi-cloud-check-fill' : 'bi-wifi-off';
      const badgeText = session.mode === 'serverless' ? t('sync_mode_serverless') : t('sync_mode_offline');

      topbarMount.innerHTML = `
        <div class="d-flex align-items-center gap-2">
          <button class="btn btn-outline-secondary btn-sm d-lg-none" type="button" id="openSidebarBtn">
            <i class="bi bi-list fs-5"></i>
          </button>
          <h4 class="fw-bold mb-0">${escapeHtml(pageTitleText)}</h4>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <span class="sync-badge ${badgeCls}">
            <i class="bi ${badgeIcon}"></i>
            <span>${escapeHtml(badgeText)}</span>
          </span>
          <button type="button" class="lang-switch-btn" id="adminLangToggleBtn">
            <i class="bi bi-translate"></i>
            <span>${escapeHtml(t('lang_toggle_label'))}</span>
          </button>
          <span class="small text-muted d-none d-md-inline">
            <i class="bi bi-person-circle me-1"></i>${escapeHtml(session.username || 'admin')}
          </span>
        </div>
      `;

      const openBtn = document.getElementById('openSidebarBtn');
      if (openBtn) {
        openBtn.addEventListener('click', () => {
          document.getElementById('adminSidebar').classList.add('open');
          document.getElementById('adminSidebarBackdrop').classList.add('show');
        });
      }
      document.getElementById('adminLangToggleBtn').addEventListener('click', () => {
        toggleLang();
      });
    }

    applyTranslations();
    return session;
  }

  /**
   * Wrapper for saving any dataset with spinner UI + strict confirmation toast.
   */
  async function saveWithFeedback(key, mutatorFn, options = {}) {
    const btn = options.buttonEl || null;
    const origHtml = btn ? btn.innerHTML : null;
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span>Saving...`;
    }
    try {
      const result = await PongalPortal.githubApi.updateFile(key, mutatorFn, options);
      PongalPortal.ui.showToast(result.message, 'success');
      return result;
    } catch (err) {
      PongalPortal.ui.showToast(t('save_error_prefix') + err.message, 'danger');
      throw err;
    } finally {
      if (btn && origHtml !== null) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    }
  }

  /**
   * Load fresh admin datasets directly from Serverless API.
   */
  async function loadAdminDataset(key) {
    const res = await PongalPortal.githubApi.readLatest(key);
    if (key === 'settings' && PongalPortal.ui && PongalPortal.ui.applyAppearance) {
      PongalPortal.ui.applyAppearance(res.data);
    }
    return res.data;
  }

  async function loadAllAdminData() {
    const [settings, categories, games, participants, teams, winners] = await Promise.all([
      loadAdminDataset('settings'),
      loadAdminDataset('categories'),
      loadAdminDataset('games'),
      loadAdminDataset('participants'),
      loadAdminDataset('teams'),
      loadAdminDataset('winners')
    ]);
    if (PongalPortal.ui && PongalPortal.ui.applyAppearance) {
      PongalPortal.ui.applyAppearance(settings);
    }
    return {
      settings,
      categories: (categories.categories || []).slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
      games: (games.games || []).slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
      participants: participants.participants || [],
      teams: teams.teams || [],
      results: winners.results || []
    };
  }

  async function translateText(text, sourceLang, targetLang) {
    const clean = String(text || '').trim();
    if (!clean) return '';

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;

    try {
      const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(clean)}`;
      const resp = await fetch(gUrl, controller ? { signal: controller.signal } : {});
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data) && Array.isArray(data[0])) {
          const joined = data[0].map((seg) => (Array.isArray(seg) ? seg[0] : '')).join('').trim();
          if (joined) return joined;
        }
      }
    } catch (_) {
      // Fallback to MyMemory below
    } finally {
      if (timer) clearTimeout(timer);
    }

    const mController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const mTimer = mController ? setTimeout(() => mController.abort(), 3000) : null;
    try {
      const mUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;
      const mResp = await fetch(mUrl, mController ? { signal: mController.signal } : {});
      if (mResp.ok) {
        const mJson = await mResp.json();
        const translated = mJson && mJson.responseData && mJson.responseData.translatedText;
        if (translated && typeof translated === 'string') return translated.trim();
      }
    } catch (_) {
      // Ignore offline errors
    } finally {
      if (mTimer) clearTimeout(mTimer);
    }

    return '';
  }

  async function autoFillMissingPair(enEl, taEl) {
    if (!enEl || !taEl) return;
    const enVal = enEl.value.trim();
    const taVal = taEl.value.trim();
    if (enVal && !taVal) {
      const translated = await translateText(enVal, 'en', 'ta');
      if (translated) {
        taEl.value = translated;
        taEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else if (taVal && !enVal) {
      const translated = await translateText(taVal, 'ta', 'en');
      if (translated) {
        enEl.value = translated;
        enEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  }

  async function translateFieldPair(enEl, taEl, btnEl) {
    if (!enEl || !taEl) return;
    const enVal = enEl.value.trim();
    const taVal = taEl.value.trim();
    if (!enVal && !taVal) {
      PongalPortal.ui.showToast('Enter English or Tamil text first to translate.', 'warning');
      return;
    }

    const origHtml = btnEl ? btnEl.innerHTML : null;
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = `<span class="spinner-border spinner-border-sm"></span>`;
    }
    try {
      let src = 'en';
      let dst = 'ta';
      let targetEl = taEl;
      let text = enVal;

      if (taVal && !enVal) {
        src = 'ta';
        dst = 'en';
        targetEl = enEl;
        text = taVal;
      } else if (enVal && !taVal) {
        src = 'en';
        dst = 'ta';
        targetEl = taEl;
        text = enVal;
      } else if (PongalPortal.i18n.getLang() === 'ta') {
        src = 'ta';
        dst = 'en';
        targetEl = enEl;
        text = taVal;
      }

      const translated = await translateText(text, src, dst);
      if (translated) {
        targetEl.value = translated;
        targetEl.dispatchEvent(new Event('input', { bubbles: true }));
        PongalPortal.ui.showToast('Translated automatically!', 'success');
      } else {
        PongalPortal.ui.showToast('Auto-translate unavailable right now; you can still save with one language.', 'warning');
      }
    } finally {
      if (btnEl && origHtml !== null) {
        btnEl.disabled = false;
        btnEl.innerHTML = origHtml;
      }
    }
  }

  function wireTranslateButtons(root = document) {
    root.querySelectorAll('[data-translate-pair]').forEach((btn) => {
      if (btn.dataset.translateBound === '1') return;
      btn.dataset.translateBound = '1';
      btn.addEventListener('click', () => {
        const [enId, taId] = btn.getAttribute('data-translate-pair').split(',').map((s) => s.trim());
        translateFieldPair(document.getElementById(enId), document.getElementById(taId), btn);
      });
    });
  }

  function requireEitherLanguage(enEl, taEl, label = 'Name') {
    const enVal = enEl ? enEl.value.trim() : '';
    const taVal = taEl ? taEl.value.trim() : '';
    if (!enVal && !taVal) {
      PongalPortal.ui.showToast(`Please enter ${label} in either English or Tamil.`, 'warning');
      if (taEl) taEl.focus();
      return false;
    }
    return true;
  }

  PongalPortal.admin = {
    renderAdminShell,
    saveWithFeedback,
    loadAdminDataset,
    loadAllAdminData,
    translateText,
    translateFieldPair,
    autoFillMissingPair,
    wireTranslateButtons,
    requireEitherLanguage
  };
})(window);
