/**
 * Admin Individual Participants CRUD Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, generateId } = global.PongalPortal.config;
  const { t, pickBi } = global.PongalPortal.i18n;
  const { confirmDialog, showToast } = global.PongalPortal.ui;
  const { renderAdminShell, saveWithFeedback, loadAllAdminData, autoFillMissingPair, wireTranslateButtons, requireEitherLanguage } = global.PongalPortal.admin;

  let stateData = { categories: [], participants: [] };
  let modal = null;

  function formatCatOption(c) {
    const grp = c.groupName ? `${pickBi(c.groupName)} - ` : '';
    const ta = c.name?.ta || '';
    const en = c.name?.en || '';
    if (ta && en && ta !== en) return `${grp}${ta} (${en})`;
    return `${grp}${ta || en}`;
  }

  function populateCategories() {
    const filterSel = document.getElementById('partCatFilter');
    const prev = filterSel.value;
    filterSel.innerHTML = `<option value="">All Categories</option>` +
      stateData.categories.map((c) => {
        const grp = c.groupName ? `${pickBi(c.groupName)} - ` : '';
        return `<option value="${escapeHtml(c.id)}">${escapeHtml(grp + pickBi(c.name))}</option>`;
      }).join('');
    filterSel.value = prev;

    const modalSel = document.getElementById('partCategoryId');
    modalSel.innerHTML = `<option value="">-- Unassigned --</option>` +
      stateData.categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(formatCatOption(c))}</option>`).join('');
  }

  function renderTable() {
    const search = document.getElementById('partSearchInput').value.trim().toLowerCase();
    const catFilter = document.getElementById('partCatFilter').value;
    const catMap = new Map(stateData.categories.map((c) => [c.id, c]));

    const filtered = stateData.participants.filter((p) => {
      if (catFilter && p.categoryId !== catFilter) return false;
      if (search) {
        const hay = `${p.name?.en || ''} ${p.name?.ta || ''} ${p.villageOrWard?.en || ''} ${p.villageOrWard?.ta || ''} ${p.notes?.en || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('participantsTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No participants found.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((p) => {
        const cat = catMap.get(p.categoryId);
        return `
          <tr>
            <td>
              <div class="fw-bold">${escapeHtml(p.name?.ta || p.name?.en || '')}</div>
              ${p.name?.en && p.name.en !== p.name?.ta ? `<div class="small text-muted">${escapeHtml(p.name.en)}</div>` : ''}
            </td>
            <td>${escapeHtml(cat ? ((cat.groupName ? pickBi(cat.groupName) + ' - ' : '') + pickBi(cat.name)) : '-')}</td>
            <td>${escapeHtml(pickBi(p.villageOrWard) || '-')}</td>
            <td class="small text-muted">${escapeHtml(pickBi(p.notes) || '-')}</td>
            <td>
              <span class="badge ${p.enabled !== false ? 'text-bg-success' : 'text-bg-secondary'}">
                ${p.enabled !== false ? 'Active' : 'Inactive'}
              </span>
            </td>
            <td class="text-end text-nowrap">
              <button type="button" class="btn btn-sm btn-outline-primary me-1" data-edit="${escapeHtml(p.id)}"><i class="bi bi-pencil"></i> Edit</button>
              <button type="button" class="btn btn-sm btn-outline-danger" data-delete="${escapeHtml(p.id)}"><i class="bi bi-trash"></i></button>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openEditModal(b.getAttribute('data-edit'))));
    tbody.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => handleDelete(b.getAttribute('data-delete'))));
  }

  function openAddModal() {
    document.getElementById('participantModalTitle').textContent = 'Add Participant';
    document.getElementById('partEditId').value = '';
    document.getElementById('partNameEn').value = '';
    document.getElementById('partNameTa').value = '';
    document.getElementById('partCategoryId').value = '';
    document.getElementById('partWardEn').value = '';
    document.getElementById('partWardTa').value = '';
    document.getElementById('partNotesEn').value = '';
    document.getElementById('partEnabled').checked = true;
    modal.show();
  }

  function openEditModal(id) {
    const p = stateData.participants.find((x) => x.id === id);
    if (!p) return;
    document.getElementById('participantModalTitle').textContent = 'Edit Participant';
    document.getElementById('partEditId').value = p.id;
    document.getElementById('partNameEn').value = p.name?.en || '';
    document.getElementById('partNameTa').value = p.name?.ta || '';
    document.getElementById('partCategoryId').value = p.categoryId || '';
    document.getElementById('partWardEn').value = p.villageOrWard?.en || '';
    document.getElementById('partWardTa').value = p.villageOrWard?.ta || '';
    document.getElementById('partNotesEn').value = p.notes?.en || '';
    document.getElementById('partEnabled').checked = p.enabled !== false;
    modal.show();
  }

  async function handleSave(e) {
    e.preventDefault();
    const enEl = document.getElementById('partNameEn');
    const taEl = document.getElementById('partNameTa');
    const wardEnEl = document.getElementById('partWardEn');
    const wardTaEl = document.getElementById('partWardTa');
    if (!requireEitherLanguage(enEl, taEl, 'Participant Name')) return;

    await Promise.all([
      autoFillMissingPair(enEl, taEl),
      autoFillMissingPair(wardEnEl, wardTaEl)
    ]);

    const editId = document.getElementById('partEditId').value.trim();
    const payload = {
      id: editId || generateId('part'),
      name: {
        en: document.getElementById('partNameEn').value.trim(),
        ta: document.getElementById('partNameTa').value.trim()
      },
      categoryId: document.getElementById('partCategoryId').value,
      villageOrWard: {
        en: document.getElementById('partWardEn').value.trim(),
        ta: document.getElementById('partWardTa').value.trim()
      },
      notes: {
        en: document.getElementById('partNotesEn').value.trim(),
        ta: ''
      },
      enabled: document.getElementById('partEnabled').checked
    };

    try {
      const res = await saveWithFeedback(
        'participants',
        (latest) => {
          const list = latest.participants || [];
          if (editId) {
            const idx = list.findIndex((p) => p.id === editId);
            if (idx === -1) throw new Error('Participant not found in latest data.');
            list[idx] = payload;
          } else {
            list.push(payload);
          }
          return { participants: list };
        },
        { buttonEl: document.getElementById('savePartBtn'), commitMessage: `${editId ? 'Update' : 'Add'} participant ${payload.name.en}` }
      );
      stateData.participants = res.data.participants || [];
      modal.hide();
      renderTable();
    } catch (_) {}
  }

  async function handleDelete(id) {
    const p = stateData.participants.find((x) => x.id === id);
    const ok = await confirmDialog({
      title: t('confirm_delete_title'),
      message: `Delete participant "${p?.name?.en || id}"?`
    });
    if (!ok) return;

    try {
      const res = await saveWithFeedback(
        'participants',
        (latest) => ({
          participants: (latest.participants || []).filter((x) => x.id !== id)
        }),
        { commitMessage: `Delete participant ${p?.name?.en || id}` }
      );
      stateData.participants = res.data.participants || [];
      renderTable();
    } catch (_) {}
  }

  async function loadData() {
    try {
      stateData = await loadAllAdminData();
      populateCategories();
      renderTable();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!renderAdminShell('participants', t('admin_nav_participants'))) return;
    modal = new global.bootstrap.Modal(document.getElementById('participantModal'));
    wireTranslateButtons();
    loadData();

    document.getElementById('addPartBtn').addEventListener('click', openAddModal);
    document.getElementById('refreshPartsBtn').addEventListener('click', loadData);
    document.getElementById('participantForm').addEventListener('submit', handleSave);
    document.getElementById('partSearchInput').addEventListener('input', renderTable);
    document.getElementById('partCatFilter').addEventListener('change', renderTable);
    window.addEventListener('pongal:langchange', () => {
      renderAdminShell('participants', t('admin_nav_participants'));
      populateCategories();
      renderTable();
    });
  });
})(window);
