/**
 * Core configuration and path helpers.
 * Works cleanly on custom domains, localhost, and GitHub Pages project subpaths (/repo-name/).
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});

  function detectBasePath() {
    const pathname = window.location.pathname || '/';
    // If currently inside /admin/... strip from /admin onwards
    const adminIdx = pathname.indexOf('/admin/');
    if (adminIdx !== -1) {
      return pathname.slice(0, adminIdx + 1);
    }
    // Otherwise strip trailing filename if present (e.g. /repo/games.html -> /repo/)
    const lastSlash = pathname.lastIndexOf('/');
    return lastSlash !== -1 ? pathname.slice(0, lastSlash + 1) : '/';
  }

  const BASE_PATH = detectBasePath();

  const DATA_FILES = {
    categories: 'categories.txt',
    games: 'games.txt',
    participants: 'participants.txt',
    teams: 'teams.txt',
    winners: 'winners.txt',
    events: 'events.txt',
    potLocations: 'pot-locations.txt',
    settings: 'settings.txt',
    backups: 'backups.txt'
  };

  function resolveUrl(relativePath) {
    const clean = String(relativePath || '').replace(/^\/+/, '');
    return BASE_PATH + clean;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId(prefix) {
    const p = prefix || 'id';
    const rand = Math.random().toString(36).substring(2, 7);
    const ts = Date.now().toString(36).slice(-5);
    return `${p}_${ts}${rand}`;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function formatDateTime(isoString, lang) {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      return d.toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_) {
      return isoString;
    }
  }

  PongalPortal.config = {
    BASE_PATH,
    DATA_FILES,
    resolveUrl,
    escapeHtml,
    generateId,
    deepClone,
    formatDateTime
  };
})(window);
