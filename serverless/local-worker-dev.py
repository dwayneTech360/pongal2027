"""Local development emulator for serverless/cloudflare-worker.js.

Reads credentials strictly from gitignored serverless/.dev.vars and persists
validated TXT updates + automatic pre-save backups directly into data/*.txt.
Uses Python standard library only (no Node.js, no Express, no third-party deps).
"""

import base64
import datetime
import hashlib
import hmac
import json
import os
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
DEV_VARS_PATH = os.path.join(BASE_DIR, "serverless", ".dev.vars")
LOCAL_ACCOUNTS_PATH = os.path.join(BASE_DIR, "serverless", ".local_accounts.json")

ALLOWED_FILES = {
    "categories.txt",
    "games.txt",
    "participants.txt",
    "teams.txt",
    "winners.txt",
    "events.txt",
    "pot-locations.txt",
    "settings.txt",
    "backups.txt",
}


def load_dev_vars():
    env = {}
    if os.path.exists(DEV_VARS_PATH):
        with open(DEV_VARS_PATH, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip()
    return env


def hash_password(password, salt_hex=None):
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 100000)
    return f"{salt.hex()}:{dk.hex()}"


def verify_password(password, stored):
    if ":" not in stored:
        return False
    salt_hex, expected_hex = stored.split(":", 1)
    computed = hash_password(password, salt_hex)
    return hmac.compare_digest(computed, f"{salt_hex}:{expected_hex}")


def get_accounts(env):
    if os.path.exists(LOCAL_ACCOUNTS_PATH):
        with open(LOCAL_ACCOUNTS_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    user = env.get("BOOTSTRAP_ADMIN_USER")
    pwd = env.get("BOOTSTRAP_ADMIN_PASS")
    if user and pwd:
        accounts = {
            user: {
                "username": user,
                "role": "admin",
                "passwordHash": hash_password(pwd),
            }
        }
        with open(LOCAL_ACCOUNTS_PATH, "w", encoding="utf-8") as f:
            json.dump(accounts, f, indent=2)
        return accounts
    return {}


def save_accounts(accounts):
    with open(LOCAL_ACCOUNTS_PATH, "w", encoding="utf-8") as f:
        json.dump(accounts, f, indent=2)


def sign_token(payload, secret):
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.b64encode(raw).decode("ascii")
    sig = hmac.new(secret.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).digest()
    return f"{b64}.{base64.b64encode(sig).decode('ascii')}"


def verify_token(token, secret):
    if "." not in token:
        return None
    b64, sig_b64 = token.split(".", 1)
    expected = hmac.new(secret.encode("utf-8"), b64.encode("ascii"), hashlib.sha256).digest()
    try:
        actual = base64.b64decode(sig_b64)
    except Exception:
        return None
    if not hmac.compare_digest(expected, actual):
        return None
    payload = json.loads(base64.b64decode(b64).decode("utf-8"))
    if payload.get("exp", 0) < int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000):
        return None
    return payload


def read_local_txt(filename):
    path = os.path.join(DATA_DIR, filename)
    with open(path, "rb") as f:
        raw = f.read()
    sha = hashlib.sha256(raw).hexdigest()
    return {"sha": sha, "data": json.loads(raw.decode("utf-8"))}


def write_local_txt(filename, obj):
    path = os.path.join(DATA_DIR, filename)
    text = json.dumps(obj, indent=2, ensure_ascii=False) + "\n"
    raw = text.encode("utf-8")
    with open(path, "wb") as f:
        f.write(raw)
    return hashlib.sha256(raw).hexdigest()


