/**
 * Central Data Store, Schema Validator, Status Calculator & Caching Layer.
 * Reads JSON-formatted TXT files from data/ (or live API endpoint).
 */
(function (global) {
  'use strict';

  const PongalPortal = global.PongalPortal || (global.PongalPortal = {});
  const { DATA_FILES, resolveUrl } = PongalPortal.config;

  const CACHE_BUST_KEY = 'pongal_data_version';
  const MEM_CACHE = {};

  function bumpDataVersion() {
    localStorage.setItem(CACHE_BUST_KEY, String(Date.now()));
    clearMemoryCache();
  }

  function clearMemoryCache() {
    Object.keys(MEM_CACHE).forEach((k) => delete MEM_CACHE[k]);
  }

  function isBiText(val) {
    return val && typeof val === 'object' && (typeof val.en === 'string' || typeof val.ta === 'string');
  }

  /**
   * Strict JSON schema validation before saving to GitHub or importing backups.
   * Returns { valid: boolean, errors: string[] }.
   */
  function validateDataset(key, data) {
    const errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { valid: false, errors: [`${key}: Root JSON value must be an object.`] };
    }

    switch (key) {
      case 'categories': {
        if (!Array.isArray(data.categories)) {
          errors.push('categories.txt must contain a "categories" array.');
        } else {
          const ids = new Set();
          data.categories.forEach((cat, idx) => {
            if (!cat.id || typeof cat.id !== 'string') errors.push(`Category #${idx + 1} is missing a valid id.`);
            if (ids.has(cat.id)) errors.push(`Duplicate category id "${cat.id}".`);
            ids.add(cat.id);
            if (!isBiText(cat.name) || (!cat.name.en.trim() && !cat.name.ta.trim())) {
              errors.push(`Category "${cat.id || idx + 1}" requires at least an English or Tamil name.`);
            }
          });
        }
        break;
      }
      case 'games': {
        if (!Array.isArray(data.games)) {
          errors.push('games.txt must contain a "games" array.');
        } else {
          const ids = new Set();
          data.games.forEach((g, idx) => {
            if (!g.id || typeof g.id !== 'string') errors.push(`Game #${idx + 1} is missing a valid id.`);
            if (ids.has(g.id)) errors.push(`Duplicate game id "${g.id}".`);
            ids.add(g.id);
            if (!isBiText(g.name) || (!g.name.en.trim() && !g.name.ta.trim())) {
              errors.push(`Game "${g.id || idx + 1}" requires an English or Tamil name.`);
            }
            if (!['individual', 'team'].includes(g.gameType)) {
              errors.push(`Game "${g.id}" has invalid gameType "${g.gameType}".`);
            }
          });
        }
        break;
      }
      case 'participants': {
        if (!Array.isArray(data.participants)) {
          errors.push('participants.txt must contain a "participants" array.');
        } else {
          const ids = new Set();
          data.participants.forEach((p, idx) => {
            if (!p.id) errors.push(`Participant #${idx + 1} is missing an id.`);
            if (ids.has(p.id)) errors.push(`Duplicate participant id "${p.id}".`);
            ids.add(p.id);
            if (!isBiText(p.name) || (!p.name.en.trim() && !p.name.ta.trim())) {
              errors.push(`Participant "${p.id || idx + 1}" requires a name.`);
            }
          });
        }
        break;
      }
      case 'teams': {
        if (!Array.isArray(data.teams)) {
          errors.push('teams.txt must contain a "teams" array.');
        } else {
          const ids = new Set();
          data.teams.forEach((t, idx) => {
            if (!t.id) errors.push(`Team #${idx + 1} is missing an id.`);
            if (ids.has(t.id)) errors.push(`Duplicate team id "${t.id}".`);
            ids.add(t.id);
            if (!isBiText(t.name) || (!t.name.en.trim() && !t.name.ta.trim())) {
              errors.push(`Team "${t.id || idx + 1}" requires a team name.`);
            }
            if (!Array.isArray(t.members)) {
              errors.push(`Team "${t.id}" must have a members array.`);
            }
          });
        }
        break;
      }
      case 'winners': {
        if (!Array.isArray(data.results)) {
          errors.push('winners.txt must contain a "results" array.');
        } else {
          data.results.forEach((res, idx) => {
            if (!res.id || !res.gameId) errors.push(`Result #${idx + 1} requires id and gameId.`);
            if (!Array.isArray(res.prizes)) errors.push(`Result "${res.id}" must have a prizes array.`);
          });
        }
        break;
      }
      case 'settings': {
        if (!data.festival || typeof data.festival !== 'object') {
          errors.push('settings.txt must contain a "festival" object.');
        }
        break;
      }
      case 'backups': {
        if (!Array.isArray(data.backups)) {
          errors.push('backups.txt must contain a "backups" array.');
        }
        break;
      }
      case 'events': {
        if (!Array.isArray(data.days)) {
          errors.push('events.txt must contain a "days" array.');
        }
        break;
      }
      case 'potLocations': {
        if (!data.title || typeof data.title !== 'object') {
          errors.push('pot-locations.txt must contain a "title" object.');
        }
        break;
      }
      default:
        errors.push(`Unknown dataset key "${key}".`);
    }

    return { valid: errors.length === 0, errors };
  }

  async function fetchTxtFile(key, options = {}) {
    const filename = DATA_FILES[key];
    if (!filename) throw new Error(`Unknown data file key: ${key}`);

    const forceFresh = Boolean(options.forceFresh);

    if (!forceFresh && MEM_CACHE[key]) {
      return PongalPortal.config.deepClone(MEM_CACHE[key]);
    }

    // If GitHub API / Serverless live fetch requested for immediate post-save visibility
    const version = localStorage.getItem(CACHE_BUST_KEY) || '';
    const url = resolveUrl(`data/${filename}`) + (version || forceFresh ? `?v=${version || Date.now()}` : '');

    // If serverless apiBaseUrl is configured and forceFresh (or recent write), try live API read first so CDN lag never hides edits
    if (key !== 'settings' && MEM_CACHE.settings && MEM_CACHE.settings.github) {
      const gh = MEM_CACHE.settings.github;
      if (gh.writeMode === 'serverless' && gh.apiBaseUrl && (forceFresh || version)) {
        try {
          const liveUrl = `${gh.apiBaseUrl.replace(/\/+$/, '')}/api/public/file?file=${encodeURIComponent(filename)}&v=${Date.now()}`;
          const liveResp = await fetch(liveUrl, { cache: 'no-store' });
          if (liveResp.ok) {
            const payload = await liveResp.json();
            if (payload && payload.data) {
              MEM_CACHE[key] = payload.data;
              return PongalPortal.config.deepClone(payload.data);
            }
          }
        } catch (_) {
          // Graceful fallback to static TXT file
        }
      }
    }

    const resp = await fetch(url, { cache: forceFresh ? 'no-store' : 'default' });
    if (!resp.ok) {
      throw new Error(`Failed to load data/${filename} (HTTP ${resp.status})`);
    }
    const text = await resp.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw new Error(`Invalid JSON inside data/${filename}: ${err.message}`);
    }

    MEM_CACHE[key] = parsed;
    return PongalPortal.config.deepClone(parsed);
  }

  async function loadAll(options = {}) {
    const settingsData = await fetchTxtFile('settings', options);
    const [categoriesData, gamesData, participantsData, teamsData, winnersData] = await Promise.all([
      fetchTxtFile('categories', options),
      fetchTxtFile('games', options),
      fetchTxtFile('participants', options),
      fetchTxtFile('teams', options),
      fetchTxtFile('winners', options)
    ]);

    return {
      settings: settingsData,
      categories: (categoriesData.categories || []).slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
      games: (gamesData.games || []).slice().sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
      participants: participantsData.participants || [],
      teams: teamsData.teams || [],
      results: winnersData.results || []
    };
  }

  function getGameCategoryIds(game) {
    if (!game) return [];
    if (Array.isArray(game.categoryIds) && game.categoryIds.length > 0) {
      return game.categoryIds;
    }
    return game.categoryId ? [game.categoryId] : [];
  }

  function getGameGender(game, catMap) {
    if (game && game.gender) return game.gender;
    const ids = getGameCategoryIds(game);
    if (ids.length && catMap && catMap.get(ids[0])) {
      return catMap.get(ids[0]).group || '';
    }
    return '';
  }

  function hasPublishedWinner(resultRecord) {
    if (!resultRecord || !resultRecord.published || !Array.isArray(resultRecord.prizes)) {
      return false;
    }
    return resultRecord.prizes.some(
      (p) => p.enabled !== false && Array.isArray(p.winners) && p.winners.length > 0
    );
  }

  /**
   * Automatic Game Status Determination:
   * - Accepts either a single resultRecord (for a specific stage) or an array of stage results for the game.
   * - Completed ONLY when published === true (never for drafts).
   */
  function computeEffectiveGameStatus(game, resultOrList) {
    if (Array.isArray(resultOrList)) {
      const stageIds = getGameCategoryIds(game);
      const publishedCount = resultOrList.filter((r) => hasPublishedWinner(r)).length;
      if (publishedCount > 0) {
        if (stageIds.length === 0 || publishedCount >= stageIds.length) {
          return 'completed';
        }
        return 'in_progress';
      }
      if (game && game.status === 'in_progress') return 'in_progress';
      return 'upcoming';
    }
    if (resultOrList && resultOrList.published === true && hasPublishedWinner(resultOrList)) {
      return 'completed';
    }
    if (game && game.status === 'in_progress') {
      return 'in_progress';
    }
    return 'upcoming';
  }

  function computeStats(data) {
    const enabledCategories = data.categories.filter((c) => c.enabled !== false);
    const enabledGames = data.games.filter((g) => g.enabled !== false);

    let completedGames = 0;
    let inProgressGames = 0;
    let upcomingGames = 0;
    let totalIndividualWinners = 0;
    let totalWinningTeams = 0;

    const resultsByGame = new Map();
    (data.results || []).forEach((r) => {
      if (!resultsByGame.has(r.gameId)) resultsByGame.set(r.gameId, []);
      resultsByGame.get(r.gameId).push(r);
    });

    enabledGames.forEach((game) => {
      const list = resultsByGame.get(game.id) || [];
      const eff = computeEffectiveGameStatus(game, list);
      if (eff === 'completed') completedGames += 1;
      else if (eff === 'in_progress') inProgressGames += 1;
      else upcomingGames += 1;
    });

    (data.results || []).forEach((res) => {
      if (!res.published) return;
      (res.prizes || []).forEach((prize) => {
        if (prize.enabled === false) return;
        (prize.winners || []).forEach((w) => {
          if (w.type === 'team') totalWinningTeams += 1;
          else totalIndividualWinners += 1;
        });
      });
    });

    return {
      totalCategories: enabledCategories.length,
      totalGames: enabledGames.length,
      completedGames,
      inProgressGames,
      upcomingGames,
      totalIndividualWinners,
      totalWinningTeams,
      totalWinners: totalIndividualWinners + totalWinningTeams
    };
  }

  function createLookupHelpers(data) {
    const catMap = new Map((data.categories || []).map((c) => [c.id, c]));
    const gameMap = new Map((data.games || []).map((g) => [g.id, g]));
    const partMap = new Map((data.participants || []).map((p) => [p.id, p]));
    const teamMap = new Map((data.teams || []).map((t) => [t.id, t]));
    const resultsByGame = new Map();
    (data.results || []).forEach((r) => {
      if (!resultsByGame.has(r.gameId)) resultsByGame.set(r.gameId, []);
      resultsByGame.get(r.gameId).push(r);
    });

    return {
      getCategory: (id) => catMap.get(id) || null,
      getGame: (id) => gameMap.get(id) || null,
      getParticipant: (id) => partMap.get(id) || null,
      getTeam: (id) => teamMap.get(id) || null,
      getResultsByGame: (gameId) => resultsByGame.get(gameId) || [],
      getResultByGame: (gameId, categoryId) => {
        const list = resultsByGame.get(gameId) || [];
        if (categoryId) {
          return list.find((r) => r.categoryId === categoryId) || null;
        }
        return list[0] || null;
      },
      getGameGender: (game) => getGameGender(game, catMap),
      getGameCategories: (game) => getGameCategoryIds(game).map((id) => catMap.get(id)).filter(Boolean)
    };
  }

  PongalPortal.store = {
    bumpDataVersion,
    clearMemoryCache,
    validateDataset,
    fetchTxtFile,
    loadAll,
    getGameCategoryIds,
    getGameGender,
    hasPublishedWinner,
    computeEffectiveGameStatus,
    computeStats,
    createLookupHelpers
  };
})(window);
