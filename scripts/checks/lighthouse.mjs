// Lighthouse on the built site. Usage: node scripts/checks/lighthouse.mjs [mobile|desktop] [path]
import { mkdir, writeFile } from 'node:fs/promises';
import { launch } from 'chrome-launcher';
import lighthouse, { desktopConfig } from 'lighthouse';
import { serve } from './serve.mjs';
const [form = 'mobile', path = '/'] = process.argv.slice(2);
const site = await serve();
const chrome = await launch({ chromeFlags: ['--headless=new', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const r = await lighthouse(site.url + path, { port: chrome.port, output: 'json', logLevel: 'error' }, form === 'desktop' ? desktopConfig : undefined);
  const { categories, audits } = r.lhr;
  console.log(form, path, Object.values(categories).map((c) => `${c.title} ${Math.round(c.score * 100)}`).join(' | '));
  console.log('  ', ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].map((k) => `${k} ${audits[k].displayValue}`).join(', '));
  const loaded = audits['network-requests'].details.items.map((i) => i.url);
  console.log('   3D scene loaded:', loaded.some((u) => u.includes('hero-scene')), '| still loaded:', loaded.some((u) => /hero-(dark|light)\.webp/.test(u)));
  for (const c of Object.values(categories)) for (const a of c.auditRefs) { const x = audits[a.id]; if (a.weight && x.score !== null && x.score < 0.9) console.log(`   ${c.id}: ${x.title} ${x.displayValue ?? ''}`); }
  await mkdir('.cache/lighthouse', { recursive: true });
  await writeFile(`.cache/lighthouse/${form}${path.replaceAll('/', '_')}.json`, r.report);
} finally {
  try { await chrome.kill(); } catch { /* Windows sometimes holds the temp folder */ }
  site.close();
}