class WorkerHandler(BaseHTTPRequestHandler):
    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def _read_body_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def _auth_user(self, env):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth[7:].strip()
        secret = env.get("SESSION_SECRET", "dev-secret")
        return verify_token(token, secret)

    def do_GET(self):
        env = load_dev_vars()
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)

        if parsed.path == "/api/public/file":
            filename = (qs.get("file") or [""])[0]
            if filename not in ALLOWED_FILES or filename == "backups.txt":
                return self._send_json(400, {"error": "File not allowed."})
            return self._send_json(200, {"data": read_local_txt(filename)["data"]})

        user = self._auth_user(env)
        if not user:
            return self._send_json(401, {"error": "Unauthorized or expired session."})

        if parsed.path == "/api/auth/accounts":
            accounts = get_accounts(env)
            return self._send_json(
                200,
                {"accounts": [{"username": u["username"], "role": u.get("role", "admin")} for u in accounts.values()]},
            )

        if parsed.path == "/api/github/file":
            filename = (qs.get("file") or [""])[0]
            if filename not in ALLOWED_FILES:
                return self._send_json(400, {"error": "Invalid data filename."})
            return self._send_json(200, read_local_txt(filename))

        return self._send_json(404, {"error": "Not found"})

    def do_POST(self):
        env = load_dev_vars()
        parsed = urlparse(self.path)

        if parsed.path == "/api/auth/login":
            body = self._read_body_json()
            username = str(body.get("username", "")).strip()
            password = str(body.get("password", ""))
            accounts = get_accounts(env)
            acct = accounts.get(username)
            if not acct or not verify_password(password, acct.get("passwordHash", "")):
                return self._send_json(401, {"error": "Invalid username or password."})
            now_ms = int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)
            exp = now_ms + 8 * 60 * 60 * 1000
            token = sign_token(
                {"username": acct["username"], "role": acct.get("role", "admin"), "exp": exp},
                env.get("SESSION_SECRET", "dev-secret"),
            )
            return self._send_json(
                200,
                {
                    "token": token,
                    "expiresAt": exp,
                    "user": {"username": acct["username"], "role": acct.get("role", "admin")},
                },
            )

        user = self._auth_user(env)
        if not user:
            return self._send_json(401, {"error": "Unauthorized."})

        if parsed.path == "/api/auth/accounts":
            body = self._read_body_json()
            uname = str(body.get("username", "")).strip()
            pwd = str(body.get("password", ""))
            role = str(body.get("role", "admin"))
            if not uname or len(pwd) < 8:
                return self._send_json(400, {"error": "Username and password (min 8 chars) required."})
            accounts = get_accounts(env)
            accounts[uname] = {"username": uname, "role": role, "passwordHash": hash_password(pwd)}
            save_accounts(accounts)
            return self._send_json(200, {"ok": True})

        return self._send_json(404, {"error": "Not found"})

    def do_PUT(self):
        env = load_dev_vars()
        parsed = urlparse(self.path)
        user = self._auth_user(env)
        if not user:
            return self._send_json(401, {"error": "Unauthorized or expired session."})

        if parsed.path == "/api/github/file":
            body = self._read_body_json()
            filename = body.get("file")
            expected_sha = body.get("expectedSha")
            content = body.get("content")
            if filename not in ALLOWED_FILES:
                return self._send_json(400, {"error": "Invalid data filename."})
            if not isinstance(content, dict):
                return self._send_json(400, {"error": "Content must be a JSON object."})

            current = read_local_txt(filename)
            if expected_sha and current["sha"] != expected_sha:
                return self._send_json(409, {"error": "Conflict: file changed concurrently. Refresh and retry."})

            if body.get("createBackup", True) and filename != "backups.txt":
                try:
                    bak = read_local_txt("backups.txt")["data"]
                except Exception:
                    bak = {"backups": []}
                entry = {
                    "id": f"bak_{int(datetime.datetime.now(datetime.timezone.utc).timestamp())}",
                    "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z"),
                    "file": filename,
                    "key": filename.replace(".txt", ""),
                    "reason": body.get("reason") or "auto_before_save",
                    "actor": user["username"],
                    "previousSha": current["sha"],
                    "data": current["data"],
                }
                bak["backups"] = [entry] + bak.get("backups", [])[:19]
                write_local_txt("backups.txt", bak)

            new_sha = write_local_txt(filename, content)
            return self._send_json(200, {"ok": True, "sha": new_sha})

        return self._send_json(404, {"error": "Not found"})

    def do_DELETE(self):
        env = load_dev_vars()
        parsed = urlparse(self.path)
        user = self._auth_user(env)
        if not user:
            return self._send_json(401, {"error": "Unauthorized."})

        if parsed.path == "/api/auth/accounts":
            qs = parse_qs(parsed.query)
            target = (qs.get("username") or [""])[0]
            accounts = get_accounts(env)
            accounts.pop(target, None)
            save_accounts(accounts)
            return self._send_json(200, {"ok": True})

        return self._send_json(404, {"error": "Not found"})


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 8787), WorkerHandler)
    print("Pongal local dev API listening on http://127.0.0.1:8787")
    server.serve_forever()
