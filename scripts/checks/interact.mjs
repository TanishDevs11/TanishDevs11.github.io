// Uses the structure and the volcano plot like a visitor would, with a mouse and then with touch at phone size.
// Usage: node scripts/checks/interact.mjs [screenshot folder]
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { enclose, fitView, seen, smooth, toScreen, turn } from '../../src/scripts/projection.ts';
import { serve } from './serve.mjs';

const out = process.argv[2] ?? '.cache/shots';
await mkdir(out, { recursive: true });
const data = JSON.parse(await readFile(new URL('../../src/data/her2.json', import.meta.url), 'utf8'));
const volcano = JSON.parse(await readFile(new URL('../../src/data/volcano.json', import.meta.url), 'utf8'));
const place = new Map(data.her2.flatMap((s) => s.res.map((n, i) => [n, s.ca[i]])));
const dots = data.contacts.map((c) => ({ num: c.num, p: place.get(c.num) }));
const solids = [...data.her2.flatMap((s) => smooth(s.ca).map((p) => ({ p, r: 0.85 }))), ...dots.map((d) => ({ p: d.p, r: 2.1 }))];

const site = await serve();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let failed = 0;
const ok = (name, pass, extra = '') => { if (!pass) failed++; console.log(pass ? 'pass' : 'FAIL', name, extra); };
const HOSTS = ['#stage', '#domain'];
const LEAN = -0.4;

async function open(tag, opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(`${tag}: no script errors`, false, e.message));
  page.on('console', (m) => m.type() === 'error' && ok(`${tag}: no console errors`, false, m.text()));
  await page.goto(site.url, { waitUntil: 'load' });
  await page.waitForSelector('#stage canvas.on', { timeout: 10000 });
  return page;
}
const turnOf = (p, sel = '#stage') => p.evaluate((s) => document.querySelector(s).dataset.turn.split(' ').map(Number), sel);
/** How far, in degrees, and about which screen axis one orientation is from another. */
function change(a, b) {
  const [x, y, z, w] = (() => { const c = [-a[0], -a[1], -a[2], a[3]]; const [ax, ay, az, aw] = b; const [bx, by, bz, bw] = c; return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]; })();
  const s = Math.sign(w) || 1;
  const n = Math.hypot(x, y, z) || 1;
  return { deg: (2 * Math.atan2(Math.hypot(x, y, z), Math.abs(w)) * 180) / Math.PI, axis: [x, y, z].map((v) => (v * s) / n) };
}
const moved = (a, b) => change(a, b).deg;

// The Proteins panel shows domain IV only, leaning and round its own centre.
const leaned = [...place].filter(([n]) => n >= 488).map(([n, p]) => { const [c, q] = [Math.cos(LEAN), Math.sin(LEAN)]; return [n, [p[0] * c - p[1] * q, p[0] * q + p[1] * c, p[2]]]; });
const ball = enclose(leaned.map(([, p]) => p));
const inPanel = new Map(leaned.map(([n, p]) => [n, p.map((v, k) => v - ball.centre[k])]));
const FIG = {
  '#stage': { at: place, radius: data.radius + 3.6, r: 2.1, solids },
  '#domain': { at: inPanel, radius: ball.radius + 2.5, r: 0.85, solids: dots.map((d) => ({ p: inPanel.get(d.num), r: 0.85 })) },
};
/** Where residues are on the page right now, and how much of each can be seen. Worked out here, not asked from the page. */
async function map(p, host = '#stage', which = dots.map((d) => d.num)) {
  const { box, q, pad } = await p.evaluate((h) => { const s = document.querySelector(h); const b = s.getBoundingClientRect(); return { box: { x: b.x, y: b.y, w: s.clientWidth, h: s.clientHeight }, q: s.dataset.turn.split(' ').map(Number), pad: parseFloat(getComputedStyle(s).paddingBottom) }; }, host);
  const fig = FIG[host];
  const v = fitView(box.w, box.h, fig.radius, pad);
  return which.map((num) => { const s = toScreen(turn(fig.at.get(num), q), v); return { num, x: box.x + s.x, y: box.y + s.y, open: seen({ p: fig.at.get(num), r: fig.r }, fig.solids, q, v) }; });
}
const apart = (list, d) => Math.min(...list.filter((o) => o !== d && o.open >= 0.4).map((o) => Math.hypot(o.x - d.x, o.y - d.y)));
/** Centre and radius on the page of the circle that turns. */
const circle = (p, host) => p.evaluate((h) => { const b = document.querySelector(`${h} .grab`).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; }, host);
const title = (p, host = '#stage') => p.evaluate((h) => { const c = document.querySelector(`${h} .card`); return c && !c.hidden ? c.querySelector('.card-title').textContent : null; }, host);
/** Three dots that are clearly visible and not on top of each other. */
const easy = (list) => list.filter((d) => d.open > 0.6).sort((a, b) => apart(list, b) - apart(list, a)).slice(0, 3);
const leader = (p, host) => p.evaluate((h) => { const l = document.querySelector(`${h} .leader line`); return Math.hypot(l.x2.baseVal.value - l.x1.baseVal.value, l.y2.baseVal.value - l.y1.baseVal.value); }, host);

