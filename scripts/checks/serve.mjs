// Tiny static server for dist/, with gzip, close to how GitHub Pages serves it.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.pdf': 'application/pdf' };

export async function serve() {
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    let status = 200;
    let body;
    let ext = extname(path);
    try { body = await readFile(join(dist, normalize(path))); } catch { status = 404; ext = '.html'; body = await readFile(join(dist, '404.html')); }
    const headers = { 'content-type': types[ext] ?? 'application/octet-stream', 'cache-control': 'max-age=600' };
    if (/html|js|css|svg|xml|txt/.test(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) { body = gzipSync(body); headers['content-encoding'] = 'gzip'; }
    res.writeHead(status, headers).end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
