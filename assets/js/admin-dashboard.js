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
      { label: t('stat_total_games'), value: stats.totalGames, icon: 'bi-controller', cls: 'stat-icon-orange' },
      { label: t('stat_categories'), value: stats.totalCategories, icon: 'bi-tags-fill', cls: 'stat-icon-brown' },
      { label: t('stat_completed_games'), value: stats.completedGames, icon: 'bi-check2-circle', cls: 'stat-icon-green' },
      { label: t('stat_upcoming_games'), value: stats.upcomingGames, icon: 'bi-clock-fill', cls: 'stat-icon-gold' },
      { label: t('stat_in_progress'), value: stats.inProgressGames, icon: 'bi-lightning-charge-fill', cls: 'stat-icon-gold' },
      { label: t('stat_ind_winners'), value: stats.totalIndividualWinners, icon: 'bi-person-check-fill', cls: 'stat-icon-orange' },
      { label: t('stat_team_winners'), value: stats.totalWinningTeams, icon: 'bi-people-fill', cls: 'stat-icon-green' }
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
        const gender = lookups.getGameGender(g);
        const genderLabel = gender === 'female' ? t('gender_female') : (gender === 'male' ? t('gender_male') : '');
        const cats = lookups.getGameCategories(g);
        const stageText = cats.map((c) => pickBi(c.name)).join(', ') || '-';
        const resList = lookups.getResultsByGame(g.id);
        const eff = computeEffectiveGameStatus(g, resList);
        const hasDraft = resList.some((res) => !res.published && (res.prizes || []).some((p) => (p.winners || []).length > 0));
        const draftBadge = hasDraft
          ? `<span class="badge text-bg-secondary ms-1">Draft Saved</span>`
          : '';
        return `
          <tr>
            <td>
              <div class="fw-bold">${escapeHtml(pickBi(g.name))}</div>
              ${genderLabel ? `<span class="badge text-bg-light border me-1">${escapeHtml(genderLabel)}</span>` : ''}
              ${g.enabled === false ? '<span class="badge text-bg-secondary">Disabled</span>' : ''}
            </td>
            <td class="small">${escapeHtml(stageText)}</td>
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
