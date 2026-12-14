# Pongal Festival Games & Winners Management Portal

A complete, responsive, bilingual (**English / தமிழ்**) web portal for managing **Pongal Festival** games, dynamic age categories, individual participants, teams with unlimited members, dynamic prize positions, and published winners — backed by **GitHub-hosted JSON-formatted `.txt` files** with zero Node.js or Express servers.

---

## Key Features

- **100% Dynamic Data Management (No Hardcoded Lists)**
  - Age categories (`data/categories.txt`): Add, edit, delete, enable/disable, and reorder dynamically.
  - Games (`data/games.txt`): Bilingual names/descriptions, category link, Individual or Team type, display order, and customizable default prize structures.
  - Participants (`data/participants.txt`): Individual participants with optional street/ward and notes.
  - Teams (`data/teams.txt`): Unlimited team members per team with bilingual names and optional roles.
  - Dynamic Prizes & Winners (`data/winners.txt`): Add custom prize positions (1st, 2nd, 3rd, Special Prize, etc.), reorder, enable/disable, and assign 1 or multiple winners/teams per prize position.
  - Automatic Game Status:
    - **Coming Soon**: Game created with no published results.
    - **In Progress**: Game marked as started by admin.
    - **Completed**: Automatically applied **only** when results are explicitly published (draft winners never prematurely mark a game Completed).
- **Bilingual English & தமிழ் Interface**
  - Instant, no-reload language toggle (`English` / `தமிழ்`) across both Public Website and Admin Panel using `Noto Sans Tamil`.
- **Immediate GitHub Save + SHA Concurrency + Automatic Backups**
  - Every admin Save fetches the latest GitHub file + `sha`, validates the resulting JSON schema, records a timestamped snapshot in `data/backups.txt`, and commits via the protected write mechanism.
  - Includes full JSON backup export, validated JSON/TXT import, and one-click snapshot restore.
- **Public Website & Printable Winners List**
  - Traditional Pongal harvest theme (Pongal pot, sugarcane, Kolam patterns, harvest orange/yellow/leaf green/cream/earthy brown palette).
  - Consolidated Winners Page with search, category/type filters, and clean print stylesheet (`Print Winners List`).

---

## Project Structure

```text
Pongal/
├── index.html                  # Public Festival Homepage
├── games.html                  # Public Games Directory (Search, Category, Type, Status filters)
├── game-details.html           # Public Game Details, Prizes, Individual & Team Winners
├── winners.html                # Public Consolidated & Printable Winners List
├── admin/
│   ├── login.html              # Admin Login (Serverless API / GitHub Operator PAT / Local Sandbox)
│   ├── dashboard.html          # Admin Dashboard with 7 live festival statistics
│   ├── categories.html         # Dynamic Age Category CRUD & Reordering
│   ├── games.html              # Dynamic Game CRUD, Ordering & Prize Templates
│   ├── participants.html       # Individual Participant CRUD
│   ├── teams.html              # Team & Unlimited Member CRUD
│   ├── winners.html            # Dynamic Prize Builder, Multi-Winner Assignment & Draft/Publish
│   └── settings.html           # Website/Language Settings, Backups/Export/Import & Admin Accounts
├── assets/
│   ├── css/                    # theme.css, admin.css
│   ├── js/                     # Modular Vanilla JS (config, i18n, store, github-api, auth, controllers)
│   └── images/                 # pongal-pot.svg, sugarcane.svg, kolam-pattern.svg, favicon.svg
├── data/
│   ├── categories.txt          # JSON-formatted age categories
│   ├── games.txt               # JSON-formatted games
│   ├── participants.txt        # JSON-formatted individual participants
│   ├── teams.txt               # JSON-formatted teams & members
│   ├── winners.txt             # JSON-formatted dynamic prizes & winners
│   ├── settings.txt            # Public festival & endpoint metadata (no secrets)
│   └── backups.txt             # Rolling automatic pre-save backups
├── serverless/
│   ├── cloudflare-worker.js    # Protected Serverless API (Web Fetch + Web Crypto, zero Node/Express)
│   ├── wrangler.toml           # Cloudflare Worker config
│   └── authentication.schema.txt
└── .github/workflows/
    ├── deploy-pages.yml        # GitHub Pages deployment (excludes serverless/ & private files)
    └── update-data.yml         # Protected GitHub Actions workflow_dispatch data updater
```

---

## Security & Authentication Architecture

Static sites on GitHub Pages cannot directly protect secrets or write to repository files safely on their own. **No passwords, password hashes, or GitHub Personal Access Tokens are ever stored in frontend code or public `data/*.txt` files.**

Administrators sign in on `admin/login.html` using only their **Username and Password**, authenticated against the **Protected Serverless API** (`serverless/cloudflare-worker.js`):

1. Deploy `serverless/cloudflare-worker.js` to Cloudflare Workers (free tier).
2. Store `GITHUB_TOKEN`, `SESSION_SECRET`, `BOOTSTRAP_ADMIN_USER`, and `BOOTSTRAP_ADMIN_PASS` in Cloudflare Worker **Secrets**.
3. Optionally bind a Cloudflare KV namespace `PONGAL_AUTH` to manage multiple admin accounts directly from `admin/settings.html`.
4. Set `github.apiBaseUrl` in `data/settings.txt` to your Worker URL so `admin/login.html` connects automatically.

---

## Deployment Guide

### 1. Push to GitHub & Enable GitHub Pages
1. Create a new GitHub repository named **`pongal2027`** and push all files in this folder to the `main` branch.
2. In GitHub Repository **Settings -> Pages**, set **Source** to **GitHub Actions**.
3. `.github/workflows/deploy-pages.yml` automatically publishes only the public files (`index.html`, `*.html`, `admin/`, `assets/`, `data/`) and supports project subpaths (`https://<user>.github.io/pongal2027/`).

### 2. Deploy the Protected Cloudflare Worker (Recommended)
1. Install Wrangler CLI (`npm i -g wrangler` or run via `npx wrangler`).
2. Update `GITHUB_OWNER` and `GITHUB_REPO` in `serverless/wrangler.toml`.
3. Set secrets securely from inside `serverless/`:
   ```bash
   wrangler secret put GITHUB_TOKEN
   wrangler secret put SESSION_SECRET
   wrangler secret put BOOTSTRAP_ADMIN_USER
   wrangler secret put BOOTSTRAP_ADMIN_PASS
   ```
4. Deploy:
   ```bash
   wrangler deploy
   ```
5. Copy the deployed `*.workers.dev` URL into `data/settings.txt` (`github.apiBaseUrl`) or via `admin/settings.html` so organizers see it pre-filled on `admin/login.html`.

### 3. Local Preview & Sample Admin Login
1. Run `.\start-local.ps1` in PowerShell inside this folder (it launches the static website on `http://localhost:8080` and the local auth/data API on `http://127.0.0.1:8787`, copying `serverless/.dev.vars.example` to gitignored `serverless/.dev.vars` if needed).
2. Open `http://localhost:8080/admin/login.html` and sign in with the credentials from your gitignored `serverless/.dev.vars`.
