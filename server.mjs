// Local dev server for the 3D Atrium portfolio — replaces python3 serve.py.
// Zero dependencies, Node 20+:  node server.mjs [port]   (default 8779, binds 127.0.0.1)
//
// Behaviour parity with the old serve.py:
//   - SPA fallback: extensionless paths that do not exist on disk are served index.html (200)
//   - no-store cache headers during development
//   - 127.0.0.1 only (never reachable from outside this machine)
// Plus what a static media portfolio actually needs:
//   - HTTP Range / 206 support so <video> seeking and GLB streaming work
//   - correct MIME types (.glb, .bin, .webm, .woff2, .points.bin …)
//   - path traversal protection and directory-listing suppression (404 for directories)
//   - HEAD support

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2]) || 8779;
const HOST = "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ico": "image/x-icon",
};

// Resolve a URL path to an absolute file inside ROOT, or null if it escapes the root.
function resolveSafe(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const joined = path.join(ROOT, decoded);
  const resolved = path.normalize(joined);
  // Normalization removes ".." segments — reject anything that would leave ROOT.
  if (resolved !== ROOT && !resolved.startsWith(ROOT + path.sep)) return null;
  return resolved;
}

function hasExtension(p) {
  const base = path.basename(p);
  return base.includes(".") && !base.startsWith(".");
}

function send(res, status, headers, body, headOnly) {
  res.writeHead(status, headers);
  if (headOnly || body === null) return res.end();
  if (Buffer.isBuffer(body) || typeof body === "string") return res.end(body);
  body.pipe(res);
}

function sendError(res, status, headOnly) {
  send(res, status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }, `${status} ${http.STATUS_CODES[status]}\n`, headOnly);
}

// Parse a single "bytes=start-end" range. Returns { start, end } or null (ignore range).
function parseRange(header, size) {
  if (!header || !header.startsWith("bytes=")) return null;
  const range = header.slice(6).trim();
  const idx = range.indexOf(",");
  if (idx !== -1) return null; // multi-range not supported: ignore, serve full body
  const [rawStart, rawEnd] = range.split("-");
  let start;
  let end;
  if (rawStart === "") {
    if (rawEnd === undefined || rawEnd === "") return null;
    const suffixLength = Number(rawEnd);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(rawStart);
    if (!Number.isInteger(start) || start < 0 || start >= size) return null;
    end = rawEnd === undefined || rawEnd === "" ? size - 1 : Number(rawEnd);
    if (!Number.isInteger(end) || end < start) return null;
    if (end >= size) end = size - 1;
  }
  return { start, end };
}

const server = http.createServer((req, res) => {
  const headOnly = req.method === "HEAD";
  if (req.method !== "GET" && req.method !== "HEAD") {
    return sendError(res, 405, headOnly);
  }

  const filePath = resolveSafe(req.url.split("?")[0]);
  if (filePath === null) return sendError(res, 404, headOnly);

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    stat = null;
  }

  let target = filePath;
  if (!stat || stat.isDirectory()) {
    // SPA fallback: extensionless paths that do not exist on disk are served index.html.
    // Existing directories serve their index.html if present, otherwise 404 (no listings).
    let candidate;
    if (stat && stat.isDirectory()) {
      const indexInDir = path.join(target, "index.html");
      if (fs.existsSync(indexInDir)) candidate = indexInDir;
    } else if (!hasExtension(filePath)) {
      candidate = path.join(ROOT, "index.html");
    }
    if (!candidate) return sendError(res, 404, headOnly);
    try {
      stat = fs.statSync(candidate);
      if (stat.isDirectory()) return sendError(res, 404, headOnly);
    } catch {
      return sendError(res, 404, headOnly);
    }
    target = candidate;
  }

  const ext = path.extname(target).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const baseHeaders = {
    "Content-Type": type,
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };

  if (ext === ".html" || path.basename(target) === "index.html") {
    baseHeaders["Cache-Control"] = "no-store, no-cache, must-revalidate";
  }

  const range = parseRange(req.headers.range, stat.size);
  if (range) {
    const length = range.end - range.start + 1;
    let stream;
    try {
      stream = fs.createReadStream(target, { start: range.start, end: range.end });
    } catch {
      return sendError(res, 500, headOnly);
    }
    return send(res, 206, {
      ...baseHeaders,
      "Content-Range": `bytes ${range.start}-${range.end}/${stat.size}`,
      "Content-Length": length,
    }, stream, headOnly);
  }

  let stream;
  try {
    stream = fs.createReadStream(target);
  } catch {
    return sendError(res, 500, headOnly);
  }
  return send(res, 200, { ...baseHeaders, "Content-Length": stat.size }, stream, headOnly);
});

server.listen(PORT, HOST, () => {
  console.log(`serving ${ROOT} at http://${HOST}:${PORT}/ (Ctrl+C to stop)`);
});

server.on("clientError", (err, socket) => {
  if (socket.writable) socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
});