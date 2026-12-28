/**
 * Admin Dynamic Prizes & Winners Management Controller
 * Supports:
 * - Unlimited custom prize positions (add, edit, delete, enable/disable, reorder)
 * - Multiple winners per prize position (0..N individual winners or 0..N winning teams)
 * - Quick inline participant registration (writes to participants.txt)
 * - Draft vs Published workflow (automatic game status determination)
 */
(function (global) {
  'use strict';

  const { escapeHtml, generateId, deepClone } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { computeEffectiveGameStatus, getGameCategoryIds } = global.PongalPortal.store;
  const { confirmDialog, renderStatusBadge, showToast } = global.PongalPortal.ui;
  const { renderAdminShell, saveWithFeedback, loadAllAdminData, translateFieldPair, autoFillMissingPair, wireTranslateButtons, requireEitherLanguage } = global.PongalPortal.admin;

  let stateData = { categories: [], games: [], participants: [], teams: [], results: [] };
  let selectedGameId = null;
  let selectedStageId = '';
  let workingResult = null;
  let qpModal = null;

  function buildDefaultPrizesForGame(game) {
    const template = (game && Array.isArray(game.defaultPrizes) && game.defaultPrizes.length)
      ? game.defaultPrizes
      : [
          { position: { en: '1st Prize', ta: 'முதல் பரிசு' }, enabled: true, displayOrder: 1 },
          { position: { en: '2nd Prize', ta: 'இரண்டாம் பரிசு' }, enabled: true, displayOrder: 2 },
          { position: { en: '3rd Prize', ta: 'மூன்றாம் பரிசு' }, enabled: true, displayOrder: 3 }
        ];
    return template.map((p, i) => ({
      id: generateId('prize'),
      position: { en: p.position?.en || '', ta: p.position?.ta || '' },
      displayOrder: i + 1,
      enabled: p.enabled !== false,
      winners: []
    }));
  }

  function loadWorkingResultForSelectedGame() {
    const game = stateData.games.find((g) => g.id === selectedGameId);
    if (!game) {
      workingResult = null;
      return;
    }
    const existing = stateData.results.find((r) =>
      r.gameId === game.id && (!selectedStageId || r.categoryId === selectedStageId)
    );
    if (existing) {
      workingResult = deepClone(existing);
      workingResult.prizes = (workingResult.prizes || []).sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    } else {
      workingResult = {
        id: generateId('result'),
        gameId: game.id,
        categoryId: selectedStageId || game.categoryId || '',
        prizes: buildDefaultPrizesForGame(game),
        published: false,
        updatedAt: new Date().toISOString()
      };
    }
  }

  function populateStageSelect() {
    const stageSel = document.getElementById('winnerStageSelect');
    if (!stageSel) return;
    const game = stateData.games.find((g) => g.id === selectedGameId);
    const catMap = new Map(stateData.categories.map((c) => [c.id, c]));
    const stageIds = game ? getGameCategoryIds(game) : [];

    if (!stageIds.length) {
      selectedStageId = '';
      stageSel.innerHTML = `<option value="">-- No Stages --</option>`;
      stageSel.disabled = true;
      return;
    }

    stageSel.disabled = false;
    stageSel.innerHTML = stageIds
      .map((cid) => {
        const c = catMap.get(cid);
        const ta = c?.name?.ta || '';
        const en = c?.name?.en || '';
        const label = c ? (ta && en && ta !== en ? `${ta} (${en})` : (ta || en)) : cid;
        return `<option value="${escapeHtml(cid)}">${escapeHtml(label)}</option>`;
      })
      .join('');

    if (selectedStageId && stageIds.includes(selectedStageId)) {
      stageSel.value = selectedStageId;
    } else {
      selectedStageId = stageIds[0];
      stageSel.value = selectedStageId;
    }
  }

  function populateGameSelect() {
    const sel = document.getElementById('winnerGameSelect');
    const catMap = new Map(stateData.categories.map((c) => [c.id, c]));
    sel.innerHTML = stateData.games
      .map((g) => {
        const genderLabel = g.gender === 'female' ? 'பெண்கள்' : (g.gender === 'male' ? 'ஆண்கள்' : '');
        const stageNames = getGameCategoryIds(g)
          .map((cid) => catMap.get(cid))
          .filter(Boolean)
          .map((c) => pickBi(c.name))
          .join(', ');
        const typeStr = g.gameType === 'team' ? t('type_team') : t('type_individual');
        const gTa = g.name?.ta || '';
        const gEn = g.name?.en || '';
        const gLabel = gTa && gEn && gTa !== gEn ? `${gTa} (${gEn})` : (gTa || gEn);
        return `<option value="${escapeHtml(g.id)}">${escapeHtml(gLabel)} — ${escapeHtml(genderLabel)}${stageNames ? ': ' + escapeHtml(stageNames) : ''} [${escapeHtml(typeStr)}]</option>`;
      })
      .join('');

    if (selectedGameId && stateData.games.some((g) => g.id === selectedGameId)) {
      sel.value = selectedGameId;
    } else if (stateData.games.length) {
      selectedGameId = stateData.games[0].id;
      sel.value = selectedGameId;
    }
    populateStageSelect();
  }

  function renderSelectedBanner() {
    const banner = document.getElementById('selectedGameBanner');
    const game = stateData.games.find((g) => g.id === selectedGameId);
    if (!game || !workingResult) {
      banner.innerHTML = `<span class="text-muted">No games available. Create a game first.</span>`;
      document.getElementById('unpublishBtn').style.display = 'none';
      return;
    }
    const stageCat = stateData.categories.find((c) => c.id === selectedStageId) || stateData.categories.find((c) => c.id === game.categoryId);
    const genderBadge = game.gender === 'female' ? 'பெண்கள் (Female)' : (game.gender === 'male' ? 'ஆண்கள் (Male)' : '');
    const effStatus = computeEffectiveGameStatus(game, workingResult);

    banner.innerHTML = `
      <div class="d-flex flex-wrap align-items-center gap-2">
        <span class="fw-bold">${escapeHtml(pickBi(game.name))}</span>
        ${genderBadge ? `<span class="badge text-bg-warning text-dark">${escapeHtml(genderBadge)}</span>` : ''}
        ${stageCat ? `<span class="badge text-bg-light border">${escapeHtml(pickBi(stageCat.name))}</span>` : ''}
        <span class="type-badge">${escapeHtml(game.gameType === 'team' ? t('type_team') : t('type_individual'))}</span>
      </div>
      <div class="d-flex align-items-center gap-2">
        ${workingResult.published
          ? `<span class="badge text-bg-success"><i class="bi bi-broadcast me-1"></i>Published Publicly</span>`
          : `<span class="badge text-bg-secondary"><i class="bi bi-pencil-square me-1"></i>Unpublished / Draft</span>`}
        ${renderStatusBadge(effStatus)}
      </div>
    `;

    document.getElementById('unpublishBtn').style.display = workingResult.published ? 'inline-block' : 'none';
  }

  function renderWinnerRow(game, prizeIdx, winnerIdx, winner) {
    if (game.gameType === 'team') {
      const teamsOptions = stateData.teams
        .map((tm) => {
          const count = (tm.members || []).length;
          const tTa = tm.name?.ta || '';
          const tEn = tm.name?.en || '';
          const tLabel = tTa && tEn && tTa !== tEn ? `${tTa} (${tEn})` : (tTa || tEn);
          return `<option value="${escapeHtml(tm.id)}" ${winner.teamId === tm.id ? 'selected' : ''}>${escapeHtml(tLabel)} — ${count} ${escapeHtml(t('members_count'))}</option>`;
        })
        .join('');
      const chosenTeam = stateData.teams.find((tm) => tm.id === winner.teamId);
      const membersPreview = chosenTeam
        ? (chosenTeam.members || []).map((m) => `<span class="member-pill">${escapeHtml(pickBi(m.name))}</span>`).join(' ')
        : '';

      return `
        <div class="member-row-card mb-2">
          <div class="row g-2 align-items-center">
            <div class="col-md-5">
              <select class="form-select form-select-sm" data-w-team="${prizeIdx}:${winnerIdx}">
                <option value="">-- Select Winning Team --</option>
                ${teamsOptions}
              </select>
            </div>
            <div class="col-md-3">
              <input type="text" class="form-control form-control-sm" data-w-det-en="${prizeIdx}:${winnerIdx}" value="${escapeHtml(winner.details?.en || '')}" placeholder="Score / Note (EN)">
            </div>
            <div class="col-md-3">
              <input type="text" class="form-control form-control-sm" data-w-det-ta="${prizeIdx}:${winnerIdx}" value="${escapeHtml(winner.details?.ta || '')}" placeholder="குறிப்பு (TA)">
            </div>
            <div class="col-md-1 text-end">
              <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-w-del="${prizeIdx}:${winnerIdx}" title="Remove Winner"><i class="bi bi-trash"></i></button>
            </div>
          </div>
          ${membersPreview ? `<div class="mt-2 d-flex flex-wrap gap-1">${membersPreview}</div>` : ''}
        </div>
      `;
    }

    const partOptions = stateData.participants
      .map((p) => {
        const pTa = p.name?.ta || '';
        const pEn = p.name?.en || '';
        const pLabel = pTa && pEn && pTa !== pEn ? `${pTa} (${pEn})` : (pTa || pEn);
        return `<option value="${escapeHtml(p.id)}" ${winner.participantId === p.id ? 'selected' : ''}>${escapeHtml(pLabel)}</option>`;
      })
      .join('');

    return `
      <div class="member-row-card mb-2">
        <div class="row g-2 align-items-center">
          <div class="col-md-5">
            <select class="form-select form-select-sm" data-w-part="${prizeIdx}:${winnerIdx}">
              <option value="">-- பங்கேற்பாளரைத் தேர்ந்தெடு --</option>
              ${partOptions}
            </select>
          </div>
          <div class="col-md-3">
            <input type="text" class="form-control form-control-sm" data-w-det-ta="${prizeIdx}:${winnerIdx}" value="${escapeHtml(winner.details?.ta || '')}" placeholder="குறிப்பு (தமிழ்)">
          </div>
          <div class="col-md-3">
            <input type="text" class="form-control form-control-sm" data-w-det-en="${prizeIdx}:${winnerIdx}" value="${escapeHtml(winner.details?.en || '')}" placeholder="Timing / Note (EN)">
          </div>
          <div class="col-md-1 text-end">
            <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-w-del="${prizeIdx}:${winnerIdx}" title="Remove Winner"><i class="bi bi-trash"></i></button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPrizesBuilder() {
    renderSelectedBanner();
    const mount = document.getElementById('prizesBuilderMount');
    const game = stateData.games.find((g) => g.id === selectedGameId);
    if (!game || !workingResult) {
      mount.innerHTML = '';
      return;
    }

    if (!workingResult.prizes || workingResult.prizes.length === 0) {
      mount.innerHTML = `<div class="alert alert-light border">No prize positions configured. Click "Add Custom Prize" above.</div>`;
      return;
    }

    mount.innerHTML = workingResult.prizes
      .map((prize, pIdx) => {
        const winnersHtml = (prize.winners || []).length
          ? prize.winners.map((w, wIdx) => renderWinnerRow(game, pIdx, wIdx, w)).join('')
          : `<div class="small text-muted fst-italic">No winners assigned to this prize position yet.</div>`;

        return `
          <div class="prize-editor-card">
            <div class="row g-2 align-items-center mb-3">
              <div class="col-auto">
                <span class="badge text-bg-warning text-dark">#${pIdx + 1}</span>
              </div>
              <div class="col-sm">
                <input type="text" class="form-control form-control-sm fw-bold" data-p-ta="${pIdx}" value="${escapeHtml(prize.position?.ta || '')}" placeholder="பரிசு (தமிழ் / முதல் பரிசு)">
              </div>
              <div class="col-sm">
                <input type="text" class="form-control form-control-sm" data-p-en="${pIdx}" value="${escapeHtml(prize.position?.en || '')}" placeholder="Prize Label (EN, e.g. 1st Prize)">
              </div>
              <div class="col-auto">
                <div class="form-check form-switch mb-0" title="Enable/Disable Prize">
                  <input class="form-check-input" type="checkbox" data-p-enbl="${pIdx}" ${prize.enabled !== false ? 'checked' : ''}>
                  <label class="form-check-label small">Enabled</label>
                </div>
              </div>
              <div class="col-auto d-flex gap-1">
                <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-p-tr="${pIdx}" title="Translate EN ⇄ தமிழ்"><i class="bi bi-translate"></i></button>
                <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-p-up="${pIdx}" title="Move Up"><i class="bi bi-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-p-down="${pIdx}" title="Move Down"><i class="bi bi-arrow-down"></i></button>
                <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-p-del="${pIdx}" title="Delete Prize"><i class="bi bi-trash"></i></button>
              </div>
            </div>

            <div class="ps-2 border-start border-2 border-warning-subtle">
              ${winnersHtml}
              <div class="d-flex flex-wrap gap-2 mt-2">
                <button type="button" class="btn btn-sm btn-outline-primary" data-add-winner="${pIdx}">
                  <i class="bi bi-plus-lg me-1"></i>Add ${game.gameType === 'team' ? 'Winning Team' : 'Individual Winner'}
                </button>
                ${game.gameType === 'individual' ? `
                  <button type="button" class="btn btn-sm btn-outline-success" data-quick-part="${pIdx}">
                    <i class="bi bi-person-plus me-1"></i>Quick Register New Participant
                  </button>` : ''}
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    // Wire prize field events
    mount.querySelectorAll('[data-p-en]').forEach((inp) => {
      inp.addEventListener('input', () => {
        workingResult.prizes[Number(inp.getAttribute('data-p-en'))].position.en = inp.value;
      });
    });
    mount.querySelectorAll('[data-p-ta]').forEach((inp) => {
      inp.addEventListener('input', () => {
        workingResult.prizes[Number(inp.getAttribute('data-p-ta'))].position.ta = inp.value;
      });
    });
    mount.querySelectorAll('[data-p-enbl]').forEach((chk) => {
      chk.addEventListener('change', () => {
        workingResult.prizes[Number(chk.getAttribute('data-p-enbl'))].enabled = chk.checked;
      });
    });
    mount.querySelectorAll('[data-p-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-p-up'));
        if (i <= 0) return;
        [workingResult.prizes[i - 1], workingResult.prizes[i]] = [workingResult.prizes[i], workingResult.prizes[i - 1]];
        renderPrizesBuilder();
      });
    });
    mount.querySelectorAll('[data-p-down]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-p-down'));
        if (i >= workingResult.prizes.length - 1) return;
        [workingResult.prizes[i + 1], workingResult.prizes[i]] = [workingResult.prizes[i], workingResult.prizes[i + 1]];
        renderPrizesBuilder();
      });
    });
    mount.querySelectorAll('[data-p-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const i = Number(btn.getAttribute('data-p-del'));
        const ok = await confirmDialog({
          title: 'Remove Prize Position',
          message: `Remove "${workingResult.prizes[i].position?.en || 'this prize'}" and its assigned winners?`,
          confirmLabel: 'Remove'
        });
        if (!ok) return;
        workingResult.prizes.splice(i, 1);
        renderPrizesBuilder();
      });
    });
    mount.querySelectorAll('[data-p-tr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = btn.getAttribute('data-p-tr');
        translateFieldPair(
          mount.querySelector(`[data-p-en="${i}"]`),
          mount.querySelector(`[data-p-ta="${i}"]`),
          btn
        );
      });
    });

    // Wire winner actions
    mount.querySelectorAll('[data-add-winner]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pIdx = Number(btn.getAttribute('data-add-winner'));
        workingResult.prizes[pIdx].winners = workingResult.prizes[pIdx].winners || [];
        workingResult.prizes[pIdx].winners.push(
          game.gameType === 'team'
            ? { id: generateId('winner'), type: 'team', teamId: '', details: { en: '', ta: '' } }
            : { id: generateId('winner'), type: 'individual', participantId: '', details: { en: '', ta: '' } }
        );
        renderPrizesBuilder();
      });
    });

    mount.querySelectorAll('[data-quick-part]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('qpPrizeIdx').value = btn.getAttribute('data-quick-part');
        document.getElementById('qpNameEn').value = '';
        document.getElementById('qpNameTa').value = '';
        document.getElementById('qpWardEn').value = '';
        qpModal.show();
      });
    });

    mount.querySelectorAll('[data-w-part]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const [pIdx, wIdx] = sel.getAttribute('data-w-part').split(':').map(Number);
        workingResult.prizes[pIdx].winners[wIdx].participantId = sel.value;
      });
    });
    mount.querySelectorAll('[data-w-team]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const [pIdx, wIdx] = sel.getAttribute('data-w-team').split(':').map(Number);
        workingResult.prizes[pIdx].winners[wIdx].teamId = sel.value;
        renderPrizesBuilder();
      });
    });
    mount.querySelectorAll('[data-w-det-en]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const [pIdx, wIdx] = inp.getAttribute('data-w-det-en').split(':').map(Number);
        const w = workingResult.prizes[pIdx].winners[wIdx];
        w.details = w.details || { en: '', ta: '' };
        w.details.en = inp.value;
      });
    });
    mount.querySelectorAll('[data-w-det-ta]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const [pIdx, wIdx] = inp.getAttribute('data-w-det-ta').split(':').map(Number);
        const w = workingResult.prizes[pIdx].winners[wIdx];
        w.details = w.details || { en: '', ta: '' };
        w.details.ta = inp.value;
      });
    });
    mount.querySelectorAll('[data-w-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [pIdx, wIdx] = btn.getAttribute('data-w-del').split(':').map(Number);
        workingResult.prizes[pIdx].winners.splice(wIdx, 1);
        renderPrizesBuilder();
      });
    });
  }

  async function saveWinners(publishFlag, buttonEl) {
    if (!workingResult) return;
    const game = stateData.games.find((g) => g.id === selectedGameId);
    if (!game) return;

    // Validate winners have selected participant/team
    const cleanedPrizes = (workingResult.prizes || [])
      .filter((p) => (p.position?.en || '').trim() || (p.position?.ta || '').trim())
      .map((p, idx) => ({
        id: p.id || generateId('prize'),
        position: { en: (p.position?.en || '').trim(), ta: (p.position?.ta || '').trim() },
        displayOrder: idx + 1,
        enabled: p.enabled !== false,
        winners: (p.winners || []).filter((w) => (w.type === 'team' ? Boolean(w.teamId) : Boolean(w.participantId)))
      }));

    if (publishFlag) {
      const totalAssigned = cleanedPrizes
        .filter((p) => p.enabled)
        .reduce((acc, p) => acc + p.winners.length, 0);
      if (totalAssigned === 0) {
        showToast('Assign at least one winner to an enabled prize before publishing.', 'warning');
        return;
      }
    }

    const updatedRecord = {
      id: workingResult.id || generateId('result'),
      gameId: game.id,
      categoryId: selectedStageId || game.categoryId || '',
      prizes: cleanedPrizes,
      published: Boolean(publishFlag),
      updatedAt: new Date().toISOString()
    };

    try {
      const res = await saveWithFeedback(
        'winners',
        (latest) => {
          const list = latest.results || [];
          const idx = list.findIndex((r) => r.gameId === game.id && (!selectedStageId || r.categoryId === selectedStageId));
          if (idx !== -1) list[idx] = updatedRecord;
          else list.push(updatedRecord);
          return { results: list };
        },
        {
          buttonEl,
          commitMessage: `${publishFlag ? 'Publish' : 'Save draft'} winners for ${game.name?.en || game.id}`
        }
      );

      stateData.results = res.data.results || [];
      workingResult = deepClone(updatedRecord);
      renderPrizesBuilder();
    } catch (_) {
      // Error toast already displayed by saveWithFeedback
    }
  }

  async function handleQuickParticipantSave(e) {
    e.preventDefault();
    const enEl = document.getElementById('qpNameEn');
    const taEl = document.getElementById('qpNameTa');
    if (!requireEitherLanguage(enEl, taEl, 'Participant Name')) return;
    await autoFillMissingPair(enEl, taEl);

    const pIdx = Number(document.getElementById('qpPrizeIdx').value);
    const game = stateData.games.find((g) => g.id === selectedGameId);
    const newPart = {
      id: generateId('part'),
      name: {
        en: document.getElementById('qpNameEn').value.trim(),
        ta: document.getElementById('qpNameTa').value.trim()
      },
      categoryId: selectedStageId || (game ? game.categoryId : ''),
      villageOrWard: { en: document.getElementById('qpWardEn').value.trim(), ta: '' },
      notes: { en: '', ta: '' },
      enabled: true
    };

    try {
      const res = await saveWithFeedback(
        'participants',
        (latest) => {
          const list = latest.participants || [];
          list.push(newPart);
          return { participants: list };
        },
        { buttonEl: document.getElementById('saveQuickPartBtn'), commitMessage: `Quick add participant ${newPart.name.en}` }
      );

      stateData.participants = res.data.participants || [];
      workingResult.prizes[pIdx].winners.push({
        id: generateId('winner'),
        type: 'individual',
        participantId: newPart.id,
        details: { en: '', ta: '' }
      });
      qpModal.hide();
      renderPrizesBuilder();
    } catch (_) {
      // Error toast already displayed by saveWithFeedback
    }
  }

  async function loadData() {
    try {
      stateData = await loadAllAdminData();
      populateGameSelect();
      loadWorkingResultForSelectedGame();
      renderPrizesBuilder();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!renderAdminShell('winners', t('admin_nav_winners'))) return;
    qpModal = new global.bootstrap.Modal(document.getElementById('quickParticipantModal'));
    wireTranslateButtons();

    const params = new URLSearchParams(window.location.search);
    if (params.get('game')) selectedGameId = params.get('game');
    if (params.get('stage')) selectedStageId = params.get('stage');

    loadData();

    document.getElementById('winnerGameSelect').addEventListener('change', (e) => {
      selectedGameId = e.target.value;
      selectedStageId = '';
      populateStageSelect();
      loadWorkingResultForSelectedGame();
      renderPrizesBuilder();
    });
    document.getElementById('winnerStageSelect')?.addEventListener('change', (e) => {
      selectedStageId = e.target.value;
      loadWorkingResultForSelectedGame();
      renderPrizesBuilder();
    });
    document.getElementById('refreshWinnersBtn').addEventListener('click', loadData);
    document.getElementById('addPrizePositionBtn').addEventListener('click', () => {
      if (!workingResult) return;
      workingResult.prizes.push({
        id: generateId('prize'),
        position: { en: 'Special Prize', ta: 'சிறப்புப் பரிசு' },
        displayOrder: workingResult.prizes.length + 1,
        enabled: true,
        winners: []
      });
      renderPrizesBuilder();
    });

    document.getElementById('saveDraftBtn').addEventListener('click', (e) => saveWinners(false, e.currentTarget));
    document.getElementById('publishResultsBtn').addEventListener('click', (e) => saveWinners(true, e.currentTarget));
    document.getElementById('unpublishBtn').addEventListener('click', (e) => saveWinners(false, e.currentTarget));
    document.getElementById('quickPartForm').addEventListener('submit', handleQuickParticipantSave);

    window.addEventListener('pongal:langchange', () => {
      renderAdminShell('winners', t('admin_nav_winners'));
      populateGameSelect();
      renderPrizesBuilder();
    });
  });
})(window);
