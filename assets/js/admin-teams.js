/**
 * Admin Teams & Unlimited Team Members CRUD Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, generateId, deepClone } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { confirmDialog, showToast } = global.PongalPortal.ui;
  const { renderAdminShell, saveWithFeedback, loadAllAdminData, translateFieldPair, autoFillMissingPair, wireTranslateButtons, requireEitherLanguage } = global.PongalPortal.admin;

  let stateData = { categories: [], games: [], teams: [] };
  let modal = null;
  let draftMembers = [];

  function populateDropdowns() {
    const teamGames = stateData.games.filter((g) => g.gameType === 'team');
    const filterSel = document.getElementById('teamGameFilter');
    const prev = filterSel.value;
    filterSel.innerHTML = `<option value="">All Games</option>` +
      stateData.games.map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(pickBi(g.name))}</option>`).join('');
    filterSel.value = prev;

    const modalGameSel = document.getElementById('teamGameId');
    modalGameSel.innerHTML = `<option value="">-- Any Game --</option>` +
      (teamGames.length ? teamGames : stateData.games)
        .map((g) => {
          const gLabel = g.gender === 'female' ? ` [${t('gender_female')}]` : (g.gender === 'male' ? ` [${t('gender_male')}]` : '');
          return `<option value="${escapeHtml(g.id)}">${escapeHtml(pickBi(g.name) + gLabel)}</option>`;
        })
        .join('');

    const modalCatSel = document.getElementById('teamCategoryId');
    modalCatSel.innerHTML = `<option value="">-- Any Category --</option>` +
      stateData.categories.map((c) => {
        const grp = c.groupName ? `${pickBi(c.groupName)} - ` : '';
        return `<option value="${escapeHtml(c.id)}">${escapeHtml(grp + pickBi(c.name))}</option>`;
      }).join('');
  }

  function renderMembersEditor() {
    document.getElementById('memberCountBadge').textContent = draftMembers.length;
    const mount = document.getElementById('teamMembersEditor');
    if (draftMembers.length === 0) {
      mount.innerHTML = `<div class="text-muted small">No members added yet. Click "Add Member" to add players.</div>`;
      return;
    }

    mount.innerHTML = draftMembers
      .map(
        (m, idx) => `
      <div class="member-row-card">
        <div class="row g-2 align-items-center">
          <div class="col-auto"><span class="badge text-bg-light border">#${idx + 1}</span></div>
          <div class="col-sm">
            <input type="text" class="form-control form-control-sm" data-mem-ta="${idx}" value="${escapeHtml(m.name?.ta || '')}" placeholder="உறுப்பினர் பெயர் (தமிழ்)">
          </div>
          <div class="col-sm">
            <input type="text" class="form-control form-control-sm" data-mem-en="${idx}" value="${escapeHtml(m.name?.en || '')}" placeholder="Member Name (EN)">
          </div>
          <div class="col-auto">
            <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-mem-tr="${idx}" title="தமிழ் ⇄ EN">
              <i class="bi bi-translate"></i>
            </button>
          </div>
          <div class="col-sm-3">
            <input type="text" class="form-control form-control-sm" data-mem-role="${idx}" value="${escapeHtml(m.role?.en || '')}" placeholder="Role (optional)">
          </div>
          <div class="col-auto">
            <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-mem-del="${idx}" title="Remove Member">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
        </div>
      </div>`
      )
      .join('');

    mount.querySelectorAll('[data-mem-en]').forEach((inp) => {
      inp.addEventListener('input', () => {
        draftMembers[Number(inp.getAttribute('data-mem-en'))].name.en = inp.value;
      });
    });
    mount.querySelectorAll('[data-mem-ta]').forEach((inp) => {
      inp.addEventListener('input', () => {
        draftMembers[Number(inp.getAttribute('data-mem-ta'))].name.ta = inp.value;
      });
    });
    mount.querySelectorAll('[data-mem-role]').forEach((inp) => {
      inp.addEventListener('input', () => {
        draftMembers[Number(inp.getAttribute('data-mem-role'))].role.en = inp.value;
      });
    });
    mount.querySelectorAll('[data-mem-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftMembers.splice(Number(btn.getAttribute('data-mem-del')), 1);
        renderMembersEditor();
      });
    });
    mount.querySelectorAll('[data-mem-tr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = btn.getAttribute('data-mem-tr');
        translateFieldPair(
          mount.querySelector(`[data-mem-en="${i}"]`),
          mount.querySelector(`[data-mem-ta="${i}"]`),
          btn
        );
      });
    });
  }

  function renderTable() {
    const search = document.getElementById('teamSearchInput').value.trim().toLowerCase();
    const gameFilter = document.getElementById('teamGameFilter').value;
    const gameMap = new Map(stateData.games.map((g) => [g.id, g]));
    const catMap = new Map(stateData.categories.map((c) => [c.id, c]));

    const filtered = stateData.teams.filter((team) => {
      if (gameFilter && team.gameId !== gameFilter) return false;
      if (search) {
        const hay = [
          team.name?.en,
          team.name?.ta,
          team.captain?.en,
          ...(team.members || []).flatMap((m) => [m.name?.en, m.name?.ta])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('teamsTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-4">No teams found.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((team) => {
        const game = gameMap.get(team.gameId);
        const cat = catMap.get(team.categoryId);
        const membersHtml = (team.members || [])
          .map((m) => `<span class="member-pill">${escapeHtml(pickBi(m.name))}</span>`)
          .join(' ');
        return `
          <tr>
            <td>
              <div class="fw-bold">${escapeHtml(team.name?.ta || team.name?.en || '')}</div>
              ${team.name?.en && team.name.en !== team.name?.ta ? `<div class="small text-muted">${escapeHtml(team.name.en)}</div>` : ''}
            </td>
            <td>
              <div>${escapeHtml(game ? pickBi(game.name) : '-')}</div>
              <div class="small text-muted">${escapeHtml(cat ? ((cat.groupName ? pickBi(cat.groupName) + ' - ' : '') + pickBi(cat.name)) : '')}</div>
            </td>
            <td>
              <div class="small fw-semibold mb-1">${(team.members || []).length} members</div>
              <div class="d-flex flex-wrap gap-1">${membersHtml}</div>
            </td>
            <td>
              <span class="badge ${team.enabled !== false ? 'text-bg-success' : 'text-bg-secondary'}">
                ${team.enabled !== false ? 'Active' : 'Inactive'}
              </span>
            </td>
            <td class="text-end text-nowrap">
              <button type="button" class="btn btn-sm btn-outline-primary me-1" data-edit="${escapeHtml(team.id)}"><i class="bi bi-pencil"></i> Edit</button>
              <button type="button" class="btn btn-sm btn-outline-danger" data-delete="${escapeHtml(team.id)}"><i class="bi bi-trash"></i></button>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openEditModal(b.getAttribute('data-edit'))));
    tbody.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => handleDelete(b.getAttribute('data-delete'))));
  }

  function openAddModal() {
    document.getElementById('teamModalTitle').textContent = 'Add Team';
    document.getElementById('teamEditId').value = '';
    document.getElementById('teamNameEn').value = '';
    document.getElementById('teamNameTa').value = '';
    document.getElementById('teamGameId').value = '';
    document.getElementById('teamCategoryId').value = '';
    document.getElementById('teamCaptainEn').value = '';
    document.getElementById('teamEnabled').checked = true;
    draftMembers = [
      { id: generateId('mem'), name: { en: '', ta: '' }, role: { en: 'Captain', ta: 'தலைவர்' } },
      { id: generateId('mem'), name: { en: '', ta: '' }, role: { en: 'Member', ta: 'உறுப்பினர்' } }
    ];
    renderMembersEditor();
    modal.show();
  }

  function openEditModal(id) {
    const team = stateData.teams.find((x) => x.id === id);
    if (!team) return;
    document.getElementById('teamModalTitle').textContent = 'Edit Team';
    document.getElementById('teamEditId').value = team.id;
    document.getElementById('teamNameEn').value = team.name?.en || '';
    document.getElementById('teamNameTa').value = team.name?.ta || '';
    document.getElementById('teamGameId').value = team.gameId || '';
    document.getElementById('teamCategoryId').value = team.categoryId || '';
    document.getElementById('teamCaptainEn').value = team.captain?.en || '';
    document.getElementById('teamEnabled').checked = team.enabled !== false;
    draftMembers = deepClone(team.members || []).map((m) => ({
      id: m.id || generateId('mem'),
      name: { en: m.name?.en || '', ta: m.name?.ta || '' },
      role: { en: m.role?.en || '', ta: m.role?.ta || '' }
    }));
    renderMembersEditor();
    modal.show();
  }

  async function handleSave(e) {
    e.preventDefault();
    const enEl = document.getElementById('teamNameEn');
    const taEl = document.getElementById('teamNameTa');
    if (!requireEitherLanguage(enEl, taEl, 'Team Name')) return;

    await autoFillMissingPair(enEl, taEl);

    const editId = document.getElementById('teamEditId').value.trim();
    const cleanMembers = draftMembers
      .filter((m) => (m.name?.en || '').trim() || (m.name?.ta || '').trim())
      .map((m) => ({
        id: m.id || generateId('mem'),
        name: { en: (m.name?.en || '').trim(), ta: (m.name?.ta || '').trim() },
        role: { en: (m.role?.en || '').trim(), ta: (m.role?.ta || '').trim() }
      }));

    const payload = {
      id: editId || generateId('team'),
      name: {
        en: document.getElementById('teamNameEn').value.trim(),
        ta: document.getElementById('teamNameTa').value.trim()
      },
      gameId: document.getElementById('teamGameId').value,
      categoryId: document.getElementById('teamCategoryId').value,
      captain: {
        en: document.getElementById('teamCaptainEn').value.trim(),
        ta: ''
      },
      members: cleanMembers,
      enabled: document.getElementById('teamEnabled').checked
    };

    try {
      const res = await saveWithFeedback(
        'teams',
        (latest) => {
          const list = latest.teams || [];
          if (editId) {
            const idx = list.findIndex((x) => x.id === editId);
            if (idx === -1) throw new Error('Team not found in latest data.');
            list[idx] = payload;
          } else {
            list.push(payload);
          }
          return { teams: list };
        },
        { buttonEl: document.getElementById('saveTeamBtn'), commitMessage: `${editId ? 'Update' : 'Add'} team ${payload.name.en}` }
      );
      stateData.teams = res.data.teams || [];
      modal.hide();
      renderTable();
    } catch (_) {}
  }

  async function handleDelete(id) {
    const team = stateData.teams.find((x) => x.id === id);
    const ok = await confirmDialog({
      title: t('confirm_delete_title'),
      message: `Delete team "${team?.name?.en || id}" and all its members?`
    });
    if (!ok) return;

    try {
      const res = await saveWithFeedback(
        'teams',
        (latest) => ({
          teams: (latest.teams || []).filter((x) => x.id !== id)
        }),
        { commitMessage: `Delete team ${team?.name?.en || id}` }
      );
      stateData.teams = res.data.teams || [];
      renderTable();
    } catch (_) {}
  }

  async function loadData() {
    try {
      stateData = await loadAllAdminData();
      populateDropdowns();
      renderTable();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!renderAdminShell('teams', t('admin_nav_teams'))) return;
    modal = new global.bootstrap.Modal(document.getElementById('teamModal'));
    wireTranslateButtons();
    loadData();

    document.getElementById('addTeamBtn').addEventListener('click', openAddModal);
    document.getElementById('refreshTeamsBtn').addEventListener('click', loadData);
    document.getElementById('teamForm').addEventListener('submit', handleSave);
    document.getElementById('addMemberRowBtn').addEventListener('click', () => {
      draftMembers.push({ id: generateId('mem'), name: { en: '', ta: '' }, role: { en: 'Member', ta: 'உறுப்பினர்' } });
      renderMembersEditor();
    });
    document.getElementById('teamSearchInput').addEventListener('input', renderTable);
    document.getElementById('teamGameFilter').addEventListener('change', renderTable);
    window.addEventListener('pongal:langchange', () => {
      renderAdminShell('teams', t('admin_nav_teams'));
      populateDropdowns();
      renderTable();
    });
  });
})(window);
