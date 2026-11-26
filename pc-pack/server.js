#!/usr/bin/env node
/* ============================================================================
   СменаЛАН — локальный демо-сервер.
   Один файл, без установки пакетов. Нужен только Node.js 18+.

   Что делает:
     • раздаёт приложение из папки app/ (адрес http://localhost:8787);
     • хранит базу в файле data/db.json на ЭТОМ компьютере;
     • делает ежедневные копии в data/backups/ (хранит последние 14);
     • отдаёт API, который ждёт приложение (синхронизация, датчики, файлы).

   Запуск:  node server.js            — демо с примером данных
            node server.js --clean    — чистый старт, свои сотрудники и цеха
            node server.js --reset    — стереть базу и начать заново
            node server.js --lan      — открыть для телефонов в этой Wi-Fi сети
            node server.js --port 9000 --no-open
   ============================================================================ */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

/* ---------- параметры ---------- */
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };

const ROOT = __dirname;
const APP = path.resolve(val("--app", path.join(ROOT, "app")));
const DATA = path.resolve(val("--data", path.join(ROOT, "data")));
const DB_FILE = path.join(DATA, "db.json");
const BACKUPS = path.join(DATA, "backups");
const FILES = path.join(DATA, "files");
const CLEAN = has("--clean");
const LAN = has("--lan");
const HOST = LAN ? "0.0.0.0" : "127.0.0.1";
const START_PORT = Number(val("--port", process.env.PORT || 8787));
const MAX_BODY = 40 * 1024 * 1024;
const STARTED = Date.now();

const log = (...a) => console.log(...a);
const warn = (...a) => console.warn(...a);

/* ---------- хранилище ---------- */
fs.mkdirSync(BACKUPS, { recursive: true });
fs.mkdirSync(FILES, { recursive: true });
if (has("--reset")) {
  for (const f of [DB_FILE]) { try { fs.unlinkSync(f); } catch (_) { /* нет файла */ } }
  log("База удалена: начинаем с чистого листа.");
}

let state = { version: 0, data: null };
try {
  const raw = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  if (raw && raw.data && typeof raw.version === "number") state = raw;
} catch (e) {
  if (e.code !== "ENOENT") {
    warn("Файл базы повреждён, пробуем последнюю копию…");
    try {
      const last = fs.readdirSync(BACKUPS).filter((n) => n.endsWith(".json")).sort().pop();
      if (last) { state = JSON.parse(fs.readFileSync(path.join(BACKUPS, last), "utf8")); warn("Восстановлено из", last); }
    } catch (_) { /* начнём с пустой базы */ }
  }
}

let saveTimer = null, saving = false, dirty = false;
function writeNow() {
  if (!dirty || saving) return;
  saving = true; dirty = false;
  const tmp = DB_FILE + ".tmp";
  fs.writeFile(tmp, JSON.stringify(state), (err) => {
    if (err) { warn("Не удалось сохранить базу:", err.message); saving = false; dirty = true; return; }
    fs.rename(tmp, DB_FILE, (err2) => {
      if (err2) warn("Не удалось сохранить базу:", err2.message);
      saving = false;
      if (dirty) scheduleSave();
    });
  });
}
function scheduleSave() { clearTimeout(saveTimer); dirty = true; saveTimer = setTimeout(writeNow, 250); }
function flushSync() {
  if (!state.data) return;
  try { fs.writeFileSync(DB_FILE, JSON.stringify(state)); } catch (e) { warn("Ошибка записи:", e.message); }
}

function backupNow(tag) {
  if (!state.data) return null;
  const d = new Date();
  const stamp = d.toISOString().slice(0, 10) + (tag ? "-" + String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0") : "");
  const file = path.join(BACKUPS, "db-" + stamp + ".json");
  try { fs.writeFileSync(file, JSON.stringify(state)); } catch (e) { warn("Копия не создана:", e.message); return null; }
  const all = fs.readdirSync(BACKUPS).filter((n) => /^db-.*\.json$/.test(n)).sort();
  while (all.length > 14) { try { fs.unlinkSync(path.join(BACKUPS, all.shift())); } catch (_) { /* ignore */ } }
  return path.basename(file);
}
function dailyBackup() {
  const today = "db-" + new Date().toISOString().slice(0, 10) + ".json";
  if (state.data && !fs.existsSync(path.join(BACKUPS, today))) backupNow();
}

/* ---------- утилиты HTTP ---------- */
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".map": "application/json" };

