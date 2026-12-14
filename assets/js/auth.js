/**
 * Admin Authentication & Session Guard.
 * Credentials are NEVER stored in public TXT files or client source code.
 * Sessions live only in sessionStorage for the active browser tab/session.
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});
  const SESSION_KEY = 'pongal_admin_session';

  function getSession() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function setSession(sessionObj) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = PongalPortal.config.resolveUrl('admin/login.html');
  }

  async function loginServerless({ apiBaseUrl, username, password }) {
    const base = String(apiBaseUrl || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('Serverless API URL is required.');
    if (!username || !password) throw new Error('Username and password are required.');

    const resp = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password })
    });

    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json.token) {
      throw new Error(json.error || `Login failed (HTTP ${resp.status})`);
    }

    PongalPortal.store.setSandboxActive(false);
    const session = {
      mode: 'serverless',
      apiBaseUrl: base,
      token: json.token,
      username: json.user ? json.user.username : username.trim(),
      role: json.user ? json.user.role : 'admin',
      displayName: json.user ? json.user.displayName : username.trim(),
      expiresAt: json.expiresAt || Date.now() + 8 * 60 * 60 * 1000
    };
    setSession(session);
    return session;
  }

  async function loginWithGitHubPat({ owner, repo, branch, dataDir, token }) {
    const cleanOwner = String(owner || '').trim();
    const cleanRepo = String(repo || '').trim();
    const cleanToken = String(token || '').trim();
    if (!cleanOwner || !cleanRepo || !cleanToken) {
      throw new Error('Repository owner, repository name, and Fine-Grained PAT are required.');
    }

    const repoResp = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(cleanOwner)}/${encodeURIComponent(cleanRepo)}`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${cleanToken}`
        }
      }
    );

    if (!repoResp.ok) {
      throw new Error(`GitHub authentication failed (HTTP ${repoResp.status}). Check repository and token permissions.`);
    }

    const repoInfo = await repoResp.json();
    if (repoInfo.permissions && !repoInfo.permissions.push) {
      throw new Error('This token has read-only access. Contents write permission is required to save TXT files.');
    }

    const userResp = await fetch('https://api.github.com/user', {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${cleanToken}`
      }
    });
    const userInfo = userResp.ok ? await userResp.json() : { login: cleanOwner };

    PongalPortal.store.setSandboxActive(false);
    const session = {
      mode: 'pat',
      owner: cleanOwner,
      repo: cleanRepo,
      branch: String(branch || 'main').trim() || 'main',
      dataDir: String(dataDir || 'data').trim() || 'data',
      token: cleanToken,
      username: userInfo.login || cleanOwner,
      displayName: userInfo.name || userInfo.login || cleanOwner,
      role: 'admin',
      expiresAt: Date.now() + 8 * 60 * 60 * 1000
    };
    setSession(session);
    return session;
  }

  function loginSandbox({ username } = {}) {
    PongalPortal.store.setSandboxActive(true);
    const session = {
      mode: 'sandbox',
      username: (username && username.trim()) || 'local-organizer',
      displayName: 'Local Sandbox Organizer',
      role: 'admin',
      expiresAt: Date.now() + 12 * 60 * 60 * 1000
    };
    setSession(session);
    return session;
  }

  function requireAuth() {
    const session = getSession();
    if (!session) {
      window.location.replace(PongalPortal.config.resolveUrl('admin/login.html'));
      return null;
    }
    return session;
  }

  PongalPortal.auth = {
    getSession,
    setSession,
    logout,
    loginServerless,
    loginWithGitHubPat,
    loginSandbox,
    requireAuth
  };
})(window);