async function checkList(p, tag, press) {
  await p.locator('#hero-list [data-list-toggle]').scrollIntoViewIfNeeded();
  await press('#hero-list [data-list-toggle]');
  ok(`${tag}: list opens with 19 residues, focus on the first`, (await p.locator('#hero-list li button:visible').count()) === 19 && await p.evaluate(() => document.activeElement.dataset.num === '557'));
  await p.screenshot({ path: `${out}/list-${tag}.png` });
  await p.keyboard.press('End');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(950);
  const d = (await map(p)).find((x) => x.num === 604);
  ok(`${tag}: choosing Cys604 turns it to face and opens its card`, (await title(p)) === 'Cys604 · Cysteine' && d.open >= 0.4, `visible ${d.open.toFixed(2)}`);
  await p.screenshot({ path: `${out}/list-chosen-${tag}.png` });
  await p.keyboard.press('Escape');
  ok(`${tag}: Esc closes it and focus goes back to the button`, (await title(p)) === null && await p.evaluate(() => document.activeElement.matches('#hero-list [data-list-toggle]')));
}

async function checkSearch(p, tag, press) {
  await p.locator('#gene').scrollIntoViewIfNeeded();
  await p.waitForSelector('#volcano.live');
  await press('#gene');
  await p.keyboard.type('MMP9');
  await p.waitForTimeout(100);
  ok(`${tag}: MMP9 is found and labelled`, (await p.textContent('#volcano .mark-label')) === 'MMP9' && await p.isVisible('#volcano .mark-label'), await p.textContent('#gene-status'));
  await p.locator('#volcano').screenshot({ path: `${out}/mmp9-${tag}.png` });
  await p.keyboard.press('Enter');
  const text = await p.textContent('#volcano .card');
  ok(`${tag}: MMP9 card`, /MMP9/.test(text) && /\+3\.68/.test(text) && /below 1e-300/.test(text) && /held up/.test(text), text);
  ok(`${tag}: MMP9 links to Ensembl in a new tab`, await p.evaluate(() => { const a = document.querySelector('#volcano .card a'); return a.href.endsWith('g=ENSG00000100985') && a.target === '_blank' && a.rel === 'noopener noreferrer'; }));
  await p.locator('#volcano').screenshot({ path: `${out}/mmp9-card-${tag}.png` });
  await p.keyboard.press('Escape');
  await p.fill('#gene', 'TP53X');
  await p.waitForTimeout(400);
  ok(`${tag}: a gene that is not there says so`, /TP53X is not in this sample/.test(await p.textContent('#gene-status')));
  await p.fill('#gene', '');
}

const DESK = { viewport: { width: 1440, height: 900 }, colorScheme: 'light' };
/** Drag from the centre of the protein. Returns the orientation just before letting go. */
async function drag(p, host, dx, dy, hold = 120) {
  const c = await circle(p, host);
  await p.mouse.move(c.x - dx / 2, c.y - dy / 2);
  await p.mouse.down();
  await p.mouse.move(c.x + dx / 2, c.y + dy / 2, { steps: 12 });
  await p.waitForTimeout(hold);
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // the last move is drawn
  const q = await turnOf(p, host);
  await p.mouse.up();
  return q;
}
/** Bring a figure fully on screen and wait until it runs. */
async function show(p, host) {
  await p.evaluate((h) => document.querySelector(h).scrollIntoView({ block: 'center', behavior: 'instant' }), host);
  await p.waitForSelector(`${host}[data-turn]`);
  await p.waitForTimeout(150);
}

