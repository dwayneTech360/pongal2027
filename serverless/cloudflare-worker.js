/**
 * Pongal Festival Portal - Protected Serverless API (Cloudflare Worker)
 * No Node.js or Express server required. Runs on standard Web Fetch & Web Crypto APIs.
 *
 * Required Worker Secrets / Env Vars:
 *   GITHUB_TOKEN       - Fine-grained PAT with Contents: Read & Write on the Pongal repo
 *   GITHUB_OWNER       - GitHub username or organization
 *   GITHUB_REPO        - Repository name
 *   GITHUB_BRANCH      - Target branch (default: "main")
 *   GITHUB_DATA_DIR    - Data folder path (default: "data")
 *   SESSION_SECRET     - Random 32+ char secret for signing HMAC session tokens
 *   BOOTSTRAP_ADMIN_USER - Initial admin username (e.g. "admin")
 *   BOOTSTRAP_ADMIN_PASS - Initial admin password (stored only in Cloudflare Worker Secrets!)
 *   ALLOWED_ORIGIN     - Optional CORS origin (e.g. "https://username.github.io")
 *
 * Optional KV Namespace Binding:
 *   PONGAL_AUTH        - Cloudflare KV namespace for multi-admin account management
 */

const ALLOWED_FILES = new Set([
  'categories.txt',
  'games.txt',
  'participants.txt',
  'teams.txt',
  'winners.txt',
  'events.txt',
  'pot-locations.txt',
  'settings.txt',
  'backups.txt'
]);

function corsHeaders(env, request) {
  const origin = (request.headers.get('Origin') || '*').replace(/\/+$/, '');
  const rawAllowed = String(env.ALLOWED_ORIGIN || '*').trim();
  let allowed = origin;
  if (rawAllowed && rawAllowed !== '*') {
    const list = rawAllowed.split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
    allowed = list.includes(origin) ? origin : (list[0] || origin);
  }
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
}

function jsonResponse(data, status, env, request) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(env, request)
    }
  });
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64ToUtf8(b64) {
  const clean = (b64 || '').replace(/\s/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function pbkdf2Hash(password, saltHex) {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)))
    : crypto.getRandomValues(new Uint8Array(16));
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMat,
    256
  );
  const toHex = (arr) => Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${toHex(saltBytes)}:${toHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, storedHash) {
  const [saltHex, expectedHex] = String(storedHash || '').split(':');
  if (!saltHex || !expectedHex) return false;
  const computed = await pbkdf2Hash(password, saltHex);
  return computed === `${saltHex}:${expectedHex}`;
}

async function signToken(payload, secret) {
  const data = utf8ToBase64(JSON.stringify(payload));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return `${data}.${sigB64}`;
}

async function verifyToken(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [data, sigB64] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const sigBytes = Uint8Array.from(atob(sigB64), (c) => c.charCodeAt(0));
  const ok = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(data));
  if (!ok) return null;
  const payload = JSON.parse(base64ToUtf8(data));
  if (!payload.exp || Date.now() > payload.exp) return null;
  return payload;
}

async function getAccountsMap(env) {
  if (env.PONGAL_AUTH) {
    const raw = await env.PONGAL_AUTH.get('accounts');
    if (raw) return JSON.parse(raw);
  }
  if (env.BOOTSTRAP_ADMIN_USER && env.BOOTSTRAP_ADMIN_PASS) {
    const hash = await pbkdf2Hash(env.BOOTSTRAP_ADMIN_PASS);
    const seed = {
      [env.BOOTSTRAP_ADMIN_USER]: {
        username: env.BOOTSTRAP_ADMIN_USER,
        role: 'admin',
        passwordHash: hash
      }
    };
    if (env.PONGAL_AUTH) {
      await env.PONGAL_AUTH.put('accounts', JSON.stringify(seed));
    }
    return seed;
  }
  return {};
}

async function authenticateRequest(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  return verifyToken(token, env.SESSION_SECRET);
}

async function githubFetch(env, path, options = {}) {
  const url = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}${path}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Pongal-Festival-Worker',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(options.headers || {})
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return fetch(url, {
    ...options,
    headers
  });
}

