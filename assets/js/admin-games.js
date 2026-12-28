/**
 * Admin Dynamic Games Management Controller (Male 6 Stages / Female 5 Stages)
 */
(function (global) {
  'use strict';

  const { escapeHtml, generateId, deepClone } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { getGameCategoryIds, computeEffectiveGameStatus } = global.PongalPortal.store;
  const { confirmDialog, renderStatusBadge, showToast } = global.PongalPortal.ui;
  const { renderAdminShell, saveWithFeedback, loadAllAdminData, translateFieldPair, autoFillMissingPair, wireTranslateButtons, requireEitherLanguage } = global.PongalPortal.admin;

  let stateData = { categories: [], games: [], results: [] };
  let modal = null;
  let draftPrizes = [];
  let selectedStageIds = new Set();

  function defaultPrizeTemplate() {
    return [
      { id: generateId('dp'), position: { en: '1st Prize', ta: 'முதல் பரிசு' }, enabled: true, displayOrder: 1 },
      { id: generateId('dp'), position: { en: '2nd Prize', ta: 'இரண்டாம் பரிசு' }, enabled: true, displayOrder: 2 }
    ];
  }

  function populateCategoryDropdowns() {
    const genderFilter = document.getElementById('gameGenderFilter').value;
    const filterSel = document.getElementById('gameCatFilter');
    const prevFilter = filterSel.value;
    const visibleCats = stateData.categories.filter((c) => !genderFilter || (c.group || 'male') === genderFilter);
    filterSel.innerHTML = `<option value="">All Sub-Categories</option>` +
      visibleCats
        .map((c) => {
          const prefix = c.groupName ? `${pickBi(c.groupName)} - ` : '';
          return `<option value="${escapeHtml(c.id)}">${escapeHtml(prefix + pickBi(c.name))}</option>`;
        })
        .join('');
    filterSel.value = visibleCats.some((c) => c.id === prevFilter) ? prevFilter : '';
  }

  function renderStageCheckboxes() {
    const gender = document.getElementById('gameGender').value || 'male';
    const stages = stateData.categories.filter((c) => (c.group || 'male') === gender);
    const mount = document.getElementById('gameStagesCheckboxes');
    if (stages.length === 0) {
      mount.innerHTML = `<span class="small text-muted">No sub-categories found for ${escapeHtml(gender)}.</span>`;
      return;
    }
    mount.innerHTML = stages
      .map(
        (st) => `
        <label class="btn btn-sm ${selectedStageIds.has(st.id) ? 'btn-pongal' : 'btn-pongal-outline'}">
          <input type="checkbox" class="d-none" data-stage-chk="${escapeHtml(st.id)}" ${selectedStageIds.has(st.id) ? 'checked' : ''}>
          ${escapeHtml(pickBi(st.name))}
        </label>`
      )
      .join('');

    mount.querySelectorAll('[data-stage-chk]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const id = chk.getAttribute('data-stage-chk');
        if (chk.checked) selectedStageIds.add(id);
        else selectedStageIds.delete(id);
        renderStageCheckboxes();
      });
    });
  }

  function renderPrizesEditor() {
    const mount = document.getElementById('gamePrizesEditor');
    if (draftPrizes.length === 0) {
      mount.innerHTML = `<div class="text-muted small">No prize positions added yet.</div>`;
      return;
    }

    mount.innerHTML = draftPrizes
      .map(
        (p, idx) => `
      <div class="member-row-card d-flex flex-wrap align-items-center gap-2">
        <span class="badge text-bg-light border">#${idx + 1}</span>
        <input type="text" class="form-control form-control-sm flex-grow-1" style="min-width:140px;" data-prize-ta="${idx}" value="${escapeHtml(p.position?.ta || '')}" placeholder="பரிசு (தமிழ் எ.கா. முதல் பரிசு)">
        <input type="text" class="form-control form-control-sm flex-grow-1" style="min-width:140px;" data-prize-en="${idx}" value="${escapeHtml(p.position?.en || '')}" placeholder="Prize EN (e.g. 1st Prize)">
        <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-prize-tr="${idx}" title="தமிழ் ⇄ EN"><i class="bi bi-translate"></i></button>
        <div class="form-check form-switch mb-0">
          <input class="form-check-input" type="checkbox" data-prize-enabled="${idx}" ${p.enabled !== false ? 'checked' : ''}>
        </div>
        <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-prize-up="${idx}" title="Move Up"><i class="bi bi-arrow-up"></i></button>
        <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-prize-down="${idx}" title="Move Down"><i class="bi bi-arrow-down"></i></button>
        <button type="button" class="btn btn-sm btn-outline-danger py-0 px-1" data-prize-del="${idx}" title="Delete"><i class="bi bi-trash"></i></button>
      </div>`
      )
      .join('');

    mount.querySelectorAll('[data-prize-en]').forEach((inp) => {
      inp.addEventListener('input', () => {
        draftPrizes[Number(inp.getAttribute('data-prize-en'))].position.en = inp.value;
      });
    });
    mount.querySelectorAll('[data-prize-ta]').forEach((inp) => {
      inp.addEventListener('input', () => {
        draftPrizes[Number(inp.getAttribute('data-prize-ta'))].position.ta = inp.value;
      });
    });
    mount.querySelectorAll('[data-prize-enabled]').forEach((chk) => {
      chk.addEventListener('change', () => {
        draftPrizes[Number(chk.getAttribute('data-prize-enabled'))].enabled = chk.checked;
      });
    });
    mount.querySelectorAll('[data-prize-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-prize-up'));
        if (i <= 0) return;
        [draftPrizes[i - 1], draftPrizes[i]] = [draftPrizes[i], draftPrizes[i - 1]];
        renderPrizesEditor();
      });
    });
    mount.querySelectorAll('[data-prize-down]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-prize-down'));
        if (i >= draftPrizes.length - 1) return;
        [draftPrizes[i + 1], draftPrizes[i]] = [draftPrizes[i], draftPrizes[i + 1]];
        renderPrizesEditor();
      });
    });
    mount.querySelectorAll('[data-prize-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftPrizes.splice(Number(btn.getAttribute('data-prize-del')), 1);
        renderPrizesEditor();
      });
    });
    mount.querySelectorAll('[data-prize-tr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = btn.getAttribute('data-prize-tr');
        translateFieldPair(
          mount.querySelector(`[data-prize-en="${i}"]`),
          mount.querySelector(`[data-prize-ta="${i}"]`),
          btn
        );
      });
    });
  }

  function renderTable() {
    const search = document.getElementById('gameSearchInput').value.trim().toLowerCase();
    const genderFilter = document.getElementById('gameGenderFilter').value;
    const catFilter = document.getElementById('gameCatFilter').value;
    const typeFilter = document.getElementById('gameTypeFilter').value;

    const catMap = new Map(stateData.categories.map((c) => [c.id, c]));
    const resMap = new Map();
    stateData.results.forEach((r) => {
      if (!resMap.has(r.gameId)) resMap.set(r.gameId, []);
      resMap.get(r.gameId).push(r);
    });

    const sorted = stateData.games.slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    const filtered = sorted.filter((g) => {
      const gender = g.gender || (catMap.get(g.categoryId)?.group || 'male');
      if (genderFilter && gender !== genderFilter) return false;
      const stageIds = getGameCategoryIds(g);
      if (catFilter && !stageIds.includes(catFilter)) return false;
      if (typeFilter && g.gameType !== typeFilter) return false;
      if (search) {
        const hay = `${g.name?.en || ''} ${g.name?.ta || ''} ${g.description?.en || ''} ${g.description?.ta || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('gamesTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No games found.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((g, idx) => {
        const gender = g.gender || (catMap.get(g.categoryId)?.group || 'male');
        const stages = getGameCategoryIds(g).map((id) => catMap.get(id)).filter(Boolean);
        const effStatus = computeEffectiveGameStatus(g, resMap.get(g.id) || []);
        const prizeCount = (g.defaultPrizes || []).filter((p) => p.enabled !== false).length;
        return `
          <tr>
            <td>
              <div class="d-flex align-items-center gap-1">
                <span class="badge text-bg-light border">${g.displayOrder || idx + 1}</span>
                <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-move="up" data-id="${escapeHtml(g.id)}"><i class="bi bi-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-move="down" data-id="${escapeHtml(g.id)}"><i class="bi bi-arrow-down"></i></button>
              </div>
            </td>
            <td>
              <div class="fw-bold">${escapeHtml(g.name?.ta || g.name?.en || '')}</div>
              <div class="small text-muted">${escapeHtml(g.name?.en || '')}</div>
              ${g.enabled === false ? '<span class="badge text-bg-secondary">Hidden</span>' : ''}
            </td>
            <td>
              <span class="badge ${gender === 'female' ? 'text-bg-danger' : 'text-bg-primary'} mb-1">
                ${gender === 'female' ? 'பெண்கள் (Female)' : 'ஆண்கள் (Male)'}
              </span>
              <div class="d-flex flex-wrap gap-1">
                ${stages.map((st) => `<span class="badge text-bg-light text-dark border">${escapeHtml(pickBi(st.name))}</span>`).join('')}
              </div>
            </td>
            <td><span class="type-badge">${escapeHtml(g.gameType === 'team' ? t('type_team') : t('type_individual'))}</span></td>
            <td>${renderStatusBadge(effStatus)}</td>
            <td><span class="badge text-bg-light border">${prizeCount} ${escapeHtml(t('prizes_configured'))}</span></td>
            <td class="text-end text-nowrap">
              <a href="winners.html?game=${encodeURIComponent(g.id)}" class="btn btn-sm btn-outline-warning text-dark me-1" title="Manage Prizes & Winners">
                <i class="bi bi-trophy"></i>
              </a>
              <button type="button" class="btn btn-sm btn-outline-primary me-1" data-edit="${escapeHtml(g.id)}">
                <i class="bi bi-pencil"></i> Edit
              </button>
              <button type="button" class="btn btn-sm btn-outline-danger" data-delete="${escapeHtml(g.id)}">
                <i class="bi bi-trash"></i>
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openEditModal(b.getAttribute('data-edit'))));
    tbody.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => handleDelete(b.getAttribute('data-delete'))));
    tbody.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', () => handleMove(b.getAttribute('data-id'), b.getAttribute('data-move'))));
  }

  function openAddModal() {
    document.getElementById('gameModalTitle').textContent = 'Add Game';
    document.getElementById('gameEditId').value = '';
    document.getElementById('gameNameEn').value = '';
    document.getElementById('gameNameTa').value = '';
    document.getElementById('gameDescEn').value = '';
    document.getElementById('gameDescTa').value = '';
    document.getElementById('gameGender').value = 'male';
    selectedStageIds = new Set();
    renderStageCheckboxes();
    document.getElementById('gameType').value = 'individual';
    document.getElementById('gameStatus').value = 'upcoming';
    document.getElementById('gameOrder').value = stateData.games.length + 1;
    document.getElementById('gameEnabled').checked = true;
    draftPrizes = defaultPrizeTemplate();
    renderPrizesEditor();
    modal.show();
  }

  function openEditModal(id) {
    const game = stateData.games.find((g) => g.id === id);
    if (!game) return;
    document.getElementById('gameModalTitle').textContent = 'Edit Game';
    document.getElementById('gameEditId').value = game.id;
    document.getElementById('gameNameEn').value = game.name?.en || '';
    document.getElementById('gameNameTa').value = game.name?.ta || '';
    document.getElementById('gameDescEn').value = game.description?.en || '';
    document.getElementById('gameDescTa').value = game.description?.ta || '';
    document.getElementById('gameGender').value = game.gender === 'female' ? 'female' : 'male';
    selectedStageIds = new Set(getGameCategoryIds(game));
    renderStageCheckboxes();
    document.getElementById('gameType').value = game.gameType || 'individual';
    document.getElementById('gameStatus').value = game.status === 'in_progress' ? 'in_progress' : 'upcoming';
    document.getElementById('gameOrder').value = game.displayOrder || 1;
    document.getElementById('gameEnabled').checked = game.enabled !== false;
    draftPrizes = deepClone(game.defaultPrizes && game.defaultPrizes.length ? game.defaultPrizes : defaultPrizeTemplate());
    renderPrizesEditor();
    modal.show();
  }

  async function handleSave(e) {
    e.preventDefault();
    const enEl = document.getElementById('gameNameEn');
    const taEl = document.getElementById('gameNameTa');
    const descEnEl = document.getElementById('gameDescEn');
    const descTaEl = document.getElementById('gameDescTa');
    if (!requireEitherLanguage(enEl, taEl, 'Game Name')) return;

    const gender = document.getElementById('gameGender').value === 'female' ? 'female' : 'male';
    const validStageOrder = stateData.categories
      .filter((c) => (c.group || 'male') === gender && selectedStageIds.has(c.id))
      .map((c) => c.id);

    await Promise.all([
      autoFillMissingPair(enEl, taEl),
      autoFillMissingPair(descEnEl, descTaEl)
    ]);

    const editId = document.getElementById('gameEditId').value.trim();
    const normalizedPrizes = draftPrizes
      .filter((p) => (p.position?.en || '').trim() || (p.position?.ta || '').trim())
      .map((p, i) => ({
        id: p.id || generateId('dp'),
        position: { en: (p.position?.en || '').trim(), ta: (p.position?.ta || '').trim() },
        enabled: p.enabled !== false,
        displayOrder: i + 1
      }));

    const payload = {
      id: editId || generateId('game'),
      gender,
      name: {
        en: enEl.value.trim(),
        ta: taEl.value.trim()
      },
      description: {
        en: descEnEl.value.trim(),
        ta: descTaEl.value.trim()
      },
      categoryId: validStageOrder[0] || '',
      categoryIds: validStageOrder,
      gameType: document.getElementById('gameType').value,
      status: document.getElementById('gameStatus').value,
      displayOrder: Math.max(1, Number(document.getElementById('gameOrder').value) || 1),
      defaultPrizes: normalizedPrizes,
      enabled: document.getElementById('gameEnabled').checked
    };

    try {
      const res = await saveWithFeedback(
        'games',
        (latest) => {
          const list = latest.games || [];
          if (editId) {
            const idx = list.findIndex((g) => g.id === editId);
            if (idx === -1) throw new Error('Game not found in latest data.');
            list[idx] = { ...list[idx], ...payload };
          } else {
            list.push(payload);
          }
          return { games: list };
        },
        { buttonEl: document.getElementById('saveGameBtn'), commitMessage: `${editId ? 'Update' : 'Add'} game ${payload.name.en || payload.name.ta}` }
      );

      stateData.games = res.data.games || [];
      modal.hide();
      renderTable();
    } catch (_) {}
  }

  async function handleDelete(id) {
    const game = stateData.games.find((g) => g.id === id);
    const ok = await confirmDialog({
      title: t('confirm_delete_title'),
      message: `Delete game "${game?.name?.en || game?.name?.ta || id}"?`
    });
    if (!ok) return;

    try {
      const res = await saveWithFeedback(
        'games',
        (latest) => ({
          games: (latest.games || []).filter((g) => g.id !== id)
        }),
        { commitMessage: `Delete game ${game?.name?.en || id}` }
      );
      stateData.games = res.data.games || [];
      renderTable();
    } catch (_) {}
  }

  async function handleMove(id, dir) {
    const sorted = stateData.games.slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    const idx = sorted.findIndex((g) => g.id === id);
    if (idx === -1) return;
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
    const reordered = sorted.map((g, i) => ({ ...g, displayOrder: i + 1 }));

    try {
      const res = await saveWithFeedback('games', () => ({ games: reordered }), { commitMessage: 'Reorder games' });
      stateData.games = res.data.games || [];
      renderTable();
    } catch (_) {}
  }

  async function loadData() {
    try {
      stateData = await loadAllAdminData();
      populateCategoryDropdowns();
      renderTable();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!renderAdminShell('games', t('admin_nav_games'))) return;
    modal = new global.bootstrap.Modal(document.getElementById('gameModal'));
    wireTranslateButtons();
    loadData();

    document.getElementById('addGameBtn').addEventListener('click', openAddModal);
    document.getElementById('refreshGamesBtn').addEventListener('click', loadData);
    document.getElementById('gameForm').addEventListener('submit', handleSave);
    document.getElementById('gameGender').addEventListener('change', () => {
      selectedStageIds = new Set();
      renderStageCheckboxes();
    });
    document.getElementById('addDefaultPrizeBtn').addEventListener('click', () => {
      draftPrizes.push({ id: generateId('dp'), position: { en: '', ta: '' }, enabled: true, displayOrder: draftPrizes.length + 1 });
      renderPrizesEditor();
    });
    document.getElementById('gameSearchInput').addEventListener('input', renderTable);
    document.getElementById('gameGenderFilter').addEventListener('change', () => {
      populateCategoryDropdowns();
      renderTable();
    });
    document.getElementById('gameCatFilter').addEventListener('change', renderTable);
    document.getElementById('gameTypeFilter').addEventListener('change', renderTable);
    window.addEventListener('pongal:langchange', () => {
      renderAdminShell('games', t('admin_nav_games'));
      populateCategoryDropdowns();
      renderTable();
    });
  });
})(window);
