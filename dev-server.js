const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const PORT = Number(process.env.PORT) || 5500;
const ROOT = __dirname;

// Load local config.js into process.env for /api handlers if not already set
const configPath = path.join(ROOT, "config.js");
if (fs.existsSync(configPath)) {
  try {
    const ctx = vm.createContext({});
    vm.runInContext(fs.readFileSync(configPath, "utf8") + "\nthis.__CFG = typeof CONFIG !== 'undefined' ? CONFIG : {};", ctx);
    const cfg = ctx.__CFG || {};
    if (!process.env.GROQ_KEY && cfg.groqKey) process.env.GROQ_KEY = cfg.groqKey;
    if (!process.env.SPOTIFY_CLIENT_ID && cfg.spotifyClientId) process.env.SPOTIFY_CLIENT_ID = cfg.spotifyClientId;
    if (!process.env.SPOTIFY_CLIENT_SECRET && cfg.spotifyClientSecret) process.env.SPOTIFY_CLIENT_SECRET = cfg.spotifyClientSecret;
  } catch (err) {
    console.warn("Could not load config.js:", err.message);
  }
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function wrapRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    if (!res.headersSent) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
    }
    res.end(JSON.stringify(obj));
  };
  return res;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error("Request body too large"));
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  const wrappedRes = wrapRes(res);

  if (urlPath === "/api/spotify-token") {
    const handler = require("./api/spotify-token.js");
    return handler(req, wrappedRes);
  }

  if (urlPath === "/api/music-meta") {
    const handler = require("./api/music-meta.js");
    return handler(req, wrappedRes);
  }

  if (urlPath === "/api/groq") {
    try {
      req.body = await readJsonBody(req);
    } catch (err) {
      return wrappedRes.status(400).json({ error: err.message });
    }
    const handler = require("./api/groq.js");
    return handler(req, wrappedRes);
  }

  const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT, relPath);

  if (!filePath.startsWith(ROOT)) {
    wrappedRes.statusCode = 403;
    return wrappedRes.end("Forbidden");
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      wrappedRes.statusCode = 404;
      return wrappedRes.end("Not Found");
    }
    const ext = path.extname(filePath).toLowerCase();
    wrappedRes.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
    wrappedRes.setHeader("Cache-Control", "no-store");
    wrappedRes.end(content);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("ZYNK dev server running:");
  console.log("  Local:   http://localhost:" + PORT);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        console.log("  Network: http://" + net.address + ":" + PORT);
      }
    }
  }
});
