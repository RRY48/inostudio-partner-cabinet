"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

// Логин и пароль для входа. Рекомендуется переопределять через переменные окружения.
const AUTH_USER = process.env.AUTH_USER || "RRY";

// Пароль не хранится в репозитории: задайте AUTH_PASSWORD в окружении.
// Если переменная не задана, при запуске генерируется временный пароль и выводится в консоль.
function resolvePassword() {
  if (process.env.AUTH_PASSWORD) return process.env.AUTH_PASSWORD;
  const generated = crypto.randomBytes(9).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
  console.log("AUTH_PASSWORD не задан — сгенерирован временный пароль: " + generated);
  return generated;
}
const AUTH_PASSWORD = resolvePassword();

const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.jsonl");

const SESSION_TTL = 1000 * 60 * 60 * 8; // 8 часов
const sessions = new Map();

const LOGIN_PATH = "/login";
const LOGOUT_PATH = "/logout";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie || "";
  header.split(";").forEach(function (pair) {
    const idx = pair.indexOf("=");
    if (idx === -1) return;
    const key = pair.slice(0, idx).trim();
    let value = pair.slice(idx + 1).trim();
    try { value = decodeURIComponent(value); } catch (e) { /* ignore */ }
    out[key] = value;
  });
  return out;
}

function getSession(req) {
  const sid = parseCookies(req).sid;
  if (!sid) return null;
  const session = sessions.get(sid);
  if (!session) return null;
  if (Date.now() > session.expires) {
    sessions.delete(sid);
    return null;
  }
  return session;
}

function createSession() {
  const sid = crypto.randomBytes(32).toString("hex");
  sessions.set(sid, { expires: Date.now() + SESSION_TTL });
  return sid;
}

function destroySession(req) {
  const sid = parseCookies(req).sid;
  if (sid) sessions.delete(sid);
}

function send(res, status, headers, body) {
  res.writeHead(status, headers);
  res.end(body);
}

function redirect(res, location, extraHeaders) {
  res.writeHead(302, Object.assign({ Location: location }, extraHeaders || {}));
  res.end();
}

function sendJSON(res, status, obj) {
  send(res, status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  }, JSON.stringify(obj));
}

function serveStaticFile(filePath, res) {
  fs.stat(filePath, function (err, st) {
    if (err || !st.isFile()) {
      send(res, 404, { "Content-Type": "text/plain; charset=utf-8" }, "Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch (e) {
    send(res, 400, { "Content-Type": "text/plain; charset=utf-8" }, "Bad request");
    return;
  }
  if (urlPath === "/") urlPath = "/index.html";

  const safe = path.normalize(urlPath).replace(/^([/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safe);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    send(res, 403, { "Content-Type": "text/plain; charset=utf-8" }, "Forbidden");
    return;
  }
  serveStaticFile(filePath, res);
}

function readBody(req, limit) {
  return new Promise(function (resolve, reject) {
    let data = "";
    let size = 0;
    const max = limit || 200 * 1024;
    req.on("data", function (chunk) {
      size += chunk.length;
      if (size > max) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      data += chunk;
    });
    req.on("end", function () { resolve(data); });
    req.on("error", reject);
  });
}

const server = http.createServer(async function (req, res) {
  try {
    const method = req.method || "GET";
    const urlPath = (req.url || "/").split("?")[0];

    // --- Публичный маршрут входа ---
    if (urlPath === LOGIN_PATH) {
      if (method === "POST") {
        const body = await readBody(req);
        const params = new URLSearchParams(body);
        const username = params.get("username") || "";
        const password = params.get("password") || "";
        if (safeEqual(username, AUTH_USER) && safeEqual(password, AUTH_PASSWORD)) {
          const sid = createSession();
          redirect(res, "/", {
            "Set-Cookie": "sid=" + sid + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + (SESSION_TTL / 1000)
          });
        } else {
          redirect(res, "/login?error=1");
        }
        return;
      }
      if (getSession(req)) {
        redirect(res, "/");
        return;
      }
      serveStaticFile(path.join(PUBLIC_DIR, "login.html"), res);
      return;
    }

    // --- Выход ---
    if (urlPath === LOGOUT_PATH) {
      destroySession(req);
      redirect(res, LOGIN_PATH, {
        "Set-Cookie": "sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
      });
      return;
    }

    // --- Иконка доступна без авторизации ---
    if (urlPath === "/favicon.svg") {
      serveStaticFile(path.join(PUBLIC_DIR, "favicon.svg"), res);
      return;
    }

    // --- Проверка авторизации ---
    if (!getSession(req)) {
      if (urlPath.startsWith("/api/")) {
        sendJSON(res, 401, { ok: false, error: "unauthorized" });
        return;
      }
      redirect(res, LOGIN_PATH);
      return;
    }

    // --- Приём заявки ---
    if (method === "POST" && urlPath === "/api/lead") {
      const raw = await readBody(req);
      let lead;
      try {
        lead = JSON.parse(raw || "{}");
      } catch (e) {
        sendJSON(res, 400, { ok: false, error: "bad_json" });
        return;
      }
      const name = String(lead.name || "").trim().slice(0, 120);
      const company = String(lead.company || "").trim().slice(0, 200);
      const email = String(lead.email || "").trim().slice(0, 200);
      const phone = String(lead.phone || "").trim().slice(0, 60);
      const message = String(lead.message || "").trim().slice(0, 4000);

      if (!name || !company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJSON(res, 400, { ok: false, error: "validation" });
        return;
      }

      fs.mkdirSync(DATA_DIR, { recursive: true });
      const record = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        name: name,
        company: company,
        email: email,
        phone: phone,
        message: message
      };
      fs.appendFileSync(LEADS_FILE, JSON.stringify(record) + "\n", "utf8");
      sendJSON(res, 200, { ok: true });
      return;
    }

    // --- Статика для авторизованных ---
    if (method === "GET" || method === "HEAD") {
      serveStatic(req, res);
      return;
    }

    send(res, 405, { "Content-Type": "text/plain; charset=utf-8" }, "Method not allowed");
  } catch (err) {
    console.error(err);
    try {
      send(res, 500, { "Content-Type": "text/plain; charset=utf-8" }, "Internal error");
    } catch (e) { /* ignore */ }
  }
});

fs.mkdirSync(DATA_DIR, { recursive: true });

server.listen(PORT, HOST, function () {
  console.log("Сервер запущен: http://localhost:" + PORT);
  console.log("Логин: " + AUTH_USER);
  console.log("Пароль: значение AUTH_PASSWORD (или значение по умолчанию в server.js)");
});