/** Every direction, then more than two turns over the top. Reduced motion keeps momentum and spin out of the numbers. */
async function directions(host) {
  const name = host.slice(1);
  const p = await open(name, { ...DESK, reducedMotion: 'reduce' });
  await show(p, host);
  const c = await circle(p, host);
  const d = c.r;
  const r2 = Math.SQRT1_2;
  const ways = { up: [0, -1, [-1, 0, 0]], down: [0, 1, [1, 0, 0]], left: [-1, 0, [0, -1, 0]], right: [1, 0, [0, 1, 0]], diagonal: [r2, -r2, [-r2, r2, 0]] };
  ok(`${name}: hint shows before the first drag`, await p.isVisible(`${host} .hint`));
  for (const [way, [x, y, axis]] of Object.entries(ways)) {
    const from = await turnOf(p, host);
    const { deg, axis: got } = change(from, await drag(p, host, x * d, y * d));
    ok(`${name}: drag ${way}`, Math.abs(deg - 57.3) < 1.5 && got.every((v, i) => Math.abs(v - axis[i]) < 0.03), `${deg.toFixed(1)}° about ${got.map((v) => v.toFixed(2))}`);
    await p.mouse.move(3, 3);
    await p.waitForTimeout(60);
    await p.locator(host).screenshot({ path: `${out}/${name}-${way}.png` });
  }
  ok(`${name}: hint is gone after it`, !(await p.isVisible(`${host} .hint`)));
  // Upwards, 24 drags of 40°. After each one: the same turn about the same axis, and nothing outside the circle.
  let total = 0;
  let worst = 0;
  let out0 = 0;
  for (let i = 0; i < 24; i++) {
    const from = await turnOf(p, host);
    const { deg, axis } = change(from, await drag(p, host, 0, (-d * 40 * Math.PI) / 180, 40));
    total += deg * -axis[0];
    worst = Math.max(worst, Math.abs(deg - 40), Math.abs(axis[1]) * 40, Math.abs(axis[2]) * 40);
    out0 = Math.max(out0, await p.evaluate((h) => new Promise((done) => {
      // Copy the canvas right after a frame is drawn, then find the drawn pixel farthest from the centre.
      dispatchEvent(new Event('themechange'));
      requestAnimationFrame(() => {
        const el = document.querySelector(h);
        const c = el.querySelector('canvas');
        const k = new OffscreenCanvas(c.width, c.height).getContext('2d');
        k.drawImage(c, 0, 0);
        const px = k.getImageData(0, 0, c.width, c.height).data;
        const scale = c.width / el.clientWidth;
        let far = 0;
        for (let y = 0; y < c.height; y += 1) for (let x = 0; x < c.width; x += 1) if (px[(y * c.width + x) * 4 + 3] > 60) far = Math.max(far, Math.hypot(x - c.width / 2, y - c.height / 2));
        done(far / scale / (el.querySelector('.grab').offsetWidth / 2));
      });
    }), host));
  }
  ok(`${name}: turns over the top past 720° with no stop or flip`, total > 940 && worst < 2, `${total.toFixed(0)}°, largest error ${worst.toFixed(2)}°`);
  ok(`${name}: never reaches outside its circle, so never cut off`, out0 > 0.5 && out0 <= 1.01, `farthest pixel at ${(out0 * 100).toFixed(0)}% of the radius`);
  await p.locator(host).screenshot({ path: `${out}/${name}-over.png` });
  // Reset and keys
  const centre = await circle(p, host);
  await p.mouse.dblclick(centre.x, centre.y);
  await p.waitForTimeout(80);
  ok(`${name}: double click resets`, moved([0, 0, 0, 1], await turnOf(p, host)) < 0.1);
  await p.keyboard.press('Escape');
  await p.focus(`${host} .grab`);
  for (const [key, axis] of Object.entries({ ArrowUp: [-1, 0, 0], ArrowDown: [1, 0, 0], ArrowLeft: [0, -1, 0], ArrowRight: [0, 1, 0] })) {
    const from = await turnOf(p, host);
    await p.keyboard.press(key);
    await p.waitForTimeout(60);
    const t = change(from, await turnOf(p, host));
    ok(`${name}: ${key} turns it`, Math.abs(t.deg - 10) < 0.2 && t.axis.every((v, i) => Math.abs(v - axis[i]) < 0.03));
  }
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('r');
  await p.waitForTimeout(80);
  ok(`${name}: R resets`, moved([0, 0, 0, 1], await turnOf(p, host)) < 0.1);
  await p.waitForTimeout(3600);
  ok(`${name}: reduced motion means no turning by itself`, moved([0, 0, 0, 1], await turnOf(p, host)) < 0.1);
  await p.context().close();
}

