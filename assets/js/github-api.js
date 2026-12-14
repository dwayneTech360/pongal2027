/**
 * Protected GitHub Write & Read Client via Serverless API (Cloudflare Worker / local dev API).
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});
  const { DATA_FILES } = PongalPortal.config;

  function getSession() {
    return PongalPortal.auth.getSession();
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
   * Read the latest file + SHA via the Serverless API prior to modifying.
   */
  async function readLatest(key) {
    const filename = DATA_FILES[key];
    if (!filename) throw new Error(`Unknown file key: ${key}`);

    const session = getSession();
    if (!session || !session.apiBaseUrl) throw new Error('Not authenticated. Please log in.');

    const res = await serverlessRequest(
      session.apiBaseUrl,
      `/api/github/file?file=${encodeURIComponent(filename)}`,
      session.token,
      { method: 'GET' }
    );
    return { data: res.data, sha: res.sha, mode: 'serverless' };
  }

  /**
   * Perform a safe read-modify-validate-backup-write cycle.
   * @param {string} key - Dataset key ('categories', 'games', 'participants', 'teams', 'winners', 'settings', 'backups')
   * @param {(latestData: object) => object} mutatorFn - Pure transform returning updated JSON object
   * @param {object} options - { commitMessage, reason, skipBackup }
   */
  async function updateFile(key, mutatorFn, options = {}) {
    const filename = DATA_FILES[key];
    if (!filename) throw new Error(`Unknown file key: ${key}`);

    const session = getSession();
    if (!session || !session.apiBaseUrl) throw new Error('Authentication required.');

    // 1. Read latest version + SHA from GitHub via Serverless API
    const latest = await readLatest(key);

    // 2. Apply requested changes
    const nextData = await mutatorFn(PongalPortal.config.deepClone(latest.data));

    // 3. Validate resulting JSON structure before saving
    const validation = PongalPortal.store.validateDataset(key, nextData);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors.join(' ')}`);
    }

    const commitMessage = options.commitMessage || `chore(data): update ${filename} via Pongal Admin`;

    // 4. Persist via Serverless API (atomic backup + SHA concurrency check)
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

  PongalPortal.githubApi = {
    readLatest,
    updateFile,
    serverlessRequest
  };
})(window);
