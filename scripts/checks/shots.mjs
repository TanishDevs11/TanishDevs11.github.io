// Screenshots of the main page and one project page: three widths, two themes. Also checks layout.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const out = process.argv[2] ?? '.cache/shots';
await mkdir(out, { recursive: true });
const site = await serve();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let bad = 0;
const jobs = [];
for (const theme of ['green', 'black']) for (const width of [360, 768, 1366, 1920, 2560]) for (const [name, path] of [['home', '/'], ['project', '/projects/hnsc-rna-seq/']]) jobs.push({ theme, width, name, path });
const run = async ({ theme, width, name, path }) => {
  const ctx = await browser.newContext({ viewport: { width, height: { 360: 740, 768: 1024, 1366: 768, 1920: 1080, 2560: 1440 }[width] }, colorScheme: 'light', isMobile: width < 700, hasTouch: width < 700 });
  await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(site.url + path, { waitUntil: 'networkidle' });
  if (name === 'home') await page.waitForTimeout(4600); // let the docking finish
  const info = await page.evaluate(() => {
    const small = [...document.querySelectorAll('a, button, input, summary, [role=tab]')].filter((el) => {
      if (!el.checkVisibility() || el.closest('dialog, .skip, details:not([open]) > :not(summary)')) return false;
      const r = el.getBoundingClientRect();
      const inline = getComputedStyle(el).display === 'inline';
      return r.width && !inline && (r.height < 43.5 || r.width < 43.5);
    }).map((el) => `${el.textContent.trim().slice(0, 30) || el.className} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
    const wide = [...document.querySelectorAll('body *')].filter((el) => el.checkVisibility() && el.getBoundingClientRect().right > innerWidth + 1 && !el.closest('.tabs, svg, .sr')).map((el) => `${el.tagName}.${el.className}`).slice(0, 5);
    return { scroll: document.documentElement.scrollWidth - innerWidth, small, wide, gl: !!document.querySelector('.stage canvas.on') };
  });
  await page.screenshot({ path: `${out}/${name}-${width}-${theme}-top.png` });
  // Load lazy images before the full-page shot
  await page.evaluate(async () => {
    for (const i of document.images) { i.loading = 'eager'; if (i.checkVisibility()) await i.decode().catch(() => {}); }
  });
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}-${width}-${theme}.png`, fullPage: true });
  const problem = info.scroll > 0 || errors.length || info.wide.length || (width < 700 && info.small.length);
  if (problem) bad++;
  console.log(problem ? 'CHECK' : 'ok   ', name, width, theme, JSON.stringify({ ...info, errors }));
  await ctx.close();
};
const lanes = Array.from({ length: 4 }, async () => { while (jobs.length) await run(jobs.shift()); });
await Promise.all(lanes);
await browser.close();
site.close();
process.exitCode = bad ? 1 : 0;