async function readGitHubFile(env, filename) {
  const dir = (env.GITHUB_DATA_DIR || 'data').replace(/^\/+|\/+$/g, '');
  const branch = env.GITHUB_BRANCH || 'main';
  const resp = await githubFetch(env, `/contents/${dir}/${filename}?ref=${encodeURIComponent(branch)}`);
  if (!resp.ok) {
    // Public repo fallback when GITHUB_TOKEN is unset and Cloudflare egress IP hits GitHub's unauthenticated rate limit
    if (!env.GITHUB_TOKEN && (resp.status === 403 || resp.status === 429)) {
      const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/${encodeURIComponent(branch)}/${dir}/${filename}`;
      const rawResp = await fetch(rawUrl);
      if (rawResp.ok) {
        return {
          sha: '',
          data: await rawResp.json()
        };
      }
    }
    const txt = await resp.text();
    throw new Error(`GitHub read failed (${resp.status}): ${txt}`);
  }
  const res = await resp.json();
  return {
    sha: res.sha,
    data: JSON.parse(base64ToUtf8(res.content))
  };
}

async function writeGitHubFile(env, filename, jsonObj, sha, message) {
  if (!env.GITHUB_TOKEN) {
    const err = new Error('GITHUB_TOKEN secret is not configured on the Cloudflare Worker.');
    err.status = 500;
    throw err;
  }
  const dir = (env.GITHUB_DATA_DIR || 'data').replace(/^\/+|\/+$/g, '');
  const branch = env.GITHUB_BRANCH || 'main';
  const formatted = JSON.stringify(jsonObj, null, 2) + '\n';
  const resp = await githubFetch(env, `/contents/${dir}/${filename}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: message || `chore(data): update ${filename}`,
      content: utf8ToBase64(formatted),
      sha: sha || undefined,
      branch
    })
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(body.message || `GitHub write failed (${resp.status})`);
    err.status = resp.status;
    throw err;
  }
  return body;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, request) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // 1. Login
      if (path === '/api/auth/login' && request.method === 'POST') {
        const { username, password } = await request.json();
        const accounts = await getAccountsMap(env);
        const user = accounts[String(username || '').trim()];
        if (!user || !(await verifyPassword(String(password || ''), user.passwordHash))) {
          return jsonResponse({ error: 'Invalid username or password.' }, 401, env, request);
        }
        const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
        const token = await signToken({ username: user.username, role: user.role, exp: expiresAt }, env.SESSION_SECRET);
        return jsonResponse({ token, expiresAt, user: { username: user.username, role: user.role } }, 200, env, request);
      }

      // 2. Public read-only proxy (allows instant public refresh after admin saves)
      if (path === '/api/public/file' && request.method === 'GET') {
        const file = url.searchParams.get('file');
        if (!ALLOWED_FILES.has(file) || file === 'backups.txt') {
          return jsonResponse({ error: 'File not allowed.' }, 400, env, request);
        }
        const result = await readGitHubFile(env, file);
        return jsonResponse({ data: result.data }, 200, env, request);
      }

      // Authenticate all admin routes below
      const user = await authenticateRequest(request, env);
      if (!user) {
        return jsonResponse({ error: 'Unauthorized or expired session.' }, 401, env, request);
      }

      // 3. Admin Accounts Management (requires KV PONGAL_AUTH)
      if (path === '/api/auth/accounts') {
        if (request.method === 'GET') {
          const accounts = await getAccountsMap(env);
          const list = Object.values(accounts).map(({ username, role }) => ({ username, role }));
          return jsonResponse({ accounts: list }, 200, env, request);
        }
        if (!env.PONGAL_AUTH) {
          return jsonResponse({ error: 'Bind KV namespace PONGAL_AUTH to manage multiple admin accounts.' }, 400, env, request);
        }
        if (request.method === 'POST') {
          const { username, password, role } = await request.json();
          if (!username || !password || password.length < 8) {
            return jsonResponse({ error: 'Username and password (min 8 chars) are required.' }, 400, env, request);
          }
          const accounts = await getAccountsMap(env);
          accounts[username] = {
            username,
            role: role || 'admin',
            passwordHash: await pbkdf2Hash(password)
          };
          await env.PONGAL_AUTH.put('accounts', JSON.stringify(accounts));
          return jsonResponse({ ok: true }, 200, env, request);
        }
        if (request.method === 'DELETE') {
          const target = url.searchParams.get('username');
          const accounts = await getAccountsMap(env);
          delete accounts[target];
          await env.PONGAL_AUTH.put('accounts', JSON.stringify(accounts));
          return jsonResponse({ ok: true }, 200, env, request);
        }
      }

      // 4. Authenticated GitHub TXT Read
      if (path === '/api/github/file' && request.method === 'GET') {
        const file = url.searchParams.get('file');
        if (!ALLOWED_FILES.has(file)) {
          return jsonResponse({ error: 'Invalid data filename.' }, 400, env, request);
        }
        const res = await readGitHubFile(env, file);
        return jsonResponse(res, 200, env, request);
      }

      // 5. Authenticated GitHub TXT Write (with SHA concurrency check + automatic pre-save backup)
      if (path === '/api/github/file' && request.method === 'PUT') {
        const body = await request.json();
        const { file, expectedSha, content, message, reason, createBackup } = body;
        if (!ALLOWED_FILES.has(file)) {
          return jsonResponse({ error: 'Invalid data filename.' }, 400, env, request);
        }
        if (!content || typeof content !== 'object') {
          return jsonResponse({ error: 'Content must be a valid JSON object.' }, 400, env, request);
        }

        const current = await readGitHubFile(env, file);
        if (expectedSha && current.sha !== expectedSha) {
          return jsonResponse({ error: 'Conflict: file modified concurrently on GitHub. Refresh and retry.' }, 409, env, request);
        }

        if (createBackup !== false && file !== 'backups.txt') {
          let bakCurrent = { data: { backups: [] }, sha: undefined };
          try {
            bakCurrent = await readGitHubFile(env, 'backups.txt');
          } catch (_) {}
          const entry = {
            id: `bak_${Date.now().toString(36)}`,
            timestamp: new Date().toISOString(),
            file,
            key: file.replace('.txt', ''),
            reason: reason || 'auto_before_save',
            actor: user.username,
            previousSha: current.sha,
            data: current.data
          };
          const nextBackups = [entry, ...(bakCurrent.data.backups || [])].slice(0, 20);
          await writeGitHubFile(env, 'backups.txt', { backups: nextBackups }, bakCurrent.sha, `chore(backup): snapshot ${file}`);
        }

        const written = await writeGitHubFile(env, file, content, current.sha, message);
        return jsonResponse(
          {
            ok: true,
            sha: written.content?.sha,
            commitUrl: written.commit?.html_url
          },
          200,
          env,
          request
        );
      }

      return jsonResponse({ error: 'Not found' }, 404, env, request);
    } catch (err) {
      return jsonResponse({ error: err.message || 'Internal error' }, err.status || 500, env, request);
    }
  }
};
