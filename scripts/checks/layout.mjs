// Every page at many widths and browser zoom levels: nothing wider than the window, nothing past the container,
// every tag in a square box. Browser zoom of 150% on a 1920px screen is a 1280px wide page at 1.5 pixel density.
import { chromium } from 'playwright';
import { projects } from '../../src/data/projects.ts';
import { serve } from './serve.mjs';

const site = await serve();
// Real scrollbars take up width, so keep them.
const launch = (px = 16) => chromium.launch({ channel: 'chrome', ignoreDefaultArgs: ['--hide-scrollbars'], args: [`--blink-settings=defaultFontSize=${px}`] });
const browsers = Object.fromEntries(await Promise.all([16, 20, 24, 32].map(async (px) => [px, await launch(px)])));
const views = [360, 768, 900, 1120, 1366, 1887, 1920, 2560].map((w) => ({ w, zoom: 1 }));
for (const w of [1366, 1920]) for (const zoom of [1.25, 1.5, 2]) views.push({ w, zoom });
for (const px of [20, 24, 32]) for (const w of [360, 1366, 1920]) views.push({ w, zoom: 1, px }); // larger browser text
const pages = ['/', ...projects.map((p) => `/projects/${p.slug}/`)];
let failed = 0;
let tags = 0;
const jobs = [...views];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (jobs.length) {
    const { w, zoom, px } = jobs.shift();
    const ctx = await browsers[px ?? 16].newContext({ viewport: { width: Math.round(w / zoom), height: Math.round(900 / zoom) }, deviceScaleFactor: zoom, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const path of pages) {
      await page.goto(site.url + path);
      await page.waitForTimeout(60);
      const r = await page.evaluate(() => {
        const cw = document.documentElement.clientWidth;
        const problems = [];
        const side = Math.max(Math.min(72, Math.max(20, innerWidth * 0.035)), (cw - 2200) / 2 + 72);
        const [left, right] = [side, cw - side];
        if (document.documentElement.scrollWidth > cw) problems.push(`page is ${document.documentElement.scrollWidth - cw}px too wide`);
        for (const e of document.querySelectorAll('main *, header *, footer *')) {
          if (!e.checkVisibility() || e.closest('.sr, .skip, [role=tablist], svg, .stage, .hero-fig .still')) continue;
          const b = e.getBoundingClientRect();
          if (!b.width) continue;
          const box = e.matches('button, a, .tags li, .metrics, .metric, .metric *, .row-actions, input, .nav, .rows, .area-grid, .people, .timeline');
          if (b.right > cw + 1 || (box && b.right > right + 1.5)) problems.push(`${e.tagName}.${e.getAttribute('class') ?? ''} "${e.textContent.trim().slice(0, 18)}" ends ${Math.round(b.right - right)}px past the container`);
          if (e.matches('.metric *') && b.right > e.closest('.metrics').getBoundingClientRect().right + 1) problems.push(`"${e.textContent}" leaves its box`);
        }
        for (const el of document.querySelectorAll('.row .metrics, .row-actions')) if (getComputedStyle(el.parentElement).gridColumnStart === 'auto' && el.checkVisibility() && Math.abs(el.getBoundingClientRect().right - right) > 1.5) problems.push(`${el.className} ends ${(el.getBoundingClientRect().right - right).toFixed(1)}px from the container edge`);
        const heights = new Set();
        const tags = [...document.querySelectorAll('.tags li')];
        for (const t of tags) { const s = getComputedStyle(t); heights.add(Math.round(t.getBoundingClientRect().height * 2) / 2); if (s.borderRadius !== '0px' || s.borderTopWidth === '0px' || s.whiteSpace !== 'nowrap' || s.cursor !== 'default') problems.push(`tag ${t.textContent} is not a square box`); }
        if (heights.size > 1) problems.push(`tag heights ${[...heights]}`);
        const want = document.querySelectorAll('.row').length || 1;
        if (document.querySelectorAll('.tags').length !== want) problems.push('a tag list is missing');
        // Lines of running text, in characters
        for (const p of document.querySelectorAll('main p')) if (p.checkVisibility() && p.textContent.length > 90) { const r = document.createRange(); r.selectNodeContents(p); const n = new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size; if (p.textContent.trim().length / n > 82) problems.push(`about ${Math.round(p.textContent.trim().length / n)} characters a line: ${p.textContent.trim().slice(0, 30)}`); }
        const h1 = document.querySelector('.hero h1');
        const text = h1 && (() => { const r = document.createRange(); r.selectNodeContents(h1); return r.getBoundingClientRect(); })();
        const wrap = document.querySelector('.nav').getBoundingClientRect();
        const fig = document.querySelector('.stage')?.getBoundingClientRect();
        if (h1 && fig && text.right > fig.left && text.bottom > fig.top) problems.push('the name touches the protein');
        return { problems: [...new Set(problems)], tags: tags.length, edges: [Math.round(wrap.left), Math.round(cw - wrap.right)] };
      });
      tags += r.tags;
      if (w === 1920 && zoom === 1 && !px && Math.max(...r.edges) > 75) r.problems.push(`content starts ${r.edges} px in`);
      if (r.problems.length) { failed++; console.log('FAIL', w, `${zoom * 100}%`, px ? `${px}px text` : '', path, r.problems.length, r.problems.slice(0, 5)); }
    }
    await ctx.close();
  }
}));
await Promise.all(Object.values(browsers).map((b) => b.close()));
site.close();
console.log(failed ? `${failed} pages failed` : `All passed: ${views.length} sizes, ${pages.length} pages, ${tags} tags`);
process.exitCode = failed ? 1 : 0;
