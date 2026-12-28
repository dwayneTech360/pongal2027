/**
 * Public Game Details Controller
 * Supports multi-stage games (Male 6 stages / Female 5 stages) with interactive stage tabs.
 */
(function (global) {
  'use strict';

  const { escapeHtml } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { loadAll, computeEffectiveGameStatus, createLookupHelpers } = global.PongalPortal.store;
  const { renderPublicNavbar, renderPublicFooter, renderStatusBadge, showToast } = global.PongalPortal.ui;

  let cachedData = null;
  let gameId = null;
  let activeStageId = null;

  function prizeBlockClass(idx) {
    if (idx === 0) return 'prize-first';
    if (idx === 1) return 'prize-second';
    if (idx === 2) return 'prize-third';
    return '';
  }

  function renderWinnerEntry(winner, lookups) {
    if (winner.type === 'team') {
      const team = lookups.getTeam(winner.teamId);
      const teamName = team ? pickBi(team.name) : pickBi(winner.name) || 'Team';
      const members = (team && Array.isArray(team.members)) ? team.members : (winner.members || []);
      const membersHtml = members
        .map((m) => {
          const mName = pickBi(m.name);
          const mRole = m.role && pickBi(m.role) ? ` <small class="text-muted">(${escapeHtml(pickBi(m.role))})</small>` : '';
          return `<span class="member-pill"><i class="bi bi-person me-1"></i>${escapeHtml(mName)}${mRole}</span>`;
        })
        .join(' ');

      return `
        <div class="p-3 bg-white border rounded-3 mb-2">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <div class="fw-bold fs-6 text-dark">
              <i class="bi bi-people-fill text-success me-2"></i>${escapeHtml(teamName)}
              ${team && team.name && team.name.ta && team.name.en && team.name.en !== team.name.ta
                ? `<span class="small text-muted fw-normal ms-1">(${escapeHtml(team.name.ta)} / ${escapeHtml(team.name.en)})</span>`
                : ''}
            </div>
            <span class="badge text-bg-light border">${members.length} ${escapeHtml(t('members_count'))}</span>
          </div>
          ${winner.details && pickBi(winner.details) ? `<div class="small text-muted mb-2">${escapeHtml(pickBi(winner.details))}</div>` : ''}
          <div class="small fw-semibold text-secondary mb-1">${escapeHtml(t('team_members_label'))}:</div>
          <div class="d-flex flex-wrap gap-2">${membersHtml || '<span class="text-muted small">-</span>'}</div>
        </div>
      `;
    }

    const participant = lookups.getParticipant(winner.participantId);
    const pName = participant ? pickBi(participant.name) : pickBi(winner.name) || 'Winner';
    const village = participant && participant.villageOrWard ? pickBi(participant.villageOrWard) : '';
    return `
      <div class="winner-chip me-2 mb-2">
        <i class="bi bi-person-circle text-warning-emphasis"></i>
        <div>
          <div>${escapeHtml(pName)}</div>
          ${village || (winner.details && pickBi(winner.details))
            ? `<div class="small text-muted fw-normal">${escapeHtml([village, winner.details ? pickBi(winner.details) : ''].filter(Boolean).join(' • '))}</div>`
            : ''}
        </div>
      </div>
    `;
  }

  function renderDetails() {
    if (!cachedData) return;
    const data = cachedData;
    const lookups = createLookupHelpers(data);

    renderPublicNavbar('games', data.settings);
    renderPublicFooter(data.settings);

    const mount = document.getElementById('gameDetailsMount');
    const game = lookups.getGame(gameId) || data.games.find((g) => g.enabled !== false);

    if (!game) {
      mount.innerHTML = `<div class="alert alert-warning">${escapeHtml(t('no_games_found'))}</div>`;
      return;
    }

    const gender = lookups.getGameGender(game);
    const genderLabel = gender === 'female' ? t('gender_female') : t('gender_male');
    const stages = lookups.getGameCategories(game);

    if (!activeStageId || !stages.some((s) => s.id === activeStageId)) {
      activeStageId = stages.length ? stages[0].id : null;
    }

    const activeStage = activeStageId ? lookups.getCategory(activeStageId) : null;
    const res = activeStageId
      ? lookups.getResultByGame(game.id, activeStageId)
      : lookups.getResultByGame(game.id);
    const effStatus = computeEffectiveGameStatus(game, res);
    const typeLabel = game.gameType === 'team' ? t('type_team') : t('type_individual');
    const typeIcon = game.gameType === 'team' ? 'bi-people-fill' : 'bi-person-fill';

    const stageTabsHtml = stages.length
      ? `
        <div class="mb-4">
          <div class="small fw-semibold text-muted mb-2">${escapeHtml(t('stages_label'))}:</div>
          <div class="d-flex flex-wrap gap-2" id="detailStagePills">
            ${stages
              .map((st) => {
                const stRes = lookups.getResultByGame(game.id, st.id);
                const stDone = stRes && stRes.published;
                return `
                  <button type="button" class="category-pill-btn ${activeStageId === st.id ? 'active' : ''}" data-stage-id="${escapeHtml(st.id)}">
                    ${escapeHtml(pickBi(st.name))}
                    ${stDone ? ' <i class="bi bi-check-circle-fill ms-1"></i>' : ''}
                  </button>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

    let prizesSectionHtml = '';
    if (res && res.published) {
      const enabledPrizes = (res.prizes || [])
        .filter((p) => p.enabled !== false)
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

      prizesSectionHtml = enabledPrizes
        .map((prize, idx) => {
          const winnersHtml = (prize.winners || []).length
            ? prize.winners.map((w) => renderWinnerEntry(w, lookups)).join('')
            : `<span class="text-muted small">-</span>`;
          return `
            <div class="prize-block ${prizeBlockClass(idx)} mb-3">
              <div class="d-flex align-items-center gap-2 mb-2">
                <i class="bi bi-trophy-fill text-warning fs-5"></i>
                <h5 class="fw-bold mb-0">${escapeHtml(pickBi(prize.position))}</h5>
                ${prize.position && prize.position.ta && prize.position.en && prize.position.en !== prize.position.ta
                  ? `<span class="small text-muted">(${escapeHtml(prize.position.ta)} / ${escapeHtml(prize.position.en)})</span>`
                  : ''}
              </div>
              <div>${winnersHtml}</div>
            </div>
          `;
        })
        .join('');
    } else {
      const plannedPrizes = (res && res.prizes ? res.prizes : game.defaultPrizes || [])
        .filter((p) => p.enabled !== false)
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

      prizesSectionHtml = `
        <div class="alert alert-warning bg-opacity-25 border-warning-subtle d-flex align-items-center gap-2">
          <i class="bi bi-hourglass-split fs-5"></i>
          <div>${escapeHtml(effStatus === 'in_progress' ? t('game_details_draft_note') : t('game_details_no_results'))}</div>
        </div>
        ${plannedPrizes.length ? `
          <div class="mt-3">
            <div class="small fw-semibold text-muted mb-2">${escapeHtml(t('prizes_configured'))}:</div>
            <div class="d-flex flex-wrap gap-2">
              ${plannedPrizes.map((p) => `<span class="winner-chip"><i class="bi bi-award text-warning"></i>${escapeHtml(pickBi(p.position))}</span>`).join('')}
            </div>
          </div>
        ` : ''}
      `;
    }

    mount.innerHTML = `
      <div class="festival-card">
        <div class="festival-card-top-accent"></div>
        <div class="p-4 p-md-5">
          <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div class="d-flex flex-wrap gap-2 align-items-center">
              <span class="badge ${gender === 'female' ? 'text-bg-danger' : 'text-bg-primary'} px-3 py-2">${escapeHtml(genderLabel)}</span>
              ${activeStage ? `<span class="badge text-bg-success bg-opacity-10 text-success border border-success-subtle px-3 py-2">${escapeHtml(pickBi(activeStage.name))}</span>` : ''}
              <span class="type-badge px-3 py-2"><i class="bi ${typeIcon} me-1"></i>${escapeHtml(typeLabel)}</span>
            </div>
            ${renderStatusBadge(effStatus)}
          </div>

          <h1 class="font-display fw-bold mb-1">${escapeHtml((game.name && game.name.ta) || (game.name && game.name.en) || '')}</h1>
          ${game.name && game.name.en && game.name.en !== game.name.ta ? `<p class="fs-4 text-success fw-semibold mb-3">${escapeHtml(game.name.en)}</p>` : ''}

          ${stageTabsHtml}

          <hr class="my-4">
          <h3 class="font-display fw-bold mb-3">
            <i class="bi bi-trophy text-warning me-2"></i>${escapeHtml(t('game_details_prizes_title'))}
            ${activeStage ? ` <small class="text-muted fs-6">(${escapeHtml(pickBi(activeStage.name))})</small>` : ''}
          </h3>
          ${prizesSectionHtml}
        </div>
      </div>
    `;

    mount.querySelectorAll('[data-stage-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStageId = btn.getAttribute('data-stage-id');
        renderDetails();
      });
    });
  }

  async function init() {
    try {
      const params = new URLSearchParams(window.location.search);
      gameId = params.get('id');
      activeStageId = params.get('stage') || params.get('category') || null;
      cachedData = await loadAll();
      renderDetails();
      window.addEventListener('pongal:langchange', renderDetails);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
