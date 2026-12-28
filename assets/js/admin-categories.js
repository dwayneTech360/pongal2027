/**
 * Admin Dynamic Age Categories Management Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, generateId } = global.PongalPortal.config;
  const { t } = global.PongalPortal.i18n;
  const { confirmDialog, showToast } = global.PongalPortal.ui;
  const { renderAdminShell, saveWithFeedback, loadAdminDataset, autoFillMissingPair, wireTranslateButtons, requireEitherLanguage } = global.PongalPortal.admin;

  let categories = [];
  let modal = null;

  function renderTable() {
    const search = document.getElementById('catSearchInput').value.trim().toLowerCase();
    const groupFilter = document.getElementById('catGroupFilter').value;
    const statusFilter = document.getElementById('catStatusFilter').value;

    const sorted = categories.slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    const filtered = sorted.filter((c) => {
      if (groupFilter && (c.group || 'male') !== groupFilter) return false;
      if (statusFilter === 'enabled' && c.enabled === false) return false;
      if (statusFilter === 'disabled' && c.enabled !== false) return false;
      if (search) {
        const hay = `${c.group || ''} ${c.groupName?.en || ''} ${c.groupName?.ta || ''} ${c.name?.en || ''} ${c.name?.ta || ''} ${c.description?.en || ''} ${c.description?.ta || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('categoriesTableBody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No age categories found.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (cat, idx) => `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-1">
            <span class="badge text-bg-light border">${cat.displayOrder || idx + 1}</span>
            <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-move="up" data-id="${escapeHtml(cat.id)}" title="Move Up"><i class="bi bi-arrow-up"></i></button>
            <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-1" data-move="down" data-id="${escapeHtml(cat.id)}" title="Move Down"><i class="bi bi-arrow-down"></i></button>
          </div>
        </td>
        <td>
          <span class="badge ${cat.group === 'female' ? 'text-bg-danger' : 'text-bg-primary'}">
            ${cat.group === 'female' ? 'பெண்கள் (Female)' : 'ஆண்கள் (Male)'}
          </span>
        </td>
        <td>
          <div class="fw-bold">${escapeHtml(cat.name?.ta || cat.name?.en || '')}</div>
          ${cat.description?.ta ? `<div class="small text-muted">${escapeHtml(cat.description.ta)}</div>` : ''}
        </td>
        <td>
          <div class="fw-semibold">${escapeHtml(cat.name?.en || '')}</div>
          ${cat.description?.en ? `<div class="small text-muted">${escapeHtml(cat.description.en)}</div>` : ''}
        </td>
        <td>
          <span class="badge ${cat.enabled !== false ? 'text-bg-success' : 'text-bg-secondary'}">
            ${cat.enabled !== false ? escapeHtml(t('enabled_label')) : escapeHtml(t('disabled_label'))}
          </span>
        </td>
        <td class="text-end text-nowrap">
          <button type="button" class="btn btn-sm btn-outline-primary me-1" data-edit="${escapeHtml(cat.id)}">
            <i class="bi bi-pencil"></i> ${escapeHtml(t('btn_edit'))}
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger" data-delete="${escapeHtml(cat.id)}">
            <i class="bi bi-trash"></i> ${escapeHtml(t('btn_delete'))}
          </button>
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => openEditModal(btn.getAttribute('data-edit')));
    });
    tbody.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', () => handleDelete(btn.getAttribute('data-delete')));
    });
    tbody.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', () => handleMove(btn.getAttribute('data-id'), btn.getAttribute('data-move')));
    });
  }

  function openAddModal() {
    document.getElementById('categoryModalTitle').textContent = 'உட்பிரிவு சேர் (Add Sub-Category)';
    document.getElementById('catEditId').value = '';
    document.getElementById('catGroup').value = 'male';
    document.getElementById('catNameEn').value = '';
    document.getElementById('catNameTa').value = '';
    document.getElementById('catDescEn').value = '';
    document.getElementById('catDescTa').value = '';
    document.getElementById('catOrder').value = categories.length + 1;
    document.getElementById('catEnabled').checked = true;
    modal.show();
  }

  function openEditModal(id) {
    const cat = categories.find((c) => c.id === id);
    if (!cat) return;
    document.getElementById('categoryModalTitle').textContent = 'உட்பிரிவைத் திருத்து (Edit Sub-Category)';
    document.getElementById('catEditId').value = cat.id;
    document.getElementById('catGroup').value = cat.group === 'female' ? 'female' : 'male';
    document.getElementById('catNameEn').value = cat.name?.en || '';
    document.getElementById('catNameTa').value = cat.name?.ta || '';
    document.getElementById('catDescEn').value = cat.description?.en || '';
    document.getElementById('catDescTa').value = cat.description?.ta || '';
    document.getElementById('catOrder').value = cat.displayOrder || 1;
    document.getElementById('catEnabled').checked = cat.enabled !== false;
    modal.show();
  }

  async function handleSave(e) {
    e.preventDefault();
    const enEl = document.getElementById('catNameEn');
    const taEl = document.getElementById('catNameTa');
    const descEnEl = document.getElementById('catDescEn');
    const descTaEl = document.getElementById('catDescTa');
    if (!requireEitherLanguage(enEl, taEl, 'Category Name')) return;

    await Promise.all([
      autoFillMissingPair(enEl, taEl),
      autoFillMissingPair(descEnEl, descTaEl)
    ]);

    const editId = document.getElementById('catEditId').value.trim();
    const grp = document.getElementById('catGroup').value === 'female' ? 'female' : 'male';
    const payload = {
      id: editId || generateId('cat'),
      group: grp,
      groupName: grp === 'female' ? { en: 'Female', ta: 'பெண்கள்' } : { en: 'Male', ta: 'ஆண்கள்' },
      name: {
        en: enEl.value.trim(),
        ta: taEl.value.trim()
      },
      description: {
        en: descEnEl.value.trim(),
        ta: descTaEl.value.trim()
      },
      displayOrder: Math.max(1, Number(document.getElementById('catOrder').value) || 1),
      enabled: document.getElementById('catEnabled').checked
    };

    try {
      const res = await saveWithFeedback(
        'categories',
        (latest) => {
          const list = latest.categories || [];
          if (editId) {
            const idx = list.findIndex((c) => c.id === editId);
            if (idx === -1) throw new Error('Category not found in latest data.');
            list[idx] = payload;
          } else {
            list.push(payload);
          }
          return { categories: list };
        },
        { buttonEl: document.getElementById('saveCatBtn'), commitMessage: `${editId ? 'Update' : 'Add'} category ${payload.name.en}` }
      );

      categories = res.data.categories || [];
      modal.hide();
      renderTable();
    } catch (_) {}
  }

  async function handleDelete(id) {
    const cat = categories.find((c) => c.id === id);
    const ok = await confirmDialog({
      title: t('confirm_delete_title'),
      message: `Delete category "${cat?.name?.en || id}"? Existing games using this ID should be reassigned.`
    });
    if (!ok) return;

    try {
      const res = await saveWithFeedback(
        'categories',
        (latest) => ({
          categories: (latest.categories || []).filter((c) => c.id !== id)
        }),
        { commitMessage: `Delete category ${cat?.name?.en || id}` }
      );
      categories = res.data.categories || [];
      renderTable();
    } catch (_) {}
  }

  async function handleMove(id, direction) {
    const sorted = categories.slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    const idx = sorted.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;

    const temp = sorted[idx];
    sorted[idx] = sorted[swapIdx];
    sorted[swapIdx] = temp;
    const reordered = sorted.map((c, i) => ({ ...c, displayOrder: i + 1 }));

    try {
      const res = await saveWithFeedback(
        'categories',
        () => ({ categories: reordered }),
        { commitMessage: 'Reorder age categories' }
      );
      categories = res.data.categories || [];
      renderTable();
    } catch (_) {}
  }

  async function loadData() {
    try {
      const data = await loadAdminDataset('categories');
      categories = data.categories || [];
      renderTable();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!renderAdminShell('categories', t('admin_nav_categories'))) return;
    modal = new global.bootstrap.Modal(document.getElementById('categoryModal'));
    wireTranslateButtons();
    loadData();

    document.getElementById('addCatBtn').addEventListener('click', openAddModal);
    document.getElementById('refreshCatsBtn').addEventListener('click', loadData);
    document.getElementById('categoryForm').addEventListener('submit', handleSave);
    document.getElementById('catSearchInput').addEventListener('input', renderTable);
    document.getElementById('catGroupFilter').addEventListener('change', renderTable);
    document.getElementById('catStatusFilter').addEventListener('change', renderTable);
    window.addEventListener('pongal:langchange', () => {
      renderAdminShell('categories', t('admin_nav_categories'));
      renderTable();
    });
  });
})(window);
