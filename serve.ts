// Lumen Drift — tiny local playtest server.
// Serves the game/ directory beside this file over plain HTTP. No
// dependencies beyond the Node standard library.

import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 8080;
const GAME_DIR = resolve(join(fileURLToPath(new URL('.', import.meta.url)), 'game'));

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

function contentType(path: string): string {
  return TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream';
}

const server = http.createServer((req, res) => {
  const rawPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const wanted = rawPath === '/' ? 'index.html' : rawPath.replace(/^\/+/, '');
  const resolved = resolve(join(GAME_DIR, normalize(wanted)));

  // Refuse anything that climbs out of the game directory.
  if (resolved !== GAME_DIR && !resolved.startsWith(GAME_DIR + sep)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden\n');
    return;
  }

  if (!existsSync(resolved) || !statSync(resolved).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found\n');
    return;
  }

  res.writeHead(200, { 'content-type': contentType(resolved) });
  createReadStream(resolved).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Lumen Drift is live at http://localhost:${PORT}/`);
});
