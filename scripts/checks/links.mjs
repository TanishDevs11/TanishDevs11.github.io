// Opens every external link in the build once.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const urls = new Set();
for (const f of (await readdir(dist, { recursive: true })).filter((x) => x.endsWith('.html')))
  for (const m of (await readFile(dist + f, 'utf8')).matchAll(/<a[^>]+href="(https?:[^"]+)"/g)) urls.add(m[1].replaceAll('&amp;', '&'));
const results = await Promise.all([...urls].map(async (u) => {
  try {
    const r = await fetch(u, { headers: { 'user-agent': 'link-checker/1.0' }, signal: AbortSignal.timeout(20000) });
    return [r.status, u, r.url === u ? '' : `-> ${r.url}`];
  } catch (e) { return ['ERR', u, e.cause?.code ?? e.message]; }
}));
results.sort((a, b) => String(b[0]).localeCompare(String(a[0]))).forEach((r) => console.log(...r));
