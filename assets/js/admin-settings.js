/**
 * Admin Website Settings, Language Settings, Backup/Restore & Account Management Controller
 */
(function (global) {
  'use strict';

  const { escapeHtml, formatDateTime } = global.PongalPortal.config;
  const { t, getLang } = global.PongalPortal.i18n;
  const { validateDataset } = global.PongalPortal.store;
  const { confirmDialog, showToast } = global.PongalPortal.ui;
  const { renderAdminShell, saveWithFeedback, loadAdminDataset, loadAllAdminData, autoFillMissingPair, wireTranslateButtons, requireEitherLanguage } = global.PongalPortal.admin;

  let settingsData = null;
  let backupsList = [];
  let selectedAppearance = {
    template: 'classic-pongal',
    theme: 'harvest-orange',
    fontFamily: 'modern-tamil',
    fontSize: 'medium'
  };

  function syncAppearancePreview() {
    document.querySelectorAll('#templatePickerGrid [data-tpl]').forEach((card) => {
      card.classList.toggle('active', card.getAttribute('data-tpl') === selectedAppearance.template);
    });
    document.querySelectorAll('#themePickerGrid [data-thm]').forEach((card) => {
      card.classList.toggle('active', card.getAttribute('data-thm') === selectedAppearance.theme);
    });
    document.getElementById('appFontFamily').value = selectedAppearance.fontFamily;
    document.getElementById('appFontSize').value = selectedAppearance.fontSize;
    if (global.PongalPortal.ui && global.PongalPortal.ui.applyAppearance) {
      global.PongalPortal.ui.applyAppearance({ appearance: selectedAppearance });
    }
  }

  function populateSettingsForm() {
    if (!settingsData) return;
    const f = settingsData.festival || {};
    const l = settingsData.language || {};
    const g = settingsData.github || {};
    const u = settingsData.ui || {};
    const a = settingsData.appearance || {};

    selectedAppearance = {
      template: a.template || 'classic-pongal',
      theme: a.theme || 'harvest-orange',
      fontFamily: a.fontFamily || 'modern-tamil',
      fontSize: a.fontSize || 'medium'
    };
    syncAppearancePreview();

    document.getElementById('setFestNameEn').value = f.name?.en || '';
    document.getElementById('setFestNameTa').value = f.name?.ta || '';
    document.getElementById('setSubEn').value = f.subtitle?.en || '';
    document.getElementById('setSubTa').value = f.subtitle?.ta || '';
    document.getElementById('setOrgTa').value = f.organizer?.ta || '';
    document.getElementById('setOrgEn').value = f.organizer?.en || '';
    document.getElementById('setVenueTa').value = f.venue?.ta || '';
    document.getElementById('setVenueEn').value = f.venue?.en || '';
    document.getElementById('setYear').value = f.year || '';
    document.getElementById('setInvTa').value = f.invitation?.ta || '';
    document.getElementById('setInvEn').value = f.invitation?.en || '';

    document.getElementById('setDefaultLang').value = l.defaultLanguage || 'ta';
    document.getElementById('setShowSecondaryTag').checked = l.showSecondaryLanguageTag !== false;
    document.getElementById('setMaxBackups').value = u.maxAutoBackups || 20;

    document.getElementById('setApiBaseUrl').value = g.apiBaseUrl || '';
    document.getElementById('setGhOwner').value = g.owner || '';
    document.getElementById('setGhRepo').value = g.repo || '';
    document.getElementById('setGhBranch').value = g.branch || 'main';
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    const festEn = document.getElementById('setFestNameEn');
    const festTa = document.getElementById('setFestNameTa');
    if (!requireEitherLanguage(festEn, festTa, 'Festival Name')) return;

    await Promise.all([
      autoFillMissingPair(festEn, festTa),
      autoFillMissingPair(document.getElementById('setSubEn'), document.getElementById('setSubTa')),
      autoFillMissingPair(document.getElementById('setInvEn'), document.getElementById('setInvTa'))
    ]);

    try {
      const res = await saveWithFeedback(
        'settings',
        (latest) => ({
          ...latest,
          festival: {
            ...(latest.festival || {}),
            name: {
              en: document.getElementById('setFestNameEn').value.trim(),
              ta: document.getElementById('setFestNameTa').value.trim()
            },
            subtitle: {
              en: document.getElementById('setSubEn').value.trim(),
              ta: document.getElementById('setSubTa').value.trim()
            },
            organizer: {
              ...(latest.festival?.organizer || {}),
              ta: document.getElementById('setOrgTa').value.trim(),
              en: document.getElementById('setOrgEn').value.trim()
            },
            venue: {
              ...(latest.festival?.venue || {}),
              ta: document.getElementById('setVenueTa').value.trim(),
              en: document.getElementById('setVenueEn').value.trim()
            },
            invitation: {
              ta: document.getElementById('setInvTa').value.trim(),
              en: document.getElementById('setInvEn').value.trim()
            },
            year: document.getElementById('setYear').value.trim()
          },
          language: {
            ...(latest.language || {}),
            defaultLanguage: document.getElementById('setDefaultLang').value,
            showSecondaryLanguageTag: document.getElementById('setShowSecondaryTag').checked
          },
          github: {
            ...(latest.github || {}),
            apiBaseUrl: document.getElementById('setApiBaseUrl').value.trim(),
            owner: document.getElementById('setGhOwner').value.trim(),
            repo: document.getElementById('setGhRepo').value.trim(),
            branch: document.getElementById('setGhBranch').value.trim() || 'main'
          },
          ui: {
            ...(latest.ui || {}),
            maxAutoBackups: Math.max(5, Math.min(50, Number(document.getElementById('setMaxBackups').value) || 20))
          }
        }),
        { buttonEl: document.getElementById('saveSettingsBtn'), commitMessage: 'Update festival website settings' }
      );
      settingsData = res.data;
      populateSettingsForm();
    } catch (_) {}
  }

  function renderBackupsTable() {
    const tbody = document.getElementById('backupsTableBody');
    if (backupsList.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-4">No automatic backups recorded yet. Backups are created automatically before updates.</td></tr>`;
      return;
    }

    tbody.innerHTML = backupsList
      .map(
        (b, idx) => `
      <tr>
        <td class="small">${escapeHtml(formatDateTime(b.timestamp, getLang()))}</td>
        <td><code>${escapeHtml(b.file || b.key || '-')}</code></td>
        <td class="small">${escapeHtml(b.actor || 'admin')}</td>
        <td class="text-end">
          <button type="button" class="btn btn-sm btn-outline-primary me-1" data-dl-bak="${idx}" title="Download JSON">
            <i class="bi bi-download"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger" data-restore-bak="${idx}">
            <i class="bi bi-arrow-counterclockwise me-1"></i>Restore
          </button>
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-dl-bak]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const b = backupsList[Number(btn.getAttribute('data-dl-bak'))];
        downloadJson(b.data, `${b.file || 'backup'}_${b.id}.json`);
      });
    });

    tbody.querySelectorAll('[data-restore-bak]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const b = backupsList[Number(btn.getAttribute('data-restore-bak'))];
        const key = b.key || (b.file || '').replace('.txt', '');
        const ok = await confirmDialog({
          title: 'Restore Backup Snapshot',
          message: `Restore ${b.file} to snapshot from ${formatDateTime(b.timestamp, getLang())}?`,
          confirmLabel: 'Restore Now'
        });
        if (!ok) return;

        try {
          await saveWithFeedback(key, () => b.data, {
            commitMessage: `Restore ${b.file} from backup ${b.id}`,
            reason: 'restore_backup'
          });
          await loadBackups();
        } catch (_) {}
      });
    });
  }

  function downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function exportFullBundle() {
    try {
      const all = await loadAllAdminData();
      const bundle = {
        exportedAt: new Date().toISOString(),
        version: 1,
        files: {
          categories: { categories: all.categories },
          games: { games: all.games },
          participants: { participants: all.participants },
          teams: { teams: all.teams },
          winners: { results: all.results },
          settings: all.settings
        }
      };
      downloadJson(bundle, `pongal-festival-backup-${new Date().toISOString().slice(0, 10)}.json`);
      showToast('Full festival backup exported!', 'success');
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  async function importBundle() {
    const fileInput = document.getElementById('importBackupFile');
    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      showToast('Select a backup .json or .txt file first.', 'warning');
      return;
    }

    let parsed;
    try {
      const text = await file.text();
      parsed = JSON.parse(text);
    } catch (err) {
      showToast(`Invalid JSON file: ${err.message}`, 'danger');
      return;
    }

    if (!parsed || !parsed.files || typeof parsed.files !== 'object') {
      showToast('Unsupported backup format. Expected a full festival bundle with "files".', 'danger');
      return;
    }

    const keys = ['categories', 'games', 'participants', 'teams', 'winners', 'settings'];
    for (const k of keys) {
      if (parsed.files[k]) {
        const val = validateDataset(k, parsed.files[k]);
        if (!val.valid) {
          showToast(`Validation failed for ${k}: ${val.errors.join(' ')}`, 'danger');
          return;
        }
      }
    }

    const ok = await confirmDialog({
      title: 'Confirm Full Import',
      message: 'This will validate and overwrite the selected festival data files (after saving automatic backups). Continue?',
      confirmLabel: 'Import & Save'
    });
    if (!ok) return;

    try {
      for (const k of keys) {
        if (parsed.files[k]) {
          await saveWithFeedback(k, () => parsed.files[k], {
            commitMessage: `Restore ${k}.txt from imported backup`,
            reason: 'import_bundle'
          });
        }
      }
      fileInput.value = '';
      await loadAll();
    } catch (_) {}
  }

  async function renderAccountsPanel() {
    const mount = document.getElementById('accountsPanelMount');
    const session = global.PongalPortal.auth.getSession();

    if (!session || session.mode !== 'serverless') {
      mount.innerHTML = `
        <h5 class="fw-bold mb-2"><i class="bi bi-shield-lock me-2 text-warning-emphasis"></i>Admin Account Management</h5>
        <div class="alert alert-info mb-3">
          <strong>Protected Credential Storage:</strong> Admin usernames, salted password hashes, and access tokens are never stored in public data files.
          Account creation and password rotation are managed through the <strong>Protected Serverless API</strong> (<code>serverless/cloudflare-worker.js</code>).
        </div>
        <p class="small text-muted mb-0">
          Currently signed in via <strong>${escapeHtml(session ? session.mode : 'unknown')}</strong> mode.
          To enable multi-admin account management from this screen, deploy the included Cloudflare Worker and sign in via <em>Organizer Login</em>.
        </p>
      `;
      return;
    }

    mount.innerHTML = `<div class="text-muted">Loading admin accounts from Protected Serverless API...</div>`;
    try {
      const res = await global.PongalPortal.githubApi.serverlessRequest(
        session.apiBaseUrl,
        '/api/auth/accounts',
        session.token,
        { method: 'GET' }
      );
      const accounts = res.accounts || [];

      mount.innerHTML = `
        <div class="row g-4">
          <div class="col-md-7">
            <h5 class="fw-bold mb-3">Registered Admin Accounts</h5>
            <div class="table-responsive">
              <table class="table table-hover align-middle">
                <thead>
                  <tr><th>Username</th><th>Role</th><th class="text-end">Action</th></tr>
                </thead>
                <tbody>
                  ${accounts
                    .map(
                      (a) => `
                    <tr>
                      <td class="fw-semibold">${escapeHtml(a.username)}</td>
                      <td><span class="badge text-bg-light border">${escapeHtml(a.role || 'admin')}</span></td>
                      <td class="text-end">
                        ${a.username !== session.username
                          ? `<button type="button" class="btn btn-sm btn-outline-danger" data-del-acct="${escapeHtml(a.username)}"><i class="bi bi-trash"></i></button>`
                          : `<span class="small text-muted">Current</span>`}
                      </td>
                    </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
          <div class="col-md-5">
            <h5 class="fw-bold mb-3">Add / Update Admin Account</h5>
            <form id="adminAccountForm">
              <div class="mb-2">
                <label class="form-label small fw-semibold">Username</label>
                <input type="text" class="form-control form-control-sm" id="acctUsername" required>
              </div>
              <div class="mb-2">
                <label class="form-label small fw-semibold">New Password (min 8 chars)</label>
                <input type="password" class="form-control form-control-sm" id="acctPassword" minlength="8" required>
              </div>
              <div class="mb-3">
                <label class="form-label small fw-semibold">Role</label>
                <select class="form-select form-select-sm" id="acctRole">
                  <option value="admin">Admin</option>
                  <option value="editor">Editor</option>
                </select>
              </div>
              <button type="submit" class="btn btn-sm btn-pongal w-100">Save Admin Account</button>
            </form>
          </div>
        </div>
      `;

      mount.querySelectorAll('[data-del-acct]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const uname = btn.getAttribute('data-del-acct');
          const ok = await confirmDialog({ title: 'Delete Admin Account', message: `Remove admin "${uname}"?` });
          if (!ok) return;
          try {
            await global.PongalPortal.githubApi.serverlessRequest(
              session.apiBaseUrl,
              `/api/auth/accounts?username=${encodeURIComponent(uname)}`,
              session.token,
              { method: 'DELETE' }
            );
            showToast(`Account "${uname}" removed.`, 'success');
            renderAccountsPanel();
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });

      document.getElementById('adminAccountForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
          await global.PongalPortal.githubApi.serverlessRequest(
            session.apiBaseUrl,
            '/api/auth/accounts',
            session.token,
            {
              method: 'POST',
              body: JSON.stringify({
                username: document.getElementById('acctUsername').value.trim(),
                password: document.getElementById('acctPassword').value,
                role: document.getElementById('acctRole').value
              })
            }
          );
          showToast('Admin account saved securely on server.', 'success');
          renderAccountsPanel();
        } catch (err) {
          showToast(err.message, 'danger');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    } catch (err) {
      mount.innerHTML = `<div class="alert alert-warning">${escapeHtml(err.message)}</div>`;
    }
  }

  async function loadBackups() {
    try {
      const bData = await loadAdminDataset('backups');
      backupsList = bData.backups || [];
      renderBackupsTable();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  async function handleSaveAppearance(e) {
    e.preventDefault();
    try {
      const res = await saveWithFeedback(
        'settings',
        (latest) => ({
          ...latest,
          appearance: { ...selectedAppearance }
        }),
        { buttonEl: document.getElementById('saveAppearanceBtn'), commitMessage: 'Update website template, theme, and typography' }
      );
      settingsData = res.data;
      populateSettingsForm();
    } catch (_) {}
  }

  async function loadAll() {
    const tasks = [
      (async () => {
        settingsData = await loadAdminDataset('settings');
        populateSettingsForm();
      })(),
      loadBackups(),
      renderAccountsPanel()
    ];
    const results = await Promise.allSettled(tasks);
    results.forEach((r) => {
      if (r.status === 'rejected' && r.reason) {
        showToast(r.reason.message || String(r.reason), 'danger');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!renderAdminShell('settings', t('admin_nav_settings'))) return;
    wireTranslateButtons();
    loadAll();

    document.getElementById('settingsForm').addEventListener('submit', handleSaveSettings);
    document.getElementById('appearanceForm').addEventListener('submit', handleSaveAppearance);
    document.querySelectorAll('#templatePickerGrid [data-tpl]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedAppearance.template = card.getAttribute('data-tpl');
        syncAppearancePreview();
      });
    });
    document.querySelectorAll('#themePickerGrid [data-thm]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedAppearance.theme = card.getAttribute('data-thm');
        syncAppearancePreview();
      });
    });
    document.getElementById('appFontFamily').addEventListener('change', (e) => {
      selectedAppearance.fontFamily = e.target.value;
      syncAppearancePreview();
    });
    document.getElementById('appFontSize').addEventListener('change', (e) => {
      selectedAppearance.fontSize = e.target.value;
      syncAppearancePreview();
    });
    document.getElementById('refreshBackupsBtn').addEventListener('click', loadBackups);
    document.getElementById('exportFullBackupBtn').addEventListener('click', exportFullBundle);
    document.getElementById('importBackupBtn').addEventListener('click', importBundle);
    window.addEventListener('pongal:langchange', () => {
      renderAdminShell('settings', t('admin_nav_settings'));
      renderBackupsTable();
    });
  });
})(window);
