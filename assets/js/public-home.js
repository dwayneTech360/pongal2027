/**
 * Public Homepage Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, resolveUrl } = global.PongalPortal.config;
  const { t, pickBi, pickBiOther } = global.PongalPortal.i18n;
  const { loadAll, getGameCategoryIds, computeEffectiveGameStatus, computeStats, createLookupHelpers } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, renderStatusBadge, renderBiHtml, buildWhatsAppUrl, showToast } = global.PongalPortal.ui;

  let cachedData = null;

  function renderPage() {
    if (!cachedData) return;
    const data = cachedData;
    const lookups = createLookupHelpers(data);
    const stats = computeStats(data);
    const showSec = !(data.settings && data.settings.language && data.settings.language.showSecondaryLanguageTag === false);

    renderPublicNavbar('home', data.settings);
    renderPublicFooter(data.settings);

    // Hero bilingual festival info (Primary language first — Tamil by default)
    const fest = (data.settings && data.settings.festival) || {};
    const titlePrimary = pickBi(fest.name) || 'மாபெரும் பொங்கல் விழா';
    const titleSecondary = showSec ? pickBiOther(fest.name) : '';
    const yearStr = fest.year ? ` ${fest.year}` : '';
    document.getElementById('heroFestivalTitlePrimary').textContent = `${titlePrimary}${yearStr}`;
    const secEl = document.getElementById('heroFestivalTitleSecondary');
    if (titleSecondary) {
      secEl.textContent = `${titleSecondary}${yearStr}`;
      secEl.style.display = '';
    } else {
      secEl.style.display = 'none';
    }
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

    const homeWaBtn = document.getElementById('homeShareWaBtn');
    if (homeWaBtn) {
      const shareText = `${titlePrimary}${yearStr}\n${pickBi(fest.venue) || ''}`.trim();
      homeWaBtn.href = buildWhatsAppUrl(shareText, window.location.href);
    }

    // Stats
    document.getElementById('statTotalGames').textContent = stats.totalGames;
    document.getElementById('statCompletedGames').textContent = stats.completedGames;
    document.getElementById('statUpcomingGames').textContent = stats.upcomingGames + stats.inProgressGames;
    document.getElementById('statTotalWinners').textContent = stats.totalWinners;

    // Categories Grid: 4 categories (சிறுவர், சிறுமியர், இளைஞர்கள், பெண்கள்)
    const enabledCategories = data.categories.filter((c) => c.enabled !== false);
    const catMount = document.getElementById('homeCategoriesGrid');
    if (enabledCategories.length === 0) {
      catMount.innerHTML = `<div class="col-12"><div class="alert alert-light border">No categories configured yet.</div></div>`;
    } else {
      const iconCycle = ['stat-icon-orange', 'stat-icon-green', 'stat-icon-gold', 'stat-icon-brown'];
      catMount.innerHTML = enabledCategories
        .map((cat, idx) => {
          const count = data.games.filter(
            (g) => g.enabled !== false && getGameCategoryIds(g).includes(cat.id)
          ).length;
          const icon = cat.group === 'female' ? 'bi-gender-female' : 'bi-gender-male';

          return `
            <div class="col-6 col-lg-3">
              <a href="${resolveUrl(`games.html?category=${encodeURIComponent(cat.id)}`)}" class="text-decoration-none text-dark d-block h-100">
                <div class="festival-card h-100 p-3 p-md-4 d-flex flex-column justify-content-between">
                  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <span class="stat-icon ${iconCycle[idx % iconCycle.length]}"><i class="bi ${icon}"></i></span>
                    <span class="badge rounded-pill text-bg-light border text-wrap text-start" style="font-size:0.74rem; max-width:100%;">${count} ${escapeHtml(t('nav_games'))}</span>
                  </div>
                  <div style="min-width:0;">
                    <h5 class="fw-bold mb-1">${renderBiHtml(cat.name, showSec)}</h5>
                    <div class="small text-warning-emphasis fw-semibold">${escapeHtml(t('view_all_games'))} <i class="bi bi-arrow-right ms-1"></i></div>
                  </div>
                </div>
              </a>
            </div>
          `;
        })
        .join('');
    }

    // Featured Games (up to 6 enabled games across categories)
    const enabledGames = data.games.filter((g) => g.enabled !== false).slice(0, 6);
    const gamesMount = document.getElementById('homeFeaturedGamesGrid');
    if (enabledGames.length === 0) {
      gamesMount.innerHTML = `<div class="col-12"><div class="alert alert-light border">${escapeHtml(t('no_games_found'))}</div></div>`;
    } else {
      gamesMount.innerHTML = enabledGames
        .map((game) => {
          const stages = lookups.getGameCategories(game);
          const resList = lookups.getResultsByGame(game.id);
          const effStatus = computeEffectiveGameStatus(game, resList);
          const typeLabel = game.gameType === 'team' ? t('type_team') : t('type_individual');
          const typeIcon = game.gameType === 'team' ? 'bi-people-fill' : 'bi-person-fill';
          const prizeCount = (game.defaultPrizes || []).filter((p) => p.enabled !== false).length;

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
                  <div class="d-flex flex-wrap gap-1 mb-3">
                    ${stages.map((st) => `<span class="badge rounded-pill text-bg-light border text-dark">${escapeHtml(pickBi(st.name))}</span>`).join('')}
                  </div>
                  <div class="mt-auto d-flex justify-content-between align-items-center pt-2 border-top">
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

    // Latest Published Winners (up to 4 published stage results)
    const publishedResults = data.results
      .filter((r) => r.published && data.games.some((g) => g.id === r.gameId && g.enabled !== false))
      .slice(0, 4);
    const winnersMount = document.getElementById('homeWinnersPreviewGrid');
    if (publishedResults.length === 0) {
      winnersMount.innerHTML = `<div class="col-12"><div class="alert alert-light border">${escapeHtml(t('game_details_no_results'))}</div></div>`;
    } else {
      winnersMount.innerHTML = publishedResults
        .map((res) => {
          const game = lookups.getGame(res.gameId);
          const cat = lookups.getCategory(res.categoryId || game.categoryId);
          const gender = lookups.getGameGender(game);
          const genderLabel = gender === 'female' ? t('gender_female') : t('gender_male');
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
                    <span class="small text-success fw-semibold">${escapeHtml(genderLabel)}${cat ? ` • ${escapeHtml(pickBi(cat.name))}` : ''}</span>
                  </div>
                  <a href="${resolveUrl(`game-details.html?id=${encodeURIComponent(game.id)}${res.categoryId ? `&stage=${encodeURIComponent(res.categoryId)}` : ''}`)}" class="btn btn-sm btn-pongal-outline">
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
