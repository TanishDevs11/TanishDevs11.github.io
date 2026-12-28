// Samples the 3D scene. The brightly lit parts of HER2, both antibody chains and the contact residues must be close to
// their tokens, and clearly coloured, not grey. Also takes the page through colour blindness filters.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { serve } from './serve.mjs';

const css = await readFile(new URL('../../src/styles/global.css', import.meta.url), 'utf8');
const token = (n) => { const h = css.match(new RegExp(`--${n}: (#\\w{6})`))[1]; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const hsv = ([r, g, b]) => { const [x, n] = [Math.max(r, g, b), Math.min(r, g, b)]; const d = x - n || 1; const h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: h * 60, s: (x - n) / (x || 1), v: x / 255 }; };
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const site = await serve();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const theme of ['green', 'black']) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
  await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
  const p = await ctx.newPage();
  await p.goto(site.url);
  await p.waitForSelector('#stage canvas.on');
  await p.waitForTimeout(1000);
  const box = await p.locator('#stage .grab').boundingBox();
  const shot = await p.screenshot({ clip: box, path: `.cache/shots/protein-${theme}.png` });
  const { data, info } = await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const ground = token('ground');
  const px = [];
  for (let i = 0; i < data.length; i += info.channels) { const c = [data[i], data[i + 1], data[i + 2]]; const q = hsv(c); if (q.v > 0.35 && Math.hypot(...c.map((v, k) => v - ground[k])) > 60) px.push({ c, ...q }); }
  // Hue bands: green, cyan to blue, violet, pink
  const parts = { 'contact residues': [130, 165, ['holds']], HER2: [184, 222, ['proteins', 'chain-end']], 'heavy chain': [245, 275, ['heavy']], 'light chain': [300, 330, ['pale']] };
  for (const [name, [lo, hi, want]] of Object.entries(parts)) {
    const all = px.filter((q) => q.h >= lo && q.h <= hi).sort((a, b) => b.v - a.v);
    const lit = all.slice(0, Math.ceil(all.length / 4));
    const mean = [0, 1, 2].map((k) => lit.reduce((s, q) => s + q.c[k], 0) / lit.length);
    // Distance to the token, or to the nearest point between the two ends of HER2
    const [a, b = a] = want.map(token);
    const off = Math.min(...Array.from({ length: 21 }, (_, i) => Math.hypot(...mean.map((v, k) => v - (a[k] + ((b[k] - a[k]) * i) / 20)))));
    const q = hsv(mean);
    const ok = all.length > 1500 && q.s > 0.25 && off < 45;
    if (!ok) bad++;
    console.log(ok ? 'pass' : 'FAIL', theme, name, `lit pixels average ${hex(mean)}, token ${want.map((n) => hex(token(n))).join(' to ')}, off by ${off.toFixed(0)}, saturation ${(q.s * 100).toFixed(0)}%, ${all.length} px`);
  }
  const grey = px.filter((q) => q.s < 0.2).length / px.length;
  if (grey > 0.02) bad++;
  console.log(grey > 0.02 ? 'FAIL' : 'pass', theme, `grey pixels ${(grey * 100).toFixed(1)}%`);
  // The hint sits straight under the protein, inside its foot, clear of the drawing
  const h = await p.locator('#stage .hint').boundingBox();
  const centred = Math.abs(h.x + h.width / 2 - (box.x + box.width / 2)) < 1 && Math.abs(h.y + h.height - (box.y + box.height)) < 2;
  if (!centred) bad++;
  console.log(centred ? 'pass' : 'FAIL', theme, 'hint is centred under the protein');
  if (theme === 'green') {
    const cdp = await ctx.newCDPSession(p);
    for (const type of ['deuteranopia', 'protanopia']) {
      await cdp.send('Emulation.setEmulatedVisionDeficiency', { type });
      for (const [n, sel] of [['areas', '#areas'], ['row', '.rows']]) { await p.locator(sel).scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.locator(n === 'row' ? '.row:nth-child(1)' : sel).screenshot({ path: `.cache/shots/${type}-${n}.png` }); if (n === 'row') await p.locator('.row:nth-child(3)').screenshot({ path: `.cache/shots/${type}-row3.png` }); }
      await p.locator('.lab').screenshot({ path: `.cache/shots/${type}-lab.png` });
    }
  }
  await ctx.close();
}
await browser.close();
site.close();
process.exitCode = bad ? 1 : 0;
