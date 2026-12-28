/**
 * Public Consolidated Winners Page Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, resolveUrl } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { loadAll, createLookupHelpers } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, showToast } = global.PongalPortal.ui;

  let cachedData = null;
  const state = {
    search: '',
    gender: '',
    categoryId: '',
    gameType: ''
  };

  function populateFilters() {
    const enabledCategories = cachedData.categories.filter(
      (c) => c.enabled !== false && (!state.gender || (c.group || 'male') === state.gender)
    );
    const select = document.getElementById('winnersCategoryFilter');
    const prev = state.categoryId;
    select.innerHTML = `<option value="">${escapeHtml(t('filter_all_categories'))}</option>` +
      enabledCategories
        .map((c) => {
          const prefix = !state.gender && c.group ? `${c.group === 'female' ? t('gender_female') : t('gender_male')} - ` : '';
          return `<option value="${escapeHtml(c.id)}">${escapeHtml(prefix + pickBi(c.name))}</option>`;
        })
        .join('');
    select.value = enabledCategories.some((c) => c.id === prev) ? prev : '';
    state.categoryId = select.value;
  }

  function renderWinnersList() {
    if (!cachedData) return;
    const data = cachedData;
    const lookups = createLookupHelpers(data);
    const searchLower = state.search.trim().toLowerCase();

    const fest = (data.settings && data.settings.festival) || {};
    document.getElementById('printFestivalTitle').textContent = `${pickBi(fest.name)} - ${t('winners_page_title')}`;
    document.getElementById('printTimestamp').textContent = new Date().toLocaleString();

    const publishedGames = data.results
      .filter((r) => r.published)
      .map((res) => ({ res, game: lookups.getGame(res.gameId) }))
      .filter((item) => item.game && item.game.enabled !== false);

    const cardsHtml = [];

    publishedGames.forEach(({ res, game }) => {
      const catId = res.categoryId || game.categoryId;
      const cat = lookups.getCategory(catId);
      const gender = lookups.getGameGender(game);
      if (state.gender && gender !== state.gender) return;
      if (state.categoryId && catId !== state.categoryId) return;
      if (state.gameType && game.gameType !== state.gameType) return;

      const activePrizes = (res.prizes || [])
        .filter((p) => p.enabled !== false && (p.winners || []).length > 0)
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

      const filteredPrizes = activePrizes.filter((prize) => {
        if (!searchLower) return true;
        const gameText = `${game.name.en || ''} ${game.name.ta || ''} ${cat ? `${cat.name.en || ''} ${cat.name.ta || ''}` : ''}`.toLowerCase();
        if (gameText.includes(searchLower)) return true;

        const prizeText = `${prize.position.en || ''} ${prize.position.ta || ''}`.toLowerCase();
        if (prizeText.includes(searchLower)) return true;

        return (prize.winners || []).some((w) => {
          if (w.type === 'team') {
            const team = lookups.getTeam(w.teamId);
            if (!team) return false;
            const teamStr = [
              team.name.en,
              team.name.ta,
              ...(team.members || []).flatMap((m) => [m.name && m.name.en, m.name && m.name.ta])
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase();
            return teamStr.includes(searchLower);
          }
          const part = lookups.getParticipant(w.participantId);
          const pStr = part ? `${part.name.en || ''} ${part.name.ta || ''}`.toLowerCase() : '';
          return pStr.includes(searchLower);
        });
      });

      if (filteredPrizes.length === 0) return;

      const genderLabel = gender === 'female' ? t('gender_female') : t('gender_male');
      const prizeRows = filteredPrizes
        .map((prize) => {
          const winnersHtml = (prize.winners || [])
            .map((w) => {
              if (w.type === 'team') {
                const team = lookups.getTeam(w.teamId);
                const members = (team && team.members) || w.members || [];
                return `
                  <div class="p-2 bg-light rounded-3 mb-2 border">
                    <div class="fw-bold">
                      <i class="bi bi-people-fill text-success me-1"></i>
                      ${escapeHtml(team ? pickBi(team.name) : pickBi(w.name) || 'Team')}
                      <span class="badge text-bg-light text-dark border ms-1">${escapeHtml(t('winner_team_label'))}</span>
                    </div>
                    <div class="d-flex flex-wrap gap-1 mt-2">
                      ${members.map((m) => `<span class="member-pill">${escapeHtml(pickBi(m.name))}</span>`).join('')}
                    </div>
                  </div>
                `;
              }
              const part = lookups.getParticipant(w.participantId);
              const name = part ? pickBi(part.name) : pickBi(w.name) || 'Winner';
              const ward = part && part.villageOrWard ? pickBi(part.villageOrWard) : '';
              return `
                <div class="winner-chip me-2 mb-1">
                  <i class="bi bi-person-fill text-warning-emphasis"></i>
                  <span>${escapeHtml(name)}</span>
                  ${ward ? `<small class="text-muted fw-normal">(${escapeHtml(ward)})</small>` : ''}
                </div>
              `;
            })
            .join('');

          return `
            <div class="prize-block mb-2">
              <div class="fw-bold text-warning-emphasis mb-1">
                <i class="bi bi-award-fill me-1"></i>${escapeHtml(pickBi(prize.position))}
              </div>
              <div>${winnersHtml}</div>
            </div>
          `;
        })
        .join('');

      cardsHtml.push(`
        <div class="festival-card mb-4">
          <div class="festival-card-top-accent"></div>
          <div class="p-4">
            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
              <div>
                <h4 class="fw-bold mb-1">
                  <a href="${resolveUrl(`game-details.html?id=${encodeURIComponent(game.id)}${catId ? `&stage=${encodeURIComponent(catId)}` : ''}`)}" class="text-decoration-none text-dark">
                    ${escapeHtml(pickBi(game.name))}
                  </a>
                </h4>
                <div class="d-flex flex-wrap gap-2 small">
                  <span class="badge ${gender === 'female' ? 'text-bg-danger' : 'text-bg-primary'}">${escapeHtml(genderLabel)}</span>
                  ${cat ? `<span class="badge text-bg-success bg-opacity-10 text-success border border-success-subtle">${escapeHtml(pickBi(cat.name))}</span>` : ''}
                  <span class="type-badge">${escapeHtml(game.gameType === 'team' ? t('type_team') : t('type_individual'))}</span>
                </div>
              </div>
              <a href="${resolveUrl(`game-details.html?id=${encodeURIComponent(game.id)}${catId ? `&stage=${encodeURIComponent(catId)}` : ''}`)}" class="btn btn-sm btn-pongal-outline no-print">
                ${escapeHtml(t('view_details'))}
              </a>
            </div>
            ${prizeRows}
          </div>
        </div>
      `);
    });

    const mount = document.getElementById('winnersListContainer');
    if (cardsHtml.length === 0) {
      mount.innerHTML = `<div class="alert alert-light border text-center py-4">${escapeHtml(t('no_winners_found'))}</div>`;
    } else {
      mount.innerHTML = cardsHtml.join('');
    }
  }

  function renderAll() {
    renderPublicNavbar('winners', cachedData.settings);
    renderPublicFooter(cachedData.settings);
    global.PongalPortal.i18n.applyTranslations();
    populateFilters();
    renderWinnersList();
  }

  async function init() {
    try {
      cachedData = await loadAll();
      renderAll();

      document.getElementById('winnersSearchInput').addEventListener('input', (e) => {
        state.search = e.target.value;
        renderWinnersList();
      });
      document.getElementById('winnersGenderFilter').addEventListener('change', (e) => {
        state.gender = e.target.value;
        populateFilters();
        renderWinnersList();
      });
      document.getElementById('winnersCategoryFilter').addEventListener('change', (e) => {
        state.categoryId = e.target.value;
        renderWinnersList();
      });
      document.getElementById('winnersTypeFilter').addEventListener('change', (e) => {
        state.gameType = e.target.value;
        renderWinnersList();
      });
      document.getElementById('printWinnersBtn').addEventListener('click', () => {
        window.print();
      });

      window.addEventListener('pongal:langchange', renderAll);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
