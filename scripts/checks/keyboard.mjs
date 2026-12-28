// Uses the site with the keyboard only, then checks reduced motion, no JavaScript, no WebGL and touch.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const out = '.cache/shots';
await mkdir(out, { recursive: true });
const site = await serve();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let failed = 0;
const ok = (name, pass, extra = '') => { if (!pass) failed++; console.log(pass ? 'pass' : 'FAIL', name, extra ?? ''); };
const open = async (opts = {}, path = '/') => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 850 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'], ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok('no script errors', false, e.message));
  await page.goto(site.url + path, { waitUntil: 'load' });
  return page;
};
const focus = (page) => page.evaluate(() => (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '').trim().slice(0, 60));
const tabTo = async (page, sel, max = 90) => {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate((s) => document.activeElement?.matches(s), sel)) return true;
  }
  return false;
};

const tests = {
  async palette() {
    const p = await open();
    await p.keyboard.press('Tab');
    ok('skip link is first', (await focus(p)) === 'Skip to content');
    ok('reach Ctrl K button by Tab', await tabTo(p, '[data-open-palette]'));
    await p.keyboard.press('Enter');
    ok('palette opens, input focused', await p.evaluate(() => document.activeElement.id === 'palette-input'));
    for (let i = 0; i < 6; i++) await p.keyboard.press('Tab');
    ok('Tab stays in palette', await p.evaluate(() => !!document.activeElement.closest('#palette')));
    await p.keyboard.press('Escape');
    ok('Escape closes, focus returns', await p.evaluate(() => !document.querySelector('#palette').open && document.activeElement.matches('[data-open-palette]')));
    await p.keyboard.press('Control+k');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('ArrowDown');
    await p.screenshot({ path: `${out}/palette.png` });
    await p.keyboard.type('tech');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
    ok('jump to section', await p.evaluate(() => document.activeElement.id === 'stack-h' && Math.abs(document.querySelector('#stack').getBoundingClientRect().top) < 200), await focus(p));
    await p.keyboard.press('Control+k');
    await p.keyboard.type('copy');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
    const wanted = (await p.getAttribute('a[href^="mailto:"]', 'href')).slice(7);
    ok('copy email', (await p.evaluate(() => navigator.clipboard.readText())) === wanted, await p.textContent('#toast'));
    await p.keyboard.press('Control+k');
    await p.keyboard.type('theme');
    await p.keyboard.press('Enter');
    ok('theme from palette', (await p.getAttribute('html', 'data-theme')) === 'black');
    await p.keyboard.press('Escape');
    await p.reload();
    ok('theme is remembered', (await p.getAttribute('html', 'data-theme')) === 'black');
    await p.keyboard.press('Control+k');
    await p.keyboard.type('zzz');
    ok('empty message', await p.isVisible('.palette-empty'));
    await p.keyboard.press('Escape');
    await p.keyboard.press('Control+k');
    await p.keyboard.type('hnsc');
    const [tab] = await Promise.all([p.context().waitForEvent('page'), p.keyboard.press('Enter')]);
    await tab.waitForLoadState();
    ok('project from palette opens a new tab', tab.url().endsWith('/projects/hnsc-rna-seq/') && new URL(p.url()).pathname === '/');
    ok('new tab cannot reach back', await tab.evaluate(() => window.opener === null));
    ok('new tab keeps the theme', (await tab.getAttribute('html', 'data-theme')) === 'black');
    await tab.keyboard.press('Control+k');
    await tab.keyboard.type('home');
    await tab.keyboard.press('Enter');
    await tab.waitForURL(site.url + '/');
    await p.bringToFront();
    await p.keyboard.press('Control+k');
    await p.keyboard.type('researchden');
    ok('ResearchDen is in Ctrl K', await p.evaluate(() => { const o = [...document.querySelectorAll('#palette [role=option]')].filter((e) => e.checkVisibility()); return o.length > 0 && o.some((e) => e.dataset.href === 'https://researchden.org/projects/rt-plm-benchmark.html' && 'tab' in e.dataset); }));
    await p.keyboard.press('Escape');
    ok('Home from a project stays in its tab', p.context().pages().length === 2);
  },
  async theme() {
    const p = await open({ colorScheme: 'light' });
    const look = () => p.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.documentElement).backgroundColor, scheme: getComputedStyle(document.documentElement).colorScheme, bar: document.querySelector('meta[name=theme-color]').content, label: document.querySelector('[data-theme-toggle]').getAttribute('aria-label'), word: document.querySelector('[data-theme-toggle]').innerText.trim() }));
    const is = (a, theme, bg, bar, next) => a.theme === theme && a.bg === bg && a.scheme === 'dark' && a.bar === bar && a.label === `Switch to ${next} theme` && a.word.toLowerCase() === next;
    let now = await look();
    ok('green by default, even when the system is light', is(now, 'green', 'rgb(4, 51, 42)', '#04332A', 'black'), JSON.stringify(now));
    await tabTo(p, '[data-theme-toggle]');
    await p.keyboard.press('Space');
    now = await look();
    ok('theme button', is(now, 'black', 'rgb(5, 6, 7)', '#050607', 'green'), JSON.stringify(now));
    for (const old of ['light', 'dark']) {
      await p.evaluate((v) => localStorage.setItem('theme', v), old);
      await p.reload();
      ok(`a saved "${old}" falls back to green`, (await look()).theme === 'green');
    }
  },
  async lab() {
    const p = await open();
    ok('reach lab tabs', await tabTo(p, '#tab-split'));
    await p.keyboard.press('ArrowRight');
    ok('arrow moves tab', (await p.isVisible('#panel-shuffle')) && !(await p.isVisible('#panel-split')));
    await p.waitForTimeout(200);
    await p.locator('#lab').screenshot({ path: `${out}/lab-shuffle.png` });
    await p.keyboard.press('End');
    ok('End goes to last tab', await p.isVisible('#panel-batch'));
    await tabTo(p, '#wipe input');
    for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowRight');
    ok('slider by arrows', (await p.getAttribute('#wipe input', 'aria-valuetext')) === '62% before, 38% after');
    await p.waitForTimeout(400);
    await p.locator('#lab').screenshot({ path: `${out}/lab-batch.png` });
    await p.focus('#tab-batch');
    await p.keyboard.press('Home');
    await tabTo(p, 'input[name=split]');
    await p.keyboard.press('ArrowRight');
    ok('split toggle by arrows', (await p.getAttribute('#split-fig', 'data-split')) === 'clean');
    await p.waitForTimeout(750);
    const w = await p.evaluate(() => document.querySelector('.fill').getBoundingClientRect().width / document.querySelector('.rail').getBoundingClientRect().width);
    ok('bar matches 0.8000', Math.abs(w - 0.8) < 0.005, w.toFixed(4));
    await p.locator('#lab').screenshot({ path: `${out}/lab-split-clean.png` });
    await p.focus('.tabpanel[data-active] summary');
    await p.keyboard.press('Enter');
    ok('table opens', await p.isVisible('#panel-split table'));
  },
  async filters() {
    const p = await open();
    await p.focus('[data-filter=Other]');
    await p.keyboard.press('Enter');
    ok('filter', (await p.locator('.row:visible').count()) === 1, await p.textContent('#filter-status'));
    await p.focus('[data-filter=All]');
    await p.keyboard.press('Space');
    ok('filter back to all', (await p.locator('.row:visible').count()) === 10);
  },
  async hero() {
    const p = await open();
    await p.waitForSelector('#stage canvas.on', { timeout: 8000 });
    ok('3D runs', (await p.getAttribute('#stage', 'data-running')) === 'true');
    await p.evaluate(() => document.querySelector('#contact').scrollIntoView());
    await p.waitForTimeout(300);
    ok('3D pauses off screen', (await p.getAttribute('#stage', 'data-running')) === 'false');
  },
  async fallbacks() {
    const b = await open({ javaScriptEnabled: false, viewport: { width: 360, height: 780 } });
    ok('no JS: still, all lab panels, nav', (await b.isVisible('#still')) && (await b.isVisible('#panel-batch')) && (await b.isVisible('.nav-links')));
    ok('no JS: project link is a real page', (await b.getAttribute('.row h3 a', 'href')) === '/projects/sepiq-2026/');
    await b.screenshot({ path: `${out}/nojs-360.png` });
    const c = await browser.newContext({ viewport: { width: 1280, height: 850 } });
    await c.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    const d = await c.newPage();
    await d.goto(site.url);
    await d.waitForTimeout(300);
    ok('no WebGL: still', await d.isVisible('#still'));
    await d.click('[data-theme-toggle]');
    ok('no WebGL: still follows theme', (await d.getAttribute('#still', 'src')).includes('hero-' + (await d.getAttribute('html', 'data-theme'))));
    await d.click('#hero-list [data-list-toggle]');
    await d.click('#hero-list [data-num="560"]');
    ok('no WebGL: the list still opens cards', /Asp560/.test(await d.textContent('#stage .card')));
    await d.locator('.hero').screenshot({ path: `${out}/nowebgl.png` });
  },
  async touch() {
    const p = await open({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
    await p.waitForSelector('#stage canvas.on', { timeout: 8000 });
    const cdp = await p.context().newCDPSession(p);
    const swipe = async (x, y) => {
      const before = await p.evaluate(() => scrollY);
      const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await touch('touchStart', [{ x, y }]);
      for (let i = 1; i <= 12; i++) { await touch('touchMove', [{ x, y: y - i * 20 }]); await p.waitForTimeout(16); }
      await touch('touchEnd', []);
      await p.waitForTimeout(300);
      return (await p.evaluate(() => scrollY)) - before;
    };
    await p.evaluate(() => scrollTo(0, 300));
    ok('swipe on the page scrolls it', (await swipe(12, 480)) > 150);
    if (await p.locator('#sheet').count()) {
      await p.locator('#sheet').scrollIntoViewIfNeeded();
      await p.waitForTimeout(200);
      const box = await p.locator('#sheet').boundingBox();
      ok('swipe on résumé scrolls page', Math.abs(await swipe(box.x + box.width / 2, Math.min(700, box.y + box.height / 2))) > 100);
    }
  },
  async resume() {
    const p = await open();
    if (!(await p.locator('#sheet').count())) { console.log('skip résumé: no public/resume.pdf'); return; }
    await p.locator('#sheet').scrollIntoViewIfNeeded();
    const b = await p.locator('#sheet').boundingBox();
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 90, y + 40, { steps: 5 });
    ok('résumé tilts', (await p.evaluate(() => document.querySelector('#sheet').style.getPropertyValue('--ry'))) === '6.5deg');
    await p.locator('#resume').screenshot({ path: `${out}/resume.png` });
    await p.mouse.up();
    ok('drag does not open it', new URL(p.url()).pathname === '/');
    const req = p.waitForRequest((r) => r.url().endsWith('/resume.pdf'), { timeout: 4000 }).then(() => true, () => false);
    await p.locator('#sheet').click();
    ok('click opens PDF', await req);
  },
};
await Promise.all(Object.entries(tests).map(([name, t]) => t().catch((e) => ok(name, false, e.message.split('\n')[0]))));
await browser.close();
site.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exitCode = failed ? 1 : 0;