/** Momentum, rest, and going on from where it was left. */
async function motion(host) {
  const name = host.slice(1);
  const p = await open(name, DESK);
  await show(p, host);
  await p.mouse.move(3, 3);
  await p.waitForTimeout(3200);
  const timed = () => p.evaluate((h) => ({ t: performance.now(), q: document.querySelector(h).dataset.turn.split(' ').map(Number) }), host);
  const a = await timed();
  await p.waitForTimeout(1500);
  const z = await timed();
  const auto = change(a.q, z.q);
  const rate = (auto.deg / (z.t - a.t)) * 1000;
  ok(`${name}: turns slowly by itself`, rate > 7 && rate < 11 && auto.axis[1] < -0.99, `${rate.toFixed(1)}° a second`);
  const c = await circle(p, host);
  await p.mouse.move(c.x, c.y - 20);
  await p.waitForTimeout(500);
  const b0 = await turnOf(p, host);
  await p.waitForTimeout(700);
  ok(`${name}: pauses under the pointer`, moved(b0, await turnOf(p, host)) < 0.3);
  const left = await drag(p, host, c.r * 0.6, -c.r * 0.6, 0);
  await p.waitForTimeout(1900);
  const rest = await turnOf(p, host);
  ok(`${name}: a quick drag carries on a little`, moved(left, rest) > 2 && moved(left, rest) < 60, `${moved(left, rest).toFixed(0)}°`);
  await p.waitForTimeout(500);
  ok(`${name}: then rests where it was left`, moved(rest, await turnOf(p, host)) < 0.3);
  // It starts again by itself: sample every frame and look for a jump.
  const steps = await p.evaluate((h) => new Promise((done) => { const el = document.querySelector(h); const all = []; const t0 = performance.now(); const f = () => { all.push(el.dataset.turn); if (performance.now() - t0 < 3500) requestAnimationFrame(f); else done(all); }; f(); }), host);
  const qs = steps.map((s) => s.split(' ').map(Number));
  const jump = Math.max(...qs.slice(1).map((q, i) => moved(qs[i], q)));
  ok(`${name}: goes on about 3 s after release, without a jump`, moved(rest, qs.at(-1)) > 3 && jump < 1.5, `${moved(rest, qs.at(-1)).toFixed(1)}°, largest step ${jump.toFixed(2)}°`);
  ok(`${name}: dragging opened no card`, (await title(p, host)) === null);
  await p.context().close();
}

