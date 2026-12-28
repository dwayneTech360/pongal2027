/**
 * Shared UI Components: Public Navbar, Footer, Admin Shell, Toasts, Confirmation Modal,
 * Status Badges, and Bilingual Rendering Helpers.
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});
  const { resolveUrl, escapeHtml } = PongalPortal.config;
  const { t, pickBi, pickBiOther, getLang, toggleLang, applyTranslations } = PongalPortal.i18n;

  function ensureExtraFontLoaded(fontFamily) {
    if (fontFamily === 'classic-serif' && !document.getElementById('pongalExtraSerifFont')) {
      const link = document.createElement('link');
      link.id = 'pongalExtraSerifFont';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+Tamil:wght@400;600;700&display=swap';
      document.head.appendChild(link);
    } else if (fontFamily === 'clean-rounded' && !document.getElementById('pongalExtraRoundedFont')) {
      const link = document.createElement('link');
      link.id = 'pongalExtraRoundedFont';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Mukta+Malar:wght@400;600;700&family=Nunito:wght@400;600;700;800&display=swap';
      document.head.appendChild(link);
    }
  }

  function applyAppearance(settings) {
    const app = (settings && settings.appearance) || {};
    const template = app.template || 'classic-pongal';
    const theme = app.theme || 'harvest-orange';
    const fontFamily = app.fontFamily || 'modern-tamil';
    const fontSize = app.fontSize || 'medium';

    const root = document.documentElement;
    root.setAttribute('data-template', template);
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-font', fontFamily);
    root.setAttribute('data-font-size', fontSize);
    ensureExtraFontLoaded(fontFamily);
  }

  function renderPublicNavbar(activePage, settings) {
    applyAppearance(settings);
    const mount = document.getElementById('publicNavbarMount');
    if (!mount) return;

    const festivalName = settings && settings.festival ? pickBi(settings.festival.name) : t('brand_short');
    const year = (settings && settings.festival && settings.festival.year) || '';

    mount.innerHTML = `
      <div class="pongal-top-strip"></div>
      <nav class="navbar pongal-navbar">
        <div class="container flex-wrap flex-lg-nowrap gap-2">
          <div class="d-flex align-items-center justify-content-between pongal-nav-brand-row">
            <a class="navbar-brand pongal-brand d-flex align-items-center gap-2 me-2" href="${resolveUrl('index.html')}">
              <img src="${resolveUrl('assets/images/PongalLogo.png')}" alt="Pongal Festival Logo" width="40" height="40" style="object-fit: contain;">
              <span>${escapeHtml(festivalName)} ${year ? `<small class="text-muted fw-normal">${escapeHtml(year)}</small>` : ''}</span>
            </a>
            <button class="lang-switch-btn d-lg-none flex-shrink-0" type="button" data-action="toggle-lang" aria-label="Switch Language">
              <i class="bi bi-translate"></i>
              <span>${escapeHtml(t('lang_toggle_label'))}</span>
            </button>
          </div>
          <div class="pongal-nav-links-wrap ms-lg-auto">
            <ul class="navbar-nav pongal-nav-list flex-row flex-wrap flex-lg-nowrap justify-content-start justify-content-lg-end align-items-center gap-1">
              <li class="nav-item">
                <a class="nav-link pongal-nav-link ${activePage === 'home' ? 'active' : ''}" href="${resolveUrl('index.html')}" data-i18n="nav_home">${escapeHtml(t('nav_home'))}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link pongal-nav-link ${activePage === 'pot_locations' ? 'active' : ''}" href="${resolveUrl('pot-locations.html')}" data-i18n="nav_pot_locations">${escapeHtml(t('nav_pot_locations'))}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link pongal-nav-link ${activePage === 'events' ? 'active' : ''}" href="${resolveUrl('events.html')}" data-i18n="nav_events">${escapeHtml(t('nav_events'))}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link pongal-nav-link ${activePage === 'games' ? 'active' : ''}" href="${resolveUrl('games.html')}" data-i18n="nav_games">${escapeHtml(t('nav_games'))}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link pongal-nav-link ${activePage === 'winners' ? 'active' : ''}" href="${resolveUrl('winners.html')}" data-i18n="nav_winners">${escapeHtml(t('nav_winners'))}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link pongal-nav-link" href="${resolveUrl('admin/dashboard.html')}">
                  <i class="bi bi-shield-lock me-1"></i><span data-i18n="nav_admin">${escapeHtml(t('nav_admin'))}</span>
                </a>
              </li>
              <li class="nav-item d-none d-lg-block ms-2">
                <button class="lang-switch-btn" type="button" data-action="toggle-lang" aria-label="Switch Language">
                  <i class="bi bi-translate"></i>
                  <span>${escapeHtml(t('lang_toggle_label'))}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </nav>
    `;

    mount.querySelectorAll('[data-action="toggle-lang"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleLang();
      });
    });
  }

  function renderPublicFooter(settings) {
    const mount = document.getElementById('publicFooterMount');
    if (!mount) return;
    const festivalName = settings && settings.festival ? pickBi(settings.festival.name) : t('brand_short');
    const organizer = settings && settings.festival ? pickBi(settings.festival.organizer) : '';
    const venue = settings && settings.festival ? pickBi(settings.festival.venue) : '';

    mount.innerHTML = `
      <footer class="pongal-footer py-4 mt-5">
        <div class="container">
          <div class="row gy-3 align-items-center">
            <div class="col-md-6">
              <div class="d-flex align-items-center gap-2 mb-1">
                <img src="${resolveUrl('assets/images/PongalLogo.png')}" alt="Pongal Festival Logo" width="36" height="36" style="object-fit: contain;">
                <strong class="fs-6">${escapeHtml(festivalName)}</strong>
              </div>
              ${organizer || venue ? `<div class="small text-light opacity-75">${escapeHtml([organizer, venue].filter(Boolean).join(' • '))}</div>` : ''}
              <div class="small opacity-75 mt-1" data-i18n="footer_note">${escapeHtml(t('footer_note'))}</div>
            </div>
            <div class="col-md-6 text-md-end">
              <div class="d-flex flex-wrap justify-content-md-end gap-3 small">
                <a href="${resolveUrl('index.html')}" data-i18n="nav_home">${escapeHtml(t('nav_home'))}</a>
                <a href="${resolveUrl('pot-locations.html')}" data-i18n="nav_pot_locations">${escapeHtml(t('nav_pot_locations'))}</a>
                <a href="${resolveUrl('events.html')}" data-i18n="nav_events">${escapeHtml(t('nav_events'))}</a>
                <a href="${resolveUrl('games.html')}" data-i18n="nav_games">${escapeHtml(t('nav_games'))}</a>
                <a href="${resolveUrl('winners.html')}" data-i18n="nav_winners">${escapeHtml(t('nav_winners'))}</a>
                <a href="${resolveUrl('admin/login.html')}" data-i18n="nav_admin">${escapeHtml(t('nav_admin'))}</a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    `;
  }

  function renderStatusBadge(status) {
    const map = {
      completed: { cls: 'status-completed', icon: 'bi-check-circle-fill', label: t('status_completed') },
      in_progress: { cls: 'status-in_progress', icon: 'bi-lightning-charge-fill', label: t('status_in_progress') },
      upcoming: { cls: 'status-upcoming', icon: 'bi-clock-fill', label: t('status_upcoming') }
    };
    const info = map[status] || map.upcoming;
    return `<span class="status-pill ${info.cls}"><i class="bi ${info.icon}"></i>${escapeHtml(info.label)}</span>`;
  }

  function renderBiHtml(obj, showSecondary = true) {
    const primary = escapeHtml(pickBi(obj));
    const secondary = showSecondary ? escapeHtml(pickBiOther(obj)) : '';
    if (!secondary) return primary;
    return `${primary}<span class="bilingual-sub">${secondary}</span>`;
  }

  function buildWhatsAppUrl(message, shareUrl) {
    const targetUrl = shareUrl || global.location.href;
    const parts = [String(message || '').trim(), String(targetUrl || '').trim()].filter(Boolean);
    return `https://wa.me/?text=${encodeURIComponent(parts.join('\n'))}`;
  }

  function ensureToastContainer() {
    let container = document.getElementById('pongalToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'pongalToastContainer';
      container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
      container.style.zIndex = '1080';
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'success') {
    const container = ensureToastContainer();
    const bgMap = {
      success: 'text-bg-success',
      danger: 'text-bg-danger',
      warning: 'text-bg-warning',
      info: 'text-bg-dark'
    };
    const iconMap = {
      success: 'bi-check-circle-fill',
      danger: 'bi-exclamation-octagon-fill',
      warning: 'bi-exclamation-triangle-fill',
      info: 'bi-info-circle-fill'
    };
    const toastEl = document.createElement('div');
    toastEl.className = `toast align-items-center border-0 ${bgMap[type] || bgMap.info}`;
    toastEl.setAttribute('role', 'alert');
    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body d-flex align-items-center gap-2">
          <i class="bi ${iconMap[type] || iconMap.info}"></i>
          <span>${escapeHtml(message)}</span>
        </div>
        <button type="button" class="btn-close ${type === 'warning' ? '' : 'btn-close-white'} me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    `;
    container.appendChild(toastEl);
    if (global.bootstrap && global.bootstrap.Toast) {
      const toast = new global.bootstrap.Toast(toastEl, { delay: 4500 });
      toast.show();
      toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    } else {
      setTimeout(() => toastEl.remove(), 4500);
    }
  }

  function confirmDialog({ title, message, confirmLabel } = {}) {
    return new Promise((resolve) => {
      let modalEl = document.getElementById('pongalConfirmModal');
      if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'pongalConfirmModal';
        modalEl.className = 'modal fade';
        modalEl.tabIndex = -1;
        modalEl.innerHTML = `
          <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content border-0 shadow">
              <div class="modal-header bg-light">
                <h5 class="modal-title fw-bold" id="pongalConfirmTitle"></h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
              </div>
              <div class="modal-body" id="pongalConfirmMessage"></div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal" id="pongalConfirmCancel"></button>
                <button type="button" class="btn btn-danger" id="pongalConfirmOk"></button>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(modalEl);
      }

      modalEl.querySelector('#pongalConfirmTitle').textContent = title || t('confirm_delete_title');
      modalEl.querySelector('#pongalConfirmMessage').textContent = message || t('confirm_delete_body');
      modalEl.querySelector('#pongalConfirmCancel').textContent = t('btn_cancel');
      modalEl.querySelector('#pongalConfirmOk').textContent = confirmLabel || t('btn_confirm_delete');

      const bsModal = new global.bootstrap.Modal(modalEl);
      let settled = false;

      const okBtn = modalEl.querySelector('#pongalConfirmOk');
      const onOk = () => {
        settled = true;
        bsModal.hide();
        resolve(true);
      };
      const onHidden = () => {
        okBtn.removeEventListener('click', onOk);
        modalEl.removeEventListener('hidden.bs.modal', onHidden);
        if (!settled) resolve(false);
      };

      okBtn.addEventListener('click', onOk);
      modalEl.addEventListener('hidden.bs.modal', onHidden);
      bsModal.show();
    });
  }

  PongalPortal.ui = {
    applyAppearance,
    renderPublicNavbar,
    renderPublicFooter,
    renderStatusBadge,
    renderBiHtml,
    buildWhatsAppUrl,
    showToast,
    confirmDialog,
    applyTranslations,
    getLang
  };
})(window);
