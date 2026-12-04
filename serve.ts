// Lumen Drift — a tiny static server for local playtesting.
// Serves the game/ directory beside this file on port 8080. Standard
// library only, no dependencies. Run: node serve.ts

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 8080;
const GAME_DIR = resolve(dirname(fileURLToPath(import.meta.url)), 'game');

// Content types the game needs; anything else downloads as a blob.
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = http.createServer(async (req, res) => {
  // Only GET and HEAD make sense for a static file server.
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('405 — method not allowed\n');
    return;
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    const filePath = resolve(join(GAME_DIR, normalize(path)));

    // Refuse any path that climbs out of the game directory.
    if (filePath !== GAME_DIR && !filePath.startsWith(GAME_DIR + '/')) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('403 — outside the game directory\n');
      return;
    }

    const body = await readFile(filePath);
    const type = CONTENT_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 — not found\n');
      return;
    }
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('500 — server error\n');
  }
});

server.listen(PORT, () => {
  console.log(`Lumen Drift playing at http://localhost:${PORT}/`);
});