/** Hover and click three green dots and hover three pale ones: as loaded, after a resize, and after a rotation. */
async function hits(host) {
  const name = host.slice(1);
  const p = await open(name, DESK);
  await p.waitForTimeout(3000);
  const tip = () => p.evaluate((h) => { const t = document.querySelector(`${h} .tip`); return t.hidden ? null : { text: t.textContent, x: t.getBoundingClientRect().x + t.offsetWidth / 2, l: t.getBoundingClientRect().left, r: t.getBoundingClientRect().right }; }, host);
  const round = async (when) => {
    const c = await circle(p, host);
    await p.mouse.move(c.x, c.y);
    await p.waitForTimeout(500);
    const green = easy(await map(p, host));
    ok(`${name}, ${when}: three green dots to try`, green.length === 3);
    for (const d of green) {
      await p.mouse.move(d.x, d.y, { steps: 2 });
      await p.waitForTimeout(90);
      const t = await tip();
      await p.mouse.click(d.x, d.y);
      await p.waitForTimeout(90);
      const head = await title(p, host);
      const inside = await p.evaluate((h) => { const b = document.querySelector(`${h} .card`).getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }, host);
      ok(`${name}, ${when}: green ${d.num}`, t?.text.includes(String(d.num)) && t.text.includes(' · ') && head?.includes(String(d.num)) && inside, `${t?.text} / ${head}`);
      await p.keyboard.press('Escape');
    }
    const palest = [...FIG[host].at.keys()].filter((n) => !dots.some((d) => d.num === n));
    const all = await map(p, host, [...FIG[host].at.keys()]);
    const pale = all.filter((d) => palest.includes(d.num) && seenPale(d, host)).sort((a, b) => apart(all, b) - apart(all, a)).slice(0, 3);
    for (const d of pale) {
      await p.mouse.move(d.x, d.y, { steps: 2 });
      await p.waitForTimeout(90);
      const t = await tip();
      ok(`${name}, ${when}: pale ${d.num}`, /^[A-Z][a-z]{2}\d+ · [A-Z][a-z]+$/.test(t?.text ?? '') && t.text.includes(String(d.num)) && t.l >= 0 && t.r <= p.viewportSize().width, t?.text);
      if (d === pale[0]) await p.locator(host).screenshot({ path: `${out}/${name}-pale-${when}.png` });
      await p.mouse.click(d.x, d.y);
      ok(`${name}, ${when}: pale ${d.num} opens no card`, (await title(p, host)) === null);
    }
  };
  await show(p, host);
  await round('loaded');
  await p.setViewportSize({ width: 1000, height: 760 });
  await p.waitForTimeout(200);
  await show(p, host);
  await round('resized');
  const c = await circle(p, host);
  await drag(p, host, c.r * 0.5, -c.r * 0.4);
  await round('rotated');
  // The label follows its dot while the protein turns: keyboard, with the pointer resting on nothing new.
  await p.context().close();
}
const seenPale = (d, host) => host === '#domain' || d.open > 0.9;

/** Both at once: smooth, and each stops drawing when it is off screen. */
async function together() {
  const p = await open('both', { viewport: { width: 1366, height: 900 } });
  await show(p, '#domain');
  await p.evaluate(() => scrollBy(0, document.querySelector('#domain').getBoundingClientRect().top - 640));
  await p.waitForTimeout(6000);
  const count = () => p.evaluate(() => ['#stage', '#domain'].map((h) => Number(document.querySelector(h).dataset.frames)));
  const timing = p.evaluate(() => new Promise((done) => { const t = []; const f = (n) => { t.push(n); if (n - t[0] < 2000) requestAnimationFrame(f); else done(t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b)); }; requestAnimationFrame(f); }));
  const c0 = await count();
  const gaps = await timing;
  const c1 = await count();
  ok('both: run together', c1.every((n, i) => n - c0[i] > 60), `${c1.map((n, i) => n - c0[i])} frames in about 2 s; frame time median ${gaps[gaps.length >> 1].toFixed(1)} ms, 95% ${gaps[Math.floor(gaps.length * 0.95)].toFixed(1)} ms`);
  // Right after a resize, before the next frame, both canvases must already be drawn again.
  const blank = await p.evaluate(() => new Promise((done) => {
    const hosts = ['#stage', '#domain'].map((h) => document.querySelector(h));
    const seen = {};
    for (const h of hosts) new ResizeObserver(() => {
      if (!h.style.width) return;
      const c = h.querySelector('canvas');
      const k = new OffscreenCanvas(c.width, c.height).getContext('2d');
      k.drawImage(c, 0, 0);
      seen[h.id] = k.getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 60);
      if (Object.keys(seen).length === 2) { for (const x of hosts) x.style.width = ''; done(seen); }
    }).observe(h);
    setTimeout(() => { for (const h of hosts) h.style.width = `${h.clientWidth - 20}px`; }, 100);
    setTimeout(() => done(seen), 2000);
  }));
  ok('both: no blank frame after a resize', blank.stage && blank.domain, JSON.stringify(blank));
  await p.setViewportSize({ width: 1366, height: 768 });
  for (const [to, on] of [['#top', '#stage'], ['#domain', '#domain'], ['#contact', null]]) {
    await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: s === '#domain' ? 'center' : 'start', behavior: 'instant' }), to);
    await p.waitForTimeout(400);
    const a = await count();
    await p.waitForTimeout(400);
    const b = await count();
    HOSTS.forEach((h, i) => { if (h !== on) ok(`both: at ${to}, ${h} has stopped drawing`, a[i] === b[i]); else ok(`both: at ${to}, ${h} draws`, b[i] > a[i]); });
  }
  await p.context().close();
}

