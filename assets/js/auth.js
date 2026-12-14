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
    requireAuth
  };
})(window);
