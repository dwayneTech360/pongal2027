/**
 * Public Homepage Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, resolveUrl } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { loadAll, hasPublishedWinner, computeEffectiveGameStatus, computeStats, createLookupHelpers } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, renderStatusBadge, renderBiHtml, showToast } = global.PongalPortal.ui;

  let cachedData = null;

  function renderPage() {
    if (!cachedData) return;
    const data = cachedData;
    const lookups = createLookupHelpers(data);
    const stats = computeStats(data);
    const showSec = !(data.settings && data.settings.language && data.settings.language.showSecondaryLanguageTag === false);

    renderPublicNavbar('home', data.settings);
    renderPublicFooter(data.settings);

    // Hero bilingual festival info
    const fest = (data.settings && data.settings.festival) || {};
    document.getElementById('heroFestivalTitleEn').textContent = (fest.name && fest.name.en) || 'Grand Pongal Celebrations';
    document.getElementById('heroFestivalTitleTa').textContent = (fest.name && fest.name.ta) || 'மாபெரும் பொங்கல் விழா';
    document.getElementById('heroFestivalSubtitle').textContent = pickBi(fest.subtitle);

    const invCard = document.getElementById('heroInvitationCard');
    const invTaEl = document.getElementById('heroInvitationTa');
    const invEnEl = document.getElementById('heroInvitationEn');
    if (invCard && invTaEl && invEnEl) {
      const taText = (fest.invitation && fest.invitation.ta) || '';
      const enText = (fest.invitation && fest.invitation.en) || '';
      if (!taText && !enText) {
        invCard.style.display = 'none';
      } else {
        invCard.style.display = '';
        invTaEl.textContent = taText || enText;
        const lang = global.PongalPortal.i18n.getLang();
        invEnEl.textContent = (lang === 'en' && taText && enText) ? enText : '';
        invEnEl.style.display = invEnEl.textContent ? '' : 'none';
      }
    }

    const metaParts = [];
    if (fest.organizer) metaParts.push(`<span class="me-3"><i class="bi bi-people-fill me-1 text-warning-emphasis"></i>${escapeHtml(pickBi(fest.organizer))}</span>`);
    if (fest.venue) metaParts.push(`<span class="me-3"><i class="bi bi-geo-alt-fill me-1 text-danger"></i>${escapeHtml(pickBi(fest.venue))}</span>`);
    if (fest.year) metaParts.push(`<span><i class="bi bi-calendar-event me-1 text-success"></i>${escapeHtml(fest.year)}</span>`);
    document.getElementById('heroMetaInfo').innerHTML = metaParts.join('');

    // Stats
    document.getElementById('statTotalGames').textContent = stats.totalGames;
    document.getElementById('statCompletedGames').textContent = stats.completedGames;
    document.getElementById('statUpcomingGames').textContent = stats.upcomingGames + stats.inProgressGames;
    document.getElementById('statTotalWinners').textContent = stats.totalWinners;

    // Categories Grid
    const enabledCategories = data.categories.filter((c) => c.enabled !== false);
    const catMount = document.getElementById('homeCategoriesGrid');
    if (enabledCategories.length === 0) {
      catMount.innerHTML = `<div class="col-12"><div class="alert alert-light border">No categories configured yet.</div></div>`;
    } else {
      catMount.innerHTML = enabledCategories
        .map((cat) => {
          const gameCount = data.games.filter((g) => g.enabled !== false && g.categoryId === cat.id).length;
          return `
            <div class="col-6 col-md-4 col-lg">
              <a href="${resolveUrl(`games.html?category=${encodeURIComponent(cat.id)}`)}" class="text-decoration-none">
                <div class="festival-card h-100 p-3">
                  <div class="d-flex justify-content-between align-items-start mb-2">
                    <span class="stat-icon stat-icon-orange" style="width:38px;height:38px;font-size:1rem;">
                      <i class="bi bi-grid-fill"></i>
                    </span>
                    <span class="badge text-bg-light border">${gameCount}</span>
                  </div>
                  <div class="fw-bold text-dark">${renderBiHtml(cat.name, showSec)}</div>
                  ${cat.description ? `<div class="small text-muted mt-1">${escapeHtml(pickBi(cat.description))}</div>` : ''}
                </div>
              </a>
            </div>
          `;
        })
        .join('');
    }

    // Featured Games (up to 6 enabled games)
    const enabledGames = data.games.filter((g) => g.enabled !== false).slice(0, 6);
    const gamesMount = document.getElementById('homeFeaturedGamesGrid');
    if (enabledGames.length === 0) {
      gamesMount.innerHTML = `<div class="col-12"><div class="alert alert-light border">${escapeHtml(t('no_games_found'))}</div></div>`;
    } else {
      gamesMount.innerHTML = enabledGames
        .map((game) => {
          const cat = lookups.getCategory(game.categoryId);
          const res = lookups.getResultByGame(game.id);
          const effStatus = computeEffectiveGameStatus(game, res);
          const typeLabel = game.gameType === 'team' ? t('type_team') : t('type_individual');
          const typeIcon = game.gameType === 'team' ? 'bi-people-fill' : 'bi-person-fill';
          const prizeCount = (res && res.prizes ? res.prizes : game.defaultPrizes || []).filter((p) => p.enabled !== false).length;

          return `
            <div class="col-md-6 col-lg-4">
              <div class="festival-card h-100 d-flex flex-column">
                <div class="festival-card-top-accent"></div>
                <div class="p-4 flex-grow-1 d-flex flex-column">
                  <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <span class="type-badge"><i class="bi ${typeIcon} me-1"></i>${escapeHtml(typeLabel)}</span>
                    ${renderStatusBadge(effStatus)}
                  </div>
                  <h5 class="fw-bold mb-1">${renderBiHtml(game.name, showSec)}</h5>
                  ${cat ? `<div class="small text-success fw-semibold mb-2"><i class="bi bi-tag me-1"></i>${escapeHtml(pickBi(cat.name))}</div>` : ''}
                  <p class="small text-muted flex-grow-1 mb-3">${escapeHtml(pickBi(game.description))}</p>
                  <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                    <span class="small text-muted"><i class="bi bi-award text-warning me-1"></i>${prizeCount} ${escapeHtml(t('prizes_configured'))}</span>
                    <a href="${resolveUrl(`game-details.html?id=${encodeURIComponent(game.id)}`)}" class="btn btn-sm btn-pongal-outline">
                      ${escapeHtml(t('view_details'))} <i class="bi bi-chevron-right"></i>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Latest Published Winners (up to 4 completed games)
    const publishedResults = data.results
      .filter((r) => hasPublishedWinner(r) && data.games.some((g) => g.id === r.gameId && g.enabled !== false))
      .slice(0, 4);
    const winnersMount = document.getElementById('homeWinnersPreviewGrid');
    if (publishedResults.length === 0) {
      winnersMount.innerHTML = `<div class="col-12"><div class="alert alert-light border">${escapeHtml(t('game_details_no_results'))}</div></div>`;
    } else {
      winnersMount.innerHTML = publishedResults
        .map((res) => {
          const game = lookups.getGame(res.gameId);
          const cat = game ? lookups.getCategory(game.categoryId) : null;
          const activePrizes = (res.prizes || [])
            .filter((p) => p.enabled !== false && (p.winners || []).length > 0)
            .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

          const prizeRows = activePrizes
            .map((p) => {
              const names = (p.winners || [])
                .map((w) => {
                  if (w.type === 'team') {
                    const team = lookups.getTeam(w.teamId);
                    return team ? pickBi(team.name) : pickBi(w.name) || 'Team';
                  }
                  const part = lookups.getParticipant(w.participantId);
                  return part ? pickBi(part.name) : pickBi(w.name) || 'Participant';
                })
                .join(', ');
              return `
                <div class="d-flex justify-content-between align-items-baseline border-bottom py-1 small">
                  <span class="fw-semibold text-warning-emphasis">${escapeHtml(pickBi(p.position))}</span>
                  <span class="fw-bold text-end">${escapeHtml(names)}</span>
                </div>
              `;
            })
            .join('');

          return `
            <div class="col-md-6">
              <div class="festival-card h-100 p-4">
                <div class="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <h5 class="fw-bold mb-0">${escapeHtml(pickBi(game.name))}</h5>
                    ${cat ? `<span class="small text-success fw-semibold">${escapeHtml(pickBi(cat.name))}</span>` : ''}
                  </div>
                  <a href="${resolveUrl(`game-details.html?id=${encodeURIComponent(game.id)}`)}" class="btn btn-sm btn-pongal-outline">
                    ${escapeHtml(t('view_details'))}
                  </a>
                </div>
                <div class="mt-2">${prizeRows}</div>
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  async function init() {
    try {
      cachedData = await loadAll();
      renderPage();
      window.addEventListener('pongal:langchange', renderPage);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