function send(res, code, body, headers) {
  const isObj = body !== null && typeof body === "object" && !Buffer.isBuffer(body);
  const payload = isObj ? JSON.stringify(body) : body;
  res.writeHead(code, Object.assign({ "Content-Type": isObj ? "application/json; charset=utf-8" : "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }, headers));
  res.end(payload);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error("too_large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
const parseJson = (s) => { try { return JSON.parse(s || "{}"); } catch (_) { return null; } };

/* Запись разрешена только со страниц самого сервера: так сторонний сайт в соседней
   вкладке не сможет подменить вашу базу через localhost. */
function sameOrigin(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch (_) { return false; }
}
function tokenOk(req, url) {
  const t = state.data && state.data.settings && state.data.settings.apiToken;
  if (!t) return true;
  return req.headers["x-api-token"] === t || url.searchParams.get("token") === t;
}

const ENDPOINTS = [
  ["GET", "/api/ping", "Проверка доступности сервера"],
  ["GET", "/api/health", "Состояние: версия БД, аптайм, копии, размер файла базы"],
  ["GET", "/api/state", "Версия базы (синхронизация)"],
  ["GET", "/api/db", "Полная база {version, data}"],
  ["POST", "/api/db", "Запись базы (синхронизация клиентов)"],
  ["GET", "/api/today", "Кто сейчас на смене + отметки за сегодня"],
  ["GET", "/api/employees", "Список сотрудников (без паролей)"],
  ["GET", "/api/punches?date=YYYY-MM-DD", "Отметки за дату"],
  ["GET", "/api/logs?limit=N", "Журнал действий"],
  ["GET", "/api/sensors/latest?name=X", "Последнее значение датчика"],
  ["POST", "/api/sensors", "Записать показание {name, value, unit} (нужен токен, если задан)"],
  ["POST", "/api/backup", "Создать резервную копию сейчас"],
  ["GET", "/api/backups", "Список резервных копий"],
  ["POST", "/api/files", "Загрузить файл {name, dataBase64} → URL"],
  ["GET", "/files/<имя>", "Скачать сохранённый файл"],
  ["GET", "/api/endpoints", "Этот список"]
];

const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const todayKey = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const publicUser = (u) => { const { password, ...rest } = u; return rest; };

/* ---------- API ---------- */
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  const db = state.data;

  if (m === "GET" && p === "/api/ping") return send(res, 200, { ok: true, t: Date.now() });
  if (m === "GET" && p === "/api/health") {
    let size = 0, bk = 0;
    try { size = fs.statSync(DB_FILE).size; } catch (_) { /* ещё не записан */ }
    try { bk = fs.readdirSync(BACKUPS).filter((n) => n.endsWith(".json")).length; } catch (_) { /* ignore */ }
    return send(res, 200, { ok: true, version: state.version, uptime: Math.round((Date.now() - STARTED) / 1000), backups: bk, dbBytes: size, engine: "json-file", mode: CLEAN ? "clean" : "demo", host: HOST });
  }
  if (m === "GET" && p === "/api/state") return send(res, 200, { version: state.version });
  if (m === "GET" && p === "/api/db") return send(res, 200, { version: state.version, data: state.data });
  if (m === "GET" && p === "/api/endpoints") return send(res, 200, ENDPOINTS.map(([method, path_, desc]) => ({ method, path: path_, desc })));

  if (m === "POST" && p === "/api/db") {
    if (!sameOrigin(req)) return send(res, 403, { ok: false, error: "origin" });
    let raw;
    try { raw = await readBody(req); } catch (_) { return send(res, 413, { ok: false, error: "too_large" }); }
    const body = parseJson(raw);
    if (!body || !body.data || typeof body.data !== "object" || body.data.v !== 7 || !Array.isArray(body.data.users)) return send(res, 400, { ok: false, error: "bad_data" });
    state = { version: Math.max(state.version + 1, Number(body.version) || 0), data: body.data };
    scheduleSave();
    return send(res, 200, { ok: true, version: state.version });
  }

  if (m === "GET" && p === "/api/today") {
    if (!db) return send(res, 200, { date: todayKey(), onShift: [], punches: [] });
    const date = todayKey();
    const byId = new Map(db.users.map((u) => [u.id, u]));
    const punches = db.punches.filter((x) => x.date === date).map((x) => ({ ...x, name: (byId.get(x.userId) || {}).name || x.userId }));
    const onShift = db.punches.filter((x) => x.tout === null).map((x) => ({ userId: x.userId, name: (byId.get(x.userId) || {}).name || x.userId, since: x.tin, minutes: Math.max(0, nowMin() - x.tin) }));
    return send(res, 200, { date, onShift, punches });
  }
  if (m === "GET" && p === "/api/employees") return send(res, 200, db ? db.users.filter((u) => u.active).map(publicUser) : []);
  if (m === "GET" && p === "/api/punches") {
    const date = url.searchParams.get("date") || todayKey();
    return send(res, 200, db ? db.punches.filter((x) => x.date === date) : []);
  }
  if (m === "GET" && p === "/api/logs") {
    const n = Math.min(500, Number(url.searchParams.get("limit")) || 50);
    return send(res, 200, db && Array.isArray(db.audit) ? db.audit.slice(0, n) : []);
  }
  if (m === "GET" && p === "/api/sensors/latest") {
    const name = url.searchParams.get("name");
    const row = db && Array.isArray(db.sensors) ? db.sensors.find((s) => !name || s.name === name) : null;
    return send(res, row ? 200 : 404, row || { ok: false, error: "not_found" });
  }
  if (m === "POST" && p === "/api/sensors") {
    if (!sameOrigin(req) || !tokenOk(req, url)) return send(res, 401, { ok: false, error: "token" });
    if (!db) return send(res, 409, { ok: false, error: "no_db" });
    let raw; try { raw = await readBody(req); } catch (_) { return send(res, 413, { ok: false }); }
    const b = parseJson(raw);
    if (!b || !b.name || typeof b.value !== "number") return send(res, 400, { ok: false, error: "fields" });
    if (!Array.isArray(db.sensors)) db.sensors = [];
    db.sensors.unshift({ id: "se-" + Date.now().toString(36), name: String(b.name).slice(0, 60), value: b.value, unit: String(b.unit || "").slice(0, 12), ts: new Date().toISOString() });
    db.sensors = db.sensors.slice(0, 2000);
    state.version++; scheduleSave();
    return send(res, 200, { ok: true });
  }
  if (m === "POST" && p === "/api/backup") {
    if (!sameOrigin(req) || !tokenOk(req, url)) return send(res, 401, { ok: false, error: "token" });
    const name = backupNow("manual");
    return send(res, name ? 200 : 500, { ok: !!name, file: name });
  }
  if (m === "GET" && p === "/api/backups") {
    const list = fs.readdirSync(BACKUPS).filter((n) => n.endsWith(".json")).sort().reverse().map((n) => ({ name: n, bytes: fs.statSync(path.join(BACKUPS, n)).size }));
    return send(res, 200, list);
  }
  if (m === "POST" && p === "/api/files") {
    if (!sameOrigin(req)) return send(res, 403, { ok: false });
    let raw; try { raw = await readBody(req); } catch (_) { return send(res, 413, { ok: false }); }
    const b = parseJson(raw);
    if (!b || !b.dataBase64) return send(res, 400, { ok: false, error: "fields" });
    const safe = String(b.name || "file").replace(/[^\w.\-а-яА-ЯёЁ]+/g, "_").slice(-80);
    const name = Date.now().toString(36) + "-" + safe;
    try { fs.writeFileSync(path.join(FILES, name), Buffer.from(String(b.dataBase64), "base64")); } catch (e) { return send(res, 500, { ok: false }); }
    return send(res, 200, { ok: true, url: "/files/" + encodeURIComponent(name) });
  }
  return send(res, 404, { ok: false, error: "not_found" });
}

/* ---------- статика ---------- */
function serveFile(res, file, req) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, "Не найдено");
    const ext = path.extname(file).toLowerCase();
    const headers = { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": /\.(html|js|webmanifest|css)$/.test(ext) || file.endsWith("sw.js") ? "no-cache" : "public, max-age=3600", "X-Content-Type-Options": "nosniff" };
    if (path.basename(file) === "sw.js") headers["Service-Worker-Allowed"] = "/";
    /* «Чистый старт»: сообщаем приложению, что демо-данные подставлять не нужно */
    if (CLEAN && path.basename(file) === "demo-seed.js") {
      return fs.readFile(file, (e, buf) => { if (e) return send(res, 500, "Ошибка"); send(res, 200, Buffer.concat([Buffer.from("window.__smenalanCleanStart=true;\n"), buf]), headers); });
    }
    headers["Content-Length"] = st.size;
    res.writeHead(200, headers);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}
function inside(dir, target) { const r = path.relative(dir, target); return r && !r.startsWith("..") && !path.isAbsolute(r); }

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://" + (req.headers.host || "localhost"));
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch (_) { return send(res, 400, "Некорректный адрес"); }

    if (pathname.startsWith("/api/")) { url.pathname = pathname; return await api(req, res, url); }
    if (pathname.startsWith("/files/")) {
      const f = path.join(FILES, pathname.slice(7));
      return inside(FILES, f) ? serveFile(res, f, req) : send(res, 403, "Нет доступа");
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Метод не поддерживается");
    let file = path.join(APP, pathname);
    if (pathname.endsWith("/")) file = path.join(file, "index.html");
    if (!inside(APP, file) && file !== APP) return send(res, 403, "Нет доступа");
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    return serveFile(res, file, req);
  } catch (e) {
    warn("Ошибка запроса:", e.message);
    if (!res.headersSent) send(res, 500, { ok: false, error: "server" });
  }
});

/* ---------- запуск ---------- */
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === "IPv4" && !a.internal) out.push(a.address);
  return out;
}
function openBrowser(u) {
  if (has("--no-open")) return;
  try {
    const cmd = process.platform === "win32" ? ["cmd", ["/c", "start", "", u]] : process.platform === "darwin" ? ["open", [u]] : ["xdg-open", [u]];
    spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  } catch (_) { /* браузер откроете сами */ }
}
function listen(port, tries) {
  server.once("error", (e) => {
    if (e.code === "EADDRINUSE" && tries > 0) return listen(port + 1, tries - 1);
    warn("Не удалось запустить сервер:", e.message); process.exit(1);
  });
  server.listen(port, HOST, () => {
    const url = "http://localhost:" + port + "/";
    log("");
    log("  СменаЛАН запущен ✔  " + (CLEAN ? "(чистый старт: своя компания)" : "(демо с примером данных)"));
    log("  Откройте в браузере:  " + url);
    if (LAN) {
      log("  Для телефонов в этой Wi-Fi сети:");
      lanAddresses().forEach((ip) => log("      http://" + ip + ":" + port + "/"));
      log("  ВНИМАНИЕ: в этом режиме доступ есть у всех устройств в вашей сети. Смените пароли по умолчанию.");
    } else {
      log("  Доступ только с этого компьютера.");
    }
    log("  База данных:          " + DB_FILE);
    log("  Резервные копии:      " + BACKUPS);
    log("  Остановить сервер:    Ctrl+C (или закройте это окно)");
    log("");
    dailyBackup();
    setInterval(dailyBackup, 60 * 60 * 1000).unref();
    openBrowser(url);
  });
}
function shutdown() { flushSync(); process.exit(0); }
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("exit", () => { if (dirty) flushSync(); });

if (!fs.existsSync(APP)) { warn("Не найдена папка приложения: " + APP); process.exit(1); }
listen(START_PORT, 10);
