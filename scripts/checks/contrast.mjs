// Contrast of every text and background pair as the browser really draws them, on every page in both themes,
// with the dialogs, cards and every tab open. WCAG AA for body text is 4.5:1.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { projects } from '../../src/data/projects.ts';
import { GROUND } from '../../src/data/theme.ts';
import { serve } from './serve.mjs';

const css = await readFile(new URL('../../src/styles/global.css', import.meta.url), 'utf8');
let bad = 0;
for (const [theme, block] of [['green', /:root \{[^}]*\}/], ['black', /:root\[data-theme='black'\] \{[^}]*\}/]]) if (!css.match(block)[0].includes(`--ground: ${GROUND[theme]};`)) { bad++; console.log(`FAIL theme.ts and global.css disagree on the ${theme} background`); }

const site = await serve();
const browser = await chromium.launch({ channel: 'chrome' });
const pairs = new Map();
const read = () => {
  const cv = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => a.map((v, i) => (i === 3 ? 1 : v * a[3] + b[i] * (1 - a[3])));
  const lum = (c) => c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const one = (el, color, text) => {
    const stack = [];
    for (let e = el; e; e = e.parentElement) stack.push(rgba(getComputedStyle(e).backgroundColor));
    const bg = stack.reverse().reduce((b, c) => over(c, b), [0, 0, 0, 1]);
    const fg = over(rgba(color), bg);
    const [x, y] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    out.push({ key: `${hex(fg)} on ${hex(bg)}`, r: (x + 0.05) / (y + 0.05), eg: text.trim().slice(0, 24) });
  };
  for (let n; (n = walk.nextNode());) { const e = n.parentElement; if (n.data.trim() && !e.closest('script, style, noscript, .sr') && e.checkVisibility()) one(e, getComputedStyle(e).color, n.data); }
  for (const i of document.querySelectorAll('input[placeholder]')) if (i.checkVisibility()) one(i, getComputedStyle(i, '::placeholder').color, i.placeholder);
  return out;
};
for (const theme of ['green', 'black']) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
  const p = await ctx.newPage();
  const take = async () => { await p.waitForTimeout(60); for (const o of await p.evaluate(read)) { const k = `${theme} ${o.key}`; if (!pairs.has(k)) pairs.set(k, o); } };
  await p.goto(site.url);
  await take();
  await p.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important }' });
  await p.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; document.querySelector('#toast').textContent = 'Email address copied'; });
  for (const id of ['shuffle', 'batch', 'split']) { await p.click(`#tab-${id}`); await take(); }
  await p.check('input[value=clean]', { force: true });
  for (const sel of ['.btn.solid', '.row:nth-child(4) h3 a', '.nav-links a', '#hero-list button', '.area:nth-child(1) .src', '.area:nth-child(2) .src', '.filters button:nth-child(2)', '.row .btn.plain', '.next']) if (await p.locator(sel).count()) { await p.hover(sel); await take(); }
  await p.click('#domain-list [data-list-toggle]');
  await take();
  await p.click('#domain-list [data-num="560"]');
  await p.fill('#gene', 'MMP9');
  await take();
  await p.keyboard.press('Control+k');
  await take();
  for (const x of projects) { await p.goto(`${site.url}/projects/${x.slug}/`); await take(); }
  await p.goto(`${site.url}/404.html`);
  await take();
  await ctx.close();
}
await browser.close();
site.close();
const list = [...pairs].sort((a, b) => a[1].r - b[1].r);
for (const [k, o] of list) { if (o.r < 4.5) bad++; console.log(o.r < 4.5 ? 'FAIL' : 'pass', k, `${o.r.toFixed(2)}:1`, `"${o.eg}"`); }
console.log(`${list.length} pairs, lowest ${list[0][1].r.toFixed(2)}:1, ${bad} problems`);
process.exitCode = bad ? 1 : 0;