async function mouseDots() {
  const p = await open('mouse', DESK);
  await p.waitForTimeout(3000);
  // Turn the dots to the front through the list, then click three of them.
  await checkList(p, 'mouse', (sel) => p.click(sel));
  const list = await map(p);
  for (const d of easy(list)) {
    const now = (await map(p)).find((x) => x.num === d.num);
    await p.mouse.move(now.x, now.y);
    await p.waitForTimeout(80);
    const tip = await p.textContent('#stage .tip');
    const shown = await p.isVisible('#stage .tip');
    await p.mouse.click(now.x, now.y);
    await p.waitForTimeout(150);
    const t = await title(p);
    ok(`mouse: dot ${d.num} names itself, then opens its card`, shown && tip.includes(String(d.num)) && t?.includes(String(d.num)), t ?? '');
    ok(`mouse: a line joins card and dot ${d.num}`, (await leader(p, '#stage')) > 8);
  }
  const held = await turnOf(p);
  await p.mouse.move(5, 5);
  await p.waitForTimeout(900);
  ok('mouse: an open card holds the spin', moved(held, await turnOf(p)) < 0.1);
  await p.locator('.hero').screenshot({ path: `${out}/card-mouse.png` });
  await p.click('.hero .work');
  ok('mouse: clicking elsewhere closes the card', (await title(p)) === null);

  await p.context().close();
}

async function mouseHidden() {
  const p = await open('mouse', { ...DESK, reducedMotion: 'reduce' });
  // A dot behind the protein must not answer.
  let tried = 0;
  let wrong = 0;
  for (let i = 0; i < 12; i++) {
    await drag(p, '#stage', i % 2 ? 140 : 0, i % 2 ? 0 : 140, 20);
    await p.waitForTimeout(40);
    const list = await map(p);
    for (const d of list.filter((x) => x.open < 0.35 && apart(list, x) > 26)) {
      tried++;
      await p.mouse.click(d.x, d.y);
      if ((await title(p)) !== null) wrong++;
      await p.keyboard.press('Escape');
    }
  }
  ok('mouse: hidden dots do not react', tried > 0 && wrong === 0, `${tried} tried`);
  await p.context().close();
}

