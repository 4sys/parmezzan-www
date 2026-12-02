#!/usr/bin/env node
"use strict";
// Prosty lokalny serwer plików dla dist/. NIE emuluje reguł Azure Static Web Apps
// (przekierowania, nagłówki, staticwebapp.config.json) - służy tylko do podglądu.
const fs = require("fs");
const http = require("http");
const path = require("path");

const DIST = path.join(__dirname, "..", "dist");
const PORT = Number(process.env.PORT) || 8080;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".yml": "text/yaml; charset=utf-8",
  ".yaml": "text/yaml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".m3u8": "application/vnd.apple.mpegurl",
  ".ts": "video/mp2t",
  ".txt": "text/plain; charset=utf-8",
};

function resolvePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const full = path.resolve(DIST, "." + decoded);
  if (full !== DIST && !full.startsWith(DIST + path.sep)) return null;
  return full;
}

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
}

function handler(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");
  let file = resolvePath(pathname);
  if (!file) return send(res, 400, "400 Bad Request");
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
    const data = fs.readFileSync(file);
    send(res, 200, data, type);
  } catch {
    send(res, 404, "404 Not Found");
  }
}

if (!fs.existsSync(DIST)) {
  console.error("Brak katalogu dist/ - uruchom najpierw: npm run build");
  process.exit(1);
}

http.createServer(handler).listen(PORT, "127.0.0.1", () => {
  console.log(`Serwuję dist/ na http://127.0.0.1:${PORT}/ (Ctrl+C kończy)`);
});
process.on("SIGINT", () => process.exit(0));
