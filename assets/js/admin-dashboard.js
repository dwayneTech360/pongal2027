/**
 * Admin Dashboard Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { computeEffectiveGameStatus, computeStats, createLookupHelpers } = global.PongalPortal.store;
  const { renderStatusBadge, showToast } = global.PongalPortal.ui;
  const { renderAdminShell, loadAllAdminData } = global.PongalPortal.admin;

  let cached = null;

  function render() {
    renderAdminShell('dashboard', t('admin_nav_dashboard'));
    if (!cached) return;

    const stats = computeStats(cached);
    const lookups = createLookupHelpers(cached);

    const statCards = [
      { label: 'Total Games', value: stats.totalGames, icon: 'bi-controller', cls: 'stat-icon-orange' },
      { label: 'Total Age Categories', value: stats.totalCategories, icon: 'bi-tags-fill', cls: 'stat-icon-brown' },
      { label: 'Completed Games', value: stats.completedGames, icon: 'bi-check2-circle', cls: 'stat-icon-green' },
      { label: 'Upcoming Games', value: stats.upcomingGames, icon: 'bi-clock-fill', cls: 'stat-icon-gold' },
      { label: 'In-Progress Games', value: stats.inProgressGames, icon: 'bi-lightning-charge-fill', cls: 'stat-icon-gold' },
      { label: 'Individual Winners', value: stats.totalIndividualWinners, icon: 'bi-person-check-fill', cls: 'stat-icon-orange' },
      { label: 'Winning Teams', value: stats.totalWinningTeams, icon: 'bi-people-fill', cls: 'stat-icon-green' }
    ];

    document.getElementById('dashboardStatsMount').innerHTML = statCards
      .map(
        (s) => `
      <div class="col-6 col-md-4 col-xl">
        <div class="stat-card">
          <div class="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div class="small text-muted fw-semibold">${escapeHtml(s.label)}</div>
              <div class="fs-2 fw-bold mt-1">${s.value}</div>
            </div>
            <span class="stat-icon ${s.cls}"><i class="bi ${s.icon}"></i></span>
          </div>
        </div>
      </div>`
      )
      .join('');

    const tbody = document.getElementById('dashboardGamesBody');
    if (cached.games.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-4">No games added yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = cached.games
      .map((g) => {
        const cat = lookups.getCategory(g.categoryId);
        const res = lookups.getResultByGame(g.id);
        const eff = computeEffectiveGameStatus(g, res);
        const draftBadge = res && !res.published && (res.prizes || []).some((p) => (p.winners || []).length > 0)
          ? `<span class="badge text-bg-secondary ms-1">Draft Saved</span>`
          : '';
        return `
          <tr>
            <td>
              <div class="fw-bold">${escapeHtml(pickBi(g.name))}</div>
              ${g.enabled === false ? '<span class="badge text-bg-secondary">Disabled</span>' : ''}
            </td>
            <td>${escapeHtml(cat ? pickBi(cat.name) : '-')}</td>
            <td><span class="type-badge">${escapeHtml(g.gameType === 'team' ? t('type_team') : t('type_individual'))}</span></td>
            <td>${renderStatusBadge(eff)}${draftBadge}</td>
          </tr>
        `;
      })
      .join('');
  }

  async function refresh() {
    try {
      cached = await loadAllAdminData();
      render();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!renderAdminShell('dashboard', t('admin_nav_dashboard'))) return;
    refresh();
    document.getElementById('refreshDashboardBtn').addEventListener('click', refresh);
    window.addEventListener('pongal:langchange', render);
  });
})(window);