async function mousePanels() {
  const p = await open('mouse', DESK);
  // Proteins panel
  await show(p, '#domain');
  await p.click('#domain-list [data-list-toggle]');
  await p.click('#domain-list [data-num="560"]');
  await p.waitForTimeout(950);
  const same = await p.textContent('#domain .card');
  ok('mouse: Proteins panel opens the same card', /Asp560 · Aspartate/.test(same) && /position 582/.test(same) && /heavy chain Arg50, 2\.6 Å/.test(same), same);
  await p.locator('#areas').screenshot({ path: `${out}/areas-mouse.png` });
  await p.keyboard.press('Escape');

  // Volcano: find STATH by scanning with the pointer, then click it.
  await checkSearch(p, 'mouse', (sel) => p.click(sel));
  // Positions worked out here from the data, for three genes with clear space round them, then again after a resize.
  const folds = volcano.genes.map((g) => g[2]);
  const [x0, x1] = [Math.floor(Math.min(...folds)) - 0.5, Math.ceil(Math.max(...folds)) + 0.5];
  for (const width of [1440, 1000, 1920]) {
    await p.setViewportSize({ width, height: 900 });
    await p.evaluate(() => document.querySelector('#volcano').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await p.waitForTimeout(150);
    const v = await p.evaluate(() => { const e = document.querySelector('#volcano'); const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: e.clientWidth, h: e.clientHeight }; });
    const pts = volcano.genes.filter((g) => g[3] > 0).map((g) => ({ name: g[1], fold: g[2], x: v.x + 38 + ((g[2] - x0) / (x1 - x0)) * (v.w - 48), y: v.y + v.h - 24 - (-Math.log10(g[3]) / 310) * (v.h - 24 - 6 - 44) }));
    const free = pts.filter((g) => g.name).map((g) => ({ ...g, room: Math.min(...pts.filter((o) => o !== g).map((o) => Math.hypot(o.x - g.x, o.y - g.y))) })).filter((g) => g.room > 24 && g.y > v.y + 70);
    const three = [free[0], free[Math.floor(free.length / 2)], free.at(-1)];
    for (const g of three) {
      await p.mouse.move(g.x + 7, g.y + 7);
      await p.waitForTimeout(60);
      const t = await p.evaluate(() => { const e = document.querySelector('#volcano .tip:not(.mark-label)'); const b = e.getBoundingClientRect(); return { on: !e.hidden, text: e.textContent, inside: b.left >= 0 && b.right <= innerWidth }; });
      if (g === three[1]) await p.screenshot({ path: `${out}/volcano-hover-${width}.png` });
      await p.mouse.click(g.x + 7, g.y + 7);
      ok(`volcano at ${width}: ${g.name} answers 10 px away, and a click pins it`, t.on && t.inside && t.text.startsWith(`${g.name}\nlog2 fold change `) && /adjusted p-value/.test(t.text) && (await title(p, '#volcano')) === g.name, JSON.stringify([t, await title(p, '#volcano'), g]));
      await p.keyboard.press('Escape');
    }
  }
  await p.setViewportSize(DESK.viewport);
  const ink = () => p.evaluate(() => { const c = document.querySelector('#volcano canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let [holds, rest] = [0, 0]; for (let i = 0; i < d.length; i += 4) { if (d[i + 1] > d[i] + 40 && d[i + 1] > d[i + 2] + 40) holds += d[i + 3]; else rest += d[i + 3]; } return { holds, rest }; });
  await p.mouse.move(3, 3);
  await p.waitForTimeout(100);
  const plain = await ink();
  await p.hover('#volcano-legend [data-group="1"]');
  await p.waitForTimeout(60);
  const lit = await ink();
  await p.locator('#areas').screenshot({ path: `${out}/legend-hover.png` });
  ok('volcano: the legend lights up its group and dims the rest', lit.holds > plain.holds * 1.2 && lit.rest < plain.rest * 0.7, JSON.stringify({ plain, lit }));
  ok('panel: lighter and underlined under the pointer', await p.evaluate(() => { const [a, b] = document.querySelectorAll('.area'); return getComputedStyle(a).backgroundColor !== getComputedStyle(b).backgroundColor && getComputedStyle(b.querySelector('h3 a')).textDecorationLine === 'underline'; }));

  // Links
  const popup = async (act) => { const [np] = await Promise.all([p.context().waitForEvent('page', { timeout: 5000 }), act()]); await np.waitForLoadState(); const u = new URL(np.url()).pathname; await np.close(); return u; };
  ok('mouse: Details opens a new tab', (await popup(() => p.click('.row:nth-child(1) .row-actions a'))) === '/projects/sepiq-2026/');
  ok('mouse: the project name does too', (await popup(() => p.click('.row:nth-child(2) h3 a'))) === '/projects/rt-plm-benchmark/');
  await p.context().close();
}

async function touch() {
  const p = await open('touch', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.waitForTimeout(4000);
  const fold = await p.evaluate(() => [...document.querySelectorAll('.hero h1, .hero .work')].map((e) => Math.round(e.getBoundingClientRect().bottom)));
  ok('touch: name and what I work on fit in 360×740', fold.every((y) => y < 740), fold.join(', '));
  const cdp = await p.context().newCDPSession(p);
  const swipe = async (x, y, dx, dy) => {
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [{ x, y }]);
    for (let i = 1; i <= 12; i++) { await send('touchMove', [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }]); await p.waitForTimeout(16); }
    await p.waitForTimeout(120);
    await send('touchEnd', []);
    await p.waitForTimeout(200);
  };
  const tap = (sel) => p.tap(sel);
  const state = async (h) => ({ y: await p.evaluate(() => scrollY), q: await turnOf(p, h) });
  for (const host of HOSTS) {
    await show(p, host);
    const c = await circle(p, host);
    ok(`touch ${host}: under 60% of the screen height, with a margin each side`, c.r * 2 < 740 * 0.6 && c.x - c.r >= 40 && c.x + c.r <= 320, `${(c.r * 2).toFixed(0)}px, ${(c.x - c.r).toFixed(0)}px margin`);
    for (const [way, x, y] of [['right', 1, 0], ['left', -1, 0], ['up', 0, -1], ['down', 0, 1], ['diagonal', 0.7, 0.7]]) {
      const s = await state(host);
      await swipe(c.x - x * 60, c.y - y * 60, x * 120, y * 120);
      const e = await state(host);
      const t = change(s.q, e.q);
      ok(`touch ${host}: swipe ${way} turns it, page stays`, t.deg > 40 && Math.abs(t.axis[0] - y / Math.hypot(x, y)) < 0.15 && Math.abs(t.axis[1] - x / Math.hypot(x, y)) < 0.15 && Math.abs(e.y - s.y) < 2, `${t.deg.toFixed(0)}°`);
    }
    await p.screenshot({ path: `${out}/touch-${host.slice(1)}.png` });
    const s = await state(host);
    await swipe(18, c.y + 60, 2, -150);
    const e = await state(host);
    ok(`touch ${host}: swiping beside it scrolls the page`, e.y - s.y > 80 && moved(s.q, e.q) < 1, `${(e.y - s.y).toFixed(0)}px`);
  }
  await show(p, '#domain');
  for (const d of (await map(p, '#domain', [...inPanel.keys()].filter((n) => !dots.some((o) => o.num === n)))).sort((a, b) => a.y - b.y).slice(0, 1)) {
    await p.touchscreen.tap(d.x, d.y);
    await p.waitForTimeout(100);
    ok('touch: a tap on a pale dot names it', (await p.textContent('#domain .tip')).includes(' · ') && await p.isVisible('#domain .tip'), await p.textContent('#domain .tip'));
  }

  await checkList(p, 'touch', tap);
  await show(p, '#stage');
  const three = easy(await map(p));
  for (const d of three) {
    const now = (await map(p)).find((x) => x.num === d.num);
    await p.touchscreen.tap(now.x, now.y);
    await p.waitForTimeout(120);
    const t = await title(p);
    ok(`touch: tap on dot ${d.num} opens its card`, t?.includes(String(d.num)), JSON.stringify([t, now, apart(await map(p), now)]));
    await p.screenshot({ path: `${out}/card-touch.png` });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(500); // two quick taps would be a double tap, which resets
  }
  await p.locator('#volcano').scrollIntoViewIfNeeded();
  await p.waitForSelector('#volcano.live');
  await checkSearch(p, 'touch', tap);
  const v = await p.locator('#volcano').boundingBox();
  let got = null;
  for (let i = 0; i < 6 && !got; i++) { await p.touchscreen.tap(v.x + v.width * (0.7 + i * 0.03), v.y + v.height * 0.7); await p.waitForTimeout(80); got = await title(p, '#volcano'); }
  ok('touch: tap on a volcano dot opens its card', !!got, got ?? '');
  await p.screenshot({ path: `${out}/volcano-touch.png` });
  await p.context().close();
}

const only = process.argv[3];
const jobs = [...HOSTS.flatMap((h) => [directions, motion, hits].map((t) => [`${t.name}${h}`, () => t(h)])), ...[mouseDots, mouseHidden, mousePanels, touch].map((t) => [t.name, t])].filter(([n]) => !only || n.includes(only));
const work = async () => { while (jobs.length) { const [n, t] = jobs.shift(); await t().catch((e) => ok(n, false, e.message.split('\n').slice(0, 3).join(' '))); } };
await Promise.all([work(), work(), work(), work()]);
// Timed alone, so the other pages do not slow it down.
if (!only || 'together'.includes(only)) await together().catch((e) => ok('together', false, e.message));
await browser.close();
site.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exitCode = failed ? 1 : 0;
