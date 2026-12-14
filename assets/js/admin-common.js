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
              <img src="${resolveUrl('assets/images/favicon.svg')}" alt="" width="32" height="32">
              <div>
                <div class="fw-bold lh-sm">${escapeHtml(t('admin_panel_title'))}</div>
                <small class="text-warning opacity-75">TXT + GitHub Sync</small>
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
      let badgeCls = 'sync-badge-offline';
      let badgeIcon = 'bi-wifi-off';
      let badgeText = t('sync_mode_offline');

      if (session.mode === 'serverless') {
        badgeCls = 'sync-badge-github';
        badgeIcon = 'bi-cloud-check-fill';
        badgeText = t('sync_mode_serverless');
      } else if (session.mode === 'pat') {
        badgeCls = 'sync-badge-github';
        badgeIcon = 'bi-github';
        badgeText = `${t('sync_mode_pat')} (${session.owner}/${session.repo})`;
      } else if (session.mode === 'sandbox') {
        badgeCls = 'sync-badge-sandbox';
        badgeIcon = 'bi-laptop';
        badgeText = t('sync_mode_sandbox');
      }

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
      PongalPortal.ui.showToast(
        result.message,
        result.mode === 'sandbox' ? 'warning' : 'success'
      );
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
   * Load fresh admin datasets directly from active source (GitHub/Serverless/Sandbox).
   */
  async function loadAdminDataset(key) {
    const res = await PongalPortal.githubApi.readLatest(key);
    if (key === 'settings' && PongalPortal.ui && PongalPortal.ui.applyAppearance) {
      PongalPortal.ui.applyAppearance(res.data);
    }
    return res.data;
  }

  async function loadAllAdminData() {
    const session = PongalPortal.auth.getSession();
    if (session && (session.mode === 'serverless' || session.mode === 'pat')) {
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
    const all = await PongalPortal.store.loadAll({ forceFresh: true });
    if (PongalPortal.ui && PongalPortal.ui.applyAppearance) {
      PongalPortal.ui.applyAppearance(all.settings);
    }
    return all;
  }

  PongalPortal.admin = {
    renderAdminShell,
    saveWithFeedback,
    loadAdminDataset,
    loadAllAdminData
  };
})(window);
