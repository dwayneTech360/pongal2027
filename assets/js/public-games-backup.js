/**
 * Public Games Listing Controller
 * Supports Male (6 stages) & Female (5 stages) categories, sub-category stage pills, search, type & status filters.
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
    gender: '', // '', 'male', 'female'
    categoryId: '',
    gameType: '',
    status: ''
  };

  function getVisibleStages() {
    const enabled = cachedData.categories.filter((c) => c.enabled !== false);
    if (state.gender) {
      return enabled.filter((c) => (c.group || 'male') === state.gender);
    }
    return enabled;
  }

  function populateCategoryControls() {
    // 1. Gender Tabs (All / Male / Female)
    const genderMount = document.getElementById('gamesGenderPills');
    const genders = [
      { id: '', label: t('gender_all'), icon: 'bi-grid-fill' },
      { id: 'male', label: t('gender_male'), icon: 'bi-gender-male' },
      { id: 'female', label: t('gender_female'), icon: 'bi-gender-female' }
    ];
    genderMount.innerHTML = genders
      .map(
        (g) => `
        <button type="button" class="category-pill-btn ${state.gender === g.id ? 'active' : ''}" data-gender="${g.id}">
          <i class="bi ${g.icon} me-1"></i>${escapeHtml(g.label)}
        </button>`
      )
      .join('');

    genderMount.querySelectorAll('button[data-gender]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.gender = btn.getAttribute('data-gender') || '';
        // Clear selected sub-category if it belongs to a different gender
        if (state.categoryId && state.gender) {
          const cat = cachedData.categories.find((c) => c.id === state.categoryId);
          if (cat && (cat.group || 'male') !== state.gender) {
            state.categoryId = '';
          }
        }
        populateCategoryControls();
        renderGames();
      });
    });

    // 2. Sub-Category Stage Dropdown & Pills
    const stages = getVisibleStages();
    const select = document.getElementById('gamesCategorySelect');
    select.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>` +
      stages
        .map((c) => {
          const prefix = !state.gender && c.group ? `${c.group === 'female' ? t('gender_female') : t('gender_male')} - ` : '';
          return `<option value="${escapeHtml(c.id)}">${escapeHtml(prefix + pickBi(c.name))}</option>`;
        })
        .join('');
    select.value = state.categoryId;

    const pillsMount = document.getElementById('gamesCategoryPills');
    pillsMount.innerHTML = `
      <button type="button" class="category-pill-btn ${state.categoryId === '' ? 'active' : ''}" data-cat="">
        ${escapeHtml(t('filter_all_categories'))}
      </button>
      ${stages
        .map((c) => {
          const prefix = !state.gender && c.group ? `${c.group === 'female' ? t('gender_female') : t('gender_male')}: ` : '';
          return `
            <button type="button" class="category-pill-btn ${state.categoryId === c.id ? 'active' : ''}" data-cat="${escapeHtml(c.id)}">
              ${escapeHtml(prefix + pickBi(c.name))}
            </button>`;
        })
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

    const filteredGames = data.games.filter((g) => {
      if (g.enabled === false) return false;
      const gGender = lookups.getGameGender(g);
      if (state.gender && gGender !== state.gender) return false;

      const stageIds = getGameCategoryIds(g);
      if (state.categoryId && !stageIds.includes(state.categoryId)) return false;
      if (state.gameType && g.gameType !== state.gameType) return false;

      const resList = lookups.getResultsByGame(g.id);
      const effStatus = state.categoryId
        ? computeEffectiveGameStatus(g, lookups.getResultByGame(g.id, state.categoryId))
        : computeEffectiveGameStatus(g, resList);
      if (state.status && effStatus !== state.status) return false;

      if (searchLower) {
        const stagesText = lookups
          .getGameCategories(g)
          .map((c) => `${c.name?.en || ''} ${c.name?.ta || ''}`)
          .join(' ');
        const hay = [
          g.name && g.name.en,
          g.name && g.name.ta,
          g.description && g.description.en,
          g.description && g.description.ta,
          gGender,
          stagesText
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

    // Group cleanly by Male / Female
    const genderSections = [
      { key: 'male', title: t('gender_male'), icon: 'bi-gender-male' },
      { key: 'female', title: t('gender_female'), icon: 'bi-gender-female' }
    ];

    const sectionsHtml = genderSections
      .map((sec) => {
        const gamesInSec = filteredGames.filter((g) => lookups.getGameGender(g) === sec.key);
        if (gamesInSec.length === 0) return '';

        const cardsHtml = gamesInSec
          .map((game) => {
            const res = state.categoryId
              ? lookups.getResultByGame(game.id, state.categoryId)
              : lookups.getResultsByGame(game.id);
            const effStatus = computeEffectiveGameStatus(game, res);
            const typeLabel = game.gameType === 'team' ? t('type_team') : t('type_individual');
            const typeIcon = game.gameType === 'team' ? 'bi-people-fill' : 'bi-person-fill';
            const prizes = (game.defaultPrizes || [])
              .filter((p) => p.enabled !== false)
              .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
            const stages = lookups.getGameCategories(game);

            const stageBadges = stages
              .map((st) => {
                const isActiveStage = state.categoryId === st.id;
                return `<span class="badge rounded-pill ${isActiveStage ? 'text-bg-success' : 'text-bg-light text-dark border'}">${escapeHtml(pickBi(st.name))}</span>`;
              })
              .join(' ');

            const prizeBadges = prizes
              .map((p) => `<span class="badge rounded-pill text-bg-warning bg-opacity-25 text-dark border">${escapeHtml(pickBi(p.position))}</span>`)
              .join(' ');

            const detailsHref = resolveUrl(
              `game-details.html?id=${encodeURIComponent(game.id)}${state.categoryId ? `&stage=${encodeURIComponent(state.categoryId)}` : ''}`
            );

            return `
              <div class="col-md-6 col-lg-4">
                <div class="festival-card h-100 d-flex flex-column">
                  <div class="festival-card-top-accent"></div>
                  <div class="p-4 flex-grow-1 d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div class="d-flex flex-wrap gap-1 align-items-center">
                        ${game.serialNo ? `<span class="badge text-bg-light border">#${game.serialNo}</span>` : ''}
                        <span class="type-badge"><i class="bi ${typeIcon} me-1"></i>${escapeHtml(typeLabel)}</span>
                      </div>
                      ${renderStatusBadge(effStatus)}
                    </div>
                    <h5 class="fw-bold mb-2">${renderBiHtml(game.name, showSec)}</h5>
                    <div class="d-flex flex-wrap gap-1 mb-2">${stageBadges}</div>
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

        return `
          <section class="mb-5">
            <div class="d-flex align-items-center gap-2 mb-3">
              <h3 class="font-display fw-bold mb-0"><i class="bi ${sec.icon} me-1 text-warning-emphasis"></i>${escapeHtml(sec.title)}</h3>
              <span class="badge rounded-pill text-bg-light border">${gamesInSec.length}</span>
            </div>
            <div class="row g-4">${cardsHtml}</div>
          </section>
        `;
      })
      .join('');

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
      state.gender = params.get('gender') || '';
      state.categoryId = params.get('category') || '';

      cachedData = await loadAll();
      const [bCats, bGames] = await Promise.all([
        fetch(resolveUrl('data/categories-backup.txt')).then(r => r.json()),
        fetch(resolveUrl('data/games-backup.txt')).then(r => r.json())
      ]);
      cachedData.categories = (bCats.categories || []).slice().sort((a,b) => (a.displayOrder||0)-(b.displayOrder||0));
      cachedData.games = (bGames.games || []).slice().sort((a,b) => (a.displayOrder||0)-(b.displayOrder||0));
      if (state.categoryId && !state.gender) {
        const cat = cachedData.categories.find((c) => c.id === state.categoryId);
        if (cat && cat.group) state.gender = cat.group;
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
