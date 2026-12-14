/**
 * Protected GitHub Write & Read Client.
 * Supports:
 * 1. Serverless API (Cloudflare Worker) - Recommended; keeps PAT & password hashes off client.
 * 2. Direct GitHub REST API (Operator Session PAT in sessionStorage only) - Checks SHA + creates backups.
 * 3. Local Sandbox Mode (Explicit testing mode in browser localStorage; never claims GitHub save).
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});
  const { DATA_FILES } = PongalPortal.config;

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = (b64 || '').replace(/\s/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function getSession() {
    return PongalPortal.auth.getSession();
  }

  async function githubRequest(url, token, options = {}) {
    const resp = await fetch(url, {
      ...options,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.headers || {})
      }
    });

    if (resp.status === 403 || resp.status === 429) {
      const remaining = resp.headers.get('X-RateLimit-Remaining');
      const reset = resp.headers.get('X-RateLimit-Reset');
      if (remaining === '0' && reset) {
        const resetTime = new Date(Number(reset) * 1000).toLocaleTimeString();
        throw new Error(`GitHub API rate limit reached. Try again after ${resetTime}.`);
      }
    }

    const bodyText = await resp.text();
    let json = null;
    try {
      json = bodyText ? JSON.parse(bodyText) : null;
    } catch (_) {
      json = null;
    }

    if (!resp.ok) {
      if (resp.status === 409) {
        throw new Error('Conflict (409): File was updated elsewhere on GitHub. Please refresh and try again.');
      }
      if (resp.status === 401) {
        throw new Error('Unauthorized (401): Session or GitHub token expired/invalid. Please login again.');
      }
      const msg = (json && json.message) || `GitHub API error (HTTP ${resp.status})`;
      throw new Error(msg);
    }

    return json;
  }

  async function serverlessRequest(apiBaseUrl, path, sessionToken, options = {}) {
    const base = apiBaseUrl.replace(/\/+$/, '');
    const resp = await fetch(`${base}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
        ...(options.headers || {})
      }
    });

    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      if (resp.status === 401) {
        throw new Error('Admin session expired or invalid. Please log in again.');
      }
      if (resp.status === 409) {
        throw new Error(json.error || 'Concurrent modification detected (SHA mismatch). Refresh and try again.');
      }
      throw new Error(json.error || `Serverless API error (HTTP ${resp.status})`);
    }
    return json;
  }

  /**
   * Read the latest file + SHA directly from GitHub (or active mode) prior to modifying.
   */
  async function readLatest(key) {
    const filename = DATA_FILES[key];
    if (!filename) throw new Error(`Unknown file key: ${key}`);

    const session = getSession();
    if (!session) throw new Error('Not authenticated. Please log in.');

    if (session.mode === 'sandbox') {
      const data = await PongalPortal.store.fetchTxtFile(key, { forceFresh: true });
      return { data, sha: 'sandbox', mode: 'sandbox' };
    }

    if (session.mode === 'serverless') {
      const res = await serverlessRequest(
        session.apiBaseUrl,
        `/api/github/file?file=${encodeURIComponent(filename)}`,
        session.token,
        { method: 'GET' }
      );
      return { data: res.data, sha: res.sha, mode: 'serverless' };
    }

    if (session.mode === 'pat') {
      const dataDir = (session.dataDir || 'data').replace(/^\/+|\/+$/g, '');
      const url = `https://api.github.com/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/contents/${dataDir}/${filename}?ref=${encodeURIComponent(session.branch || 'main')}&t=${Date.now()}`;
      const res = await githubRequest(url, session.token, { method: 'GET' });
      const contentStr = base64ToUtf8(res.content);
      const parsed = JSON.parse(contentStr);
      return { data: parsed, sha: res.sha, mode: 'pat' };
    }

    throw new Error(`Unsupported auth mode: ${session.mode}`);
  }

  /**
   * Automatic backup helper for PAT & Sandbox modes (Serverless mode performs atomic backup on worker).
   */
  async function recordBackupEntry(key, previousData, previousSha, reason, session) {
    if (key === 'backups') return;
    const settings = await PongalPortal.store.fetchTxtFile('settings').catch(() => ({}));
    const maxBackups = (settings.ui && settings.ui.maxAutoBackups) || 20;

    const backupEntry = {
      id: PongalPortal.config.generateId('bak'),
      timestamp: new Date().toISOString(),
      file: DATA_FILES[key],
      key,
      reason: reason || 'auto_before_save',
      actor: session.username || 'admin',
      previousSha: previousSha || '',
      data: previousData
    };

    if (session.mode === 'sandbox') {
      let existing = PongalPortal.store.getSandboxFile('backups');
      if (!existing) {
        existing = await PongalPortal.store.fetchTxtFile('backups').catch(() => ({ backups: [] }));
      }
      const list = [backupEntry, ...(existing.backups || [])].slice(0, maxBackups);
      PongalPortal.store.setSandboxFile('backups', { backups: list });
      return;
    }

    if (session.mode === 'pat') {
      const dataDir = (session.dataDir || 'data').replace(/^\/+|\/+$/g, '');
      const bakUrl = `https://api.github.com/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/contents/${dataDir}/backups.txt`;
      let currentBackups = { backups: [] };
      let bakSha = undefined;
      try {
        const bakRes = await githubRequest(`${bakUrl}?ref=${encodeURIComponent(session.branch || 'main')}&t=${Date.now()}`, session.token);
        currentBackups = JSON.parse(base64ToUtf8(bakRes.content));
        bakSha = bakRes.sha;
      } catch (_) {
        currentBackups = { backups: [] };
      }
      const nextList = [backupEntry, ...(currentBackups.backups || [])].slice(0, maxBackups);
      const formatted = JSON.stringify({ backups: nextList }, null, 2) + '\n';
      await githubRequest(bakUrl, session.token, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `chore(backup): snapshot ${DATA_FILES[key]} before update`,
          content: utf8ToBase64(formatted),
          sha: bakSha,
          branch: session.branch || 'main'
        })
      });
    }
  }

  /**
   * Perform a safe read-modify-validate-backup-write cycle!
   * @param {string} key - Dataset key ('categories', 'games', 'participants', 'teams', 'winners', 'settings', 'backups')
   * @param {(latestData: object) => object} mutatorFn - Pure transform returning updated JSON object
   * @param {object} options - { commitMessage, reason, skipBackup }
   */
  async function updateFile(key, mutatorFn, options = {}) {
    const filename = DATA_FILES[key];
    if (!filename) throw new Error(`Unknown file key: ${key}`);

    const session = getSession();
    if (!session) throw new Error('Authentication required.');

    // 1. Read latest version + SHA from GitHub (or active mode)
    const latest = await readLatest(key);
    const previousData = PongalPortal.config.deepClone(latest.data);

    // 2. Apply requested changes
    const nextData = await mutatorFn(PongalPortal.config.deepClone(latest.data));

    // 3. Validate resulting JSON structure before saving
    const validation = PongalPortal.store.validateDataset(key, nextData);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors.join(' ')}`);
    }

    const formattedJson = JSON.stringify(nextData, null, 2) + '\n';
    const commitMessage = options.commitMessage || `chore(data): update ${filename} via Pongal Admin`;

    // 4. Persist based on active protected write mode
    if (session.mode === 'sandbox') {
      if (!options.skipBackup) {
        await recordBackupEntry(key, previousData, latest.sha, options.reason, session);
      }
      PongalPortal.store.setSandboxActive(true);
      PongalPortal.store.setSandboxFile(key, nextData);
      return {
        ok: true,
        mode: 'sandbox',
        data: nextData,
        message: PongalPortal.i18n.t('save_success_sandbox')
      };
    }

    if (session.mode === 'serverless') {
      const result = await serverlessRequest(session.apiBaseUrl, '/api/github/file', session.token, {
        method: 'PUT',
        body: JSON.stringify({
          file: filename,
          expectedSha: latest.sha,
          content: nextData,
          message: commitMessage,
          reason: options.reason || 'admin_update',
          createBackup: !options.skipBackup
        })
      });
      PongalPortal.store.bumpDataVersion();
      return {
        ok: true,
        mode: 'serverless',
        sha: result.sha,
        commitUrl: result.commitUrl || null,
        data: nextData,
        message: PongalPortal.i18n.t('save_success_github')
      };
    }

    if (session.mode === 'pat') {
      if (!options.skipBackup) {
        await recordBackupEntry(key, previousData, latest.sha, options.reason, session);
      }
      const dataDir = (session.dataDir || 'data').replace(/^\/+|\/+$/g, '');
      const putUrl = `https://api.github.com/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/contents/${dataDir}/${filename}`;
      const result = await githubRequest(putUrl, session.token, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: commitMessage,
          content: utf8ToBase64(formattedJson),
          sha: latest.sha,
          branch: session.branch || 'main'
        })
      });
      PongalPortal.store.bumpDataVersion();
      return {
        ok: true,
        mode: 'pat',
        sha: result && result.content ? result.content.sha : null,
        commitUrl: result && result.commit ? result.commit.html_url : null,
        data: nextData,
        message: PongalPortal.i18n.t('save_success_github')
      };
    }

    throw new Error('Unsupported write mode.');
  }

  /**
   * Optional GitHub Actions workflow_dispatch trigger (for audit/redeploy or workflow-driven sync).
   */
  async function triggerWorkflow(workflowFile = 'deploy-pages.yml', inputs = {}) {
    const session = getSession();
    if (!session || session.mode !== 'pat') {
      throw new Error('Workflow dispatch requires an active GitHub Operator session.');
    }
    const url = `https://api.github.com/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/actions/workflows/${encodeURIComponent(workflowFile)}/dispatches`;
    await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${session.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ref: session.branch || 'main',
        inputs
      })
    }).then((r) => {
      if (!r.ok) throw new Error(`Workflow trigger failed (HTTP ${r.status})`);
    });
    return true;
  }

  PongalPortal.githubApi = {
    readLatest,
    updateFile,
    triggerWorkflow,
    serverlessRequest
  };
})(window);
