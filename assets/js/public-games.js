/**
 * Public Games Listing Controller
 * Displays the 4 categories: சிறுவர், சிறுமியர், இளைஞர்கள், பெண்கள் without sub-splits.
 */
(function (global) {
  'use strict';

  const { escapeHtml, resolveUrl } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { loadAll, getGameCategoryIds, computeEffectiveGameStatus, createLookupHelpers } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, renderStatusBadge, renderBiHtml, showToast } = global.PongalPortal.ui;

  let cachedData = null;
  const state = {
    search: '',
    categoryId: '',
    gameType: '',
    status: ''
  };

  function getEnabledCategories() {
    return (cachedData.categories || []).filter((c) => c.enabled !== false);
  }

  function populateCategoryControls() {
    const categories = getEnabledCategories();
    const pillsMount = document.getElementById('gamesCategoryPills');
    if (!pillsMount) return;

    pillsMount.innerHTML = `
      <button type="button" class="category-pill-btn ${state.categoryId === '' ? 'active' : ''}" data-cat="">
        ${escapeHtml(t('gender_all'))}
      </button>
      ${categories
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
        populateCategoryControls();
        renderGames();
      });
    });
  }

  function renderGames() {
    if (!cachedData) return;
    const data = cachedData;
    const lookups = createLookupHelpers(data);
    const showSec = !(data.settings && data.settings.language && data.settings.language.showSecondaryLanguageTag === false);
    const searchLower = state.search.trim().toLowerCase();

    const enabledCategories = getEnabledCategories();
    const visibleCategories = state.categoryId
      ? enabledCategories.filter((c) => c.id === state.categoryId)
      : enabledCategories;

    const sectionsHtml = visibleCategories
      .map((cat) => {
        const gamesInCat = data.games.filter((g) => {
          if (g.enabled === false) return false;
          const catIds = getGameCategoryIds(g);
          if (!catIds.includes(cat.id)) return false;
          if (state.gameType && g.gameType !== state.gameType) return false;

          const effStatus = computeEffectiveGameStatus(g, lookups.getResultByGame(g.id, cat.id));
          if (state.status && effStatus !== state.status) return false;

          if (searchLower) {
            const hay = [
              g.name && g.name.en,
              g.name && g.name.ta,
              g.description && g.description.en,
              g.description && g.description.ta,
              cat.name && cat.name.en,
              cat.name && cat.name.ta
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase();
            if (!hay.includes(searchLower)) return false;
          }
          return true;
        });

        if (gamesInCat.length === 0) return '';

        const cardsHtml = gamesInCat
          .map((game) => {
            const res = lookups.getResultByGame(game.id, cat.id);
            const effStatus = computeEffectiveGameStatus(game, res);
            const typeLabel = game.gameType === 'team' ? t('type_team') : t('type_individual');
            const typeIcon = game.gameType === 'team' ? 'bi-people-fill' : 'bi-person-fill';
            const prizes = (game.defaultPrizes || [])
              .filter((p) => p.enabled !== false)
              .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

            const prizeBadges = prizes
              .map((p) => `<span class="badge rounded-pill text-bg-warning bg-opacity-25 text-dark border">${escapeHtml(pickBi(p.position))}</span>`)
              .join(' ');

            const detailsHref = resolveUrl(
              `game-details.html?id=${encodeURIComponent(game.id)}&stage=${encodeURIComponent(cat.id)}`
            );

            return `
              <div class="col-md-6 col-lg-4">
                <div class="festival-card h-100 d-flex flex-column">
                  <div class="festival-card-top-accent"></div>
                  <div class="p-4 flex-grow-1 d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div class="d-flex flex-wrap gap-1 align-items-center">
                        <span class="type-badge"><i class="bi ${typeIcon} me-1"></i>${escapeHtml(typeLabel)}</span>
                      </div>
                      ${renderStatusBadge(effStatus)}
                    </div>
                    <h5 class="fw-bold mb-2">${renderBiHtml(game.name, showSec)}</h5>
                    ${prizes.length ? `<div class="d-flex flex-wrap gap-1 mb-3">${prizeBadges}</div>` : ''}
                    <div class="mt-auto pt-2 border-top d-flex justify-content-end">
                      <a href="${detailsHref}" class="btn btn-sm btn-pongal">
                        ${escapeHtml(t('view_details'))} <i class="bi bi-arrow-right ms-1"></i>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            `;
          })
          .join('');

        const iconCls = cat.group === 'female' ? 'bi-gender-female' : 'bi-gender-male';
        return `
          <section class="mb-5">
            <div class="d-flex align-items-center gap-2 mb-3">
              <h3 class="font-display fw-bold mb-0"><i class="bi ${iconCls} me-1 text-warning-emphasis"></i>${escapeHtml(pickBi(cat.name))}</h3>
              <span class="badge rounded-pill text-bg-light border">${gamesInCat.length}</span>
            </div>
            <div class="row g-4">${cardsHtml}</div>
          </section>
        `;
      })
      .filter(Boolean)
      .join('');

    const mount = document.getElementById('gamesGroupedContainer');
    if (!sectionsHtml) {
      mount.innerHTML = `<div class="alert alert-light border text-center py-4">${escapeHtml(t('no_games_found'))}</div>`;
      return;
    }

    mount.innerHTML = sectionsHtml;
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
      if (state.categoryId && !cachedData.categories.some((c) => c.id === state.categoryId)) {
        state.categoryId = '';
      }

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

      window.addEventListener('pongal:langchange', renderAll);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
