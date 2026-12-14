/**
 * Public Games Listing Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, resolveUrl } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { loadAll, computeEffectiveGameStatus, createLookupHelpers } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, renderStatusBadge, renderBiHtml, showToast } = global.PongalPortal.ui;

  let cachedData = null;
  const state = {
    search: '',
    categoryId: '',
    gameType: '',
    status: ''
  };

  function populateCategoryControls() {
    const enabledCategories = cachedData.categories.filter((c) => c.enabled !== false);
    const select = document.getElementById('gamesCategorySelect');
    const current = state.categoryId;
    select.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>` +
      enabledCategories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(pickBi(c.name))}</option>`).join('');
    select.value = current;

    const pillsMount = document.getElementById('gamesCategoryPills');
    pillsMount.innerHTML = `
      <button type="button" class="category-pill-btn ${state.categoryId === '' ? 'active' : ''}" data-cat="">
        ${escapeHtml(t('filter_all_categories'))}
      </button>
      ${enabledCategories
        .map(
          (c) => `
          <button type="button" class="category-pill-btn ${state.categoryId === c.id ? 'active' : ''}" data-cat="${escapeHtml(c.id)}">
            ${escapeHtml(pickBi(c.name))}
          </button>`
        )
        .join('')}
    `;

    pillsMount.querySelectorAll('button[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.categoryId = btn.getAttribute('data-cat') || '';
        select.value = state.categoryId;
        renderGames();
        populateCategoryControls();
      });
    });
  }

  function renderGames() {
    if (!cachedData) return;
    const data = cachedData;
    const lookups = createLookupHelpers(data);
    const showSec = !(data.settings && data.settings.language && data.settings.language.showSecondaryLanguageTag === false);
    const searchLower = state.search.trim().toLowerCase();

    const enabledCategories = data.categories.filter((c) => c.enabled !== false);
    const enabledCategoryIds = new Set(enabledCategories.map((c) => c.id));

    const filteredGames = data.games.filter((g) => {
      if (g.enabled === false) return false;
      if (state.categoryId && g.categoryId !== state.categoryId) return false;
      if (state.gameType && g.gameType !== state.gameType) return false;

      const res = lookups.getResultByGame(g.id);
      const effStatus = computeEffectiveGameStatus(g, res);
      if (state.status && effStatus !== state.status) return false;

      if (searchLower) {
        const cat = lookups.getCategory(g.categoryId);
        const hay = [
          g.name && g.name.en,
          g.name && g.name.ta,
          g.description && g.description.en,
          g.description && g.description.ta,
          cat && cat.name && cat.name.en,
          cat && cat.name && cat.name.ta
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const mount = document.getElementById('gamesGroupedContainer');
    if (filteredGames.length === 0) {
      mount.innerHTML = `<div class="alert alert-light border text-center py-4">${escapeHtml(t('no_games_found'))}</div>`;
      return;
    }

    // Group by category order
    const groups = [];
    enabledCategories.forEach((cat) => {
      const gamesInCat = filteredGames.filter((g) => g.categoryId === cat.id);
      if (gamesInCat.length > 0) groups.push({ category: cat, games: gamesInCat });
    });
    // Include any uncategorized / disabled-category games gracefully if matched
    const orphanGames = filteredGames.filter((g) => !enabledCategoryIds.has(g.categoryId));
    if (orphanGames.length > 0) {
      groups.push({ category: { id: '_other', name: { en: 'Other Games', ta: 'பிற விளையாட்டுகள்' } }, games: orphanGames });
    }

    mount.innerHTML = groups
      .map((grp) => {
        const cardsHtml = grp.games
          .map((game) => {
            const res = lookups.getResultByGame(game.id);
            const effStatus = computeEffectiveGameStatus(game, res);
            const typeLabel = game.gameType === 'team' ? t('type_team') : t('type_individual');
            const typeIcon = game.gameType === 'team' ? 'bi-people-fill' : 'bi-person-fill';
            const prizes = (res && res.prizes ? res.prizes : game.defaultPrizes || [])
              .filter((p) => p.enabled !== false)
              .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

            const prizeBadges = prizes
              .map((p) => `<span class="badge rounded-pill text-bg-warning bg-opacity-25 text-dark border">${escapeHtml(pickBi(p.position))}</span>`)
              .join(' ');

            return `
              <div class="col-md-6 col-lg-4">
                <div class="festival-card h-100 d-flex flex-column">
                  <div class="festival-card-top-accent"></div>
                  <div class="p-4 flex-grow-1 d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <span class="type-badge"><i class="bi ${typeIcon} me-1"></i>${escapeHtml(typeLabel)}</span>
                      ${renderStatusBadge(effStatus)}
                    </div>
                    <h5 class="fw-bold mb-2">${renderBiHtml(game.name, showSec)}</h5>
                    <p class="small text-muted flex-grow-1 mb-3">${escapeHtml(pickBi(game.description))}</p>
                    ${prizes.length ? `<div class="d-flex flex-wrap gap-1 mb-3">${prizeBadges}</div>` : ''}
                    <div class="pt-2 border-top d-flex justify-content-end">
                      <a href="${resolveUrl(`game-details.html?id=${encodeURIComponent(game.id)}`)}" class="btn btn-sm btn-pongal">
                        ${escapeHtml(t('view_details'))} <i class="bi bi-arrow-right ms-1"></i>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            `;
          })
          .join('');

        return `
          <section class="mb-5">
            <div class="d-flex align-items-center gap-2 mb-3">
              <h3 class="font-display fw-bold mb-0">${escapeHtml(pickBi(grp.category.name))}</h3>
              <span class="badge rounded-pill text-bg-light border">${grp.games.length}</span>
            </div>
            <div class="row g-4">${cardsHtml}</div>
          </section>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderPublicNavbar('games', cachedData.settings);
    renderPublicFooter(cachedData.settings);
    global.PongalPortal.i18n.applyTranslations();
    populateCategoryControls();
    renderGames();
  }

  async function init() {
    try {
      const params = new URLSearchParams(window.location.search);
      state.categoryId = params.get('category') || '';

      cachedData = await loadAll();
      renderAll();

      document.getElementById('gamesSearchInput').addEventListener('input', (e) => {
        state.search = e.target.value;
        renderGames();
      });
      document.getElementById('gamesTypeFilter').addEventListener('change', (e) => {
        state.gameType = e.target.value;
        renderGames();
      });
      document.getElementById('gamesStatusFilter').addEventListener('change', (e) => {
        state.status = e.target.value;
        renderGames();
      });
      document.getElementById('gamesCategorySelect').addEventListener('change', (e) => {
        state.categoryId = e.target.value;
        populateCategoryControls();
        renderGames();
      });

      window.addEventListener('pongal:langchange', renderAll);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
