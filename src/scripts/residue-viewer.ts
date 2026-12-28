/**
 * Rotation, hover, click and list behaviour for a HER2 drawing. Shared by the hero (Three.js) and the
 * Proteins panel (2D canvas). The drawing only gets an orientation, so nothing here can move it off its centre.
 */
import { createCard, createTip } from './card';
import { type Ball, between, facing, type Quat, seen, toScreen, turn, turnBy, type View } from './projection';
import { cardFor, label, type Residue } from './residues';

export interface Drawing {
  /** Draw one frame. Returns true while it still has its own animation to play. */
  draw(q: Quat, dt: number, marked: { hover: number | null; pinned: number | null }): boolean;
  resize(w: number, h: number, pad: number): View;
  /** False while the dots are not on screen yet. */
  ready(): boolean;
  /** Skip to the end of any opening animation. */
  finish(): void;
}

interface Options {
  host: HTMLElement;
  drawing: Drawing;
  residues: Residue[];
  solids: Ball[];
  dotRadius: number;
  /** The view it opens on, and goes back to on a double click or R. */
  start: Quat;
  /** How near the pointer must be, in px, to a contact dot and to any other residue. */
  reach: { dot: number; other: number };
}

const TURN_MS = 40_000;
const RESUME_MS = 3000;
const DRAG_PX = 5;
const VISIBLE = 0.4;
const FULL = Math.PI * 2;
const KEY_STEP = Math.PI / 18;
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function createResidueViewer({ host, drawing, residues, solids, dotRadius, start, reach }: Options) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dots = residues.filter((r) => r.contact);
  const everything = [...solids, ...dots.map((d) => ({ p: d.p, r: dotRadius }))];
  const card = createCard(host, () => { pinned = null; dirty = true; });
  const tip = createTip(host);

  // The part of the figure that turns: a circle as large as the bounding sphere. A finger that lands
  // outside it scrolls the page as usual.
  const grab = document.createElement('div');
  grab.className = 'grab';
  grab.tabIndex = 0;
  grab.setAttribute('role', 'application');
  grab.setAttribute('aria-roledescription', 'rotatable structure');
  grab.setAttribute('aria-label', `${host.dataset.label ?? ''}. Arrow keys turn it, R resets it.`);
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = 'Drag to rotate';
  host.querySelector('canvas')!.after(grab, hint);

  const size = () => {
    const [w, h] = [host.clientWidth || 1, host.clientHeight || 1];
    // The bottom padding is the room the caption needs, so the protein never turns into it.
    const v = drawing.resize(w, h, parseFloat(getComputedStyle(host).paddingBottom) || 0);
    grab.style.width = grab.style.height = `${v.round * 2}px`;
    hint.style.top = `${h / 2 + v.round}px`;
    return v;
  };
  let view: View = size();
  let q = start;
  /** Left over from a drag: radians per ms about the screen's x and y axes. */
  let glide = { x: 0, y: 0 };
  let pace = 0; // how far the automatic turning has eased in, 0 to 1
  let released = -Infinity;
  let drag: { id: number; x: number; y: number; lastX: number; lastY: number; at: number; moved: boolean } | null = null;
  let dragged = false;
  let turning: { from: Quat; to: Quat; start: number } | null = null;
  let hover: Residue | null = null;
  let tapped: Residue | null = null; // a tap does what hover does, and stays until the next tap
  let pinned: Residue | null = null;
  let mouse: { x: number; y: number } | null = null;
  let letGo: { x: number; y: number } | null = null; // where a drag ended, until the pointer leaves that spot
  let dirty = true;

  const where = (r: Residue) => toScreen(turn(r.p, q), view);
  const visible = (r: Residue, at = q) => seen({ p: r.p, r: r.contact ? dotRadius : 0.9 }, everything, at, view);
  const onProtein = (p: { x: number; y: number }) => Math.hypot(p.x - view.w / 2, p.y - view.h / 2) < view.round;

  /** Turn as if the near side had been pushed this many pixels across the screen. */
  const push = (dx: number, dy: number) => { q = turnBy(q, [dy, dx, 0], Math.hypot(dx, dy) / view.round); dirty = true; };
  function turnTo(to: Quat) {
    glide = { x: 0, y: 0 };
    pace = 0;
    if (still) { q = to; dirty = true; } else turning = { from: q, to, start: performance.now() };
  }
  function reset() {
    card.close();
    tapped = null;
    turnTo(start);
    released = performance.now();
  }

  /** Nearest residue whose (invisible, larger) hit area covers the point, leaving out those behind the protein. */
  function pick(x: number, y: number, extra: number, list: Residue[]) {
    return list
      .map((r) => { const s = where(r); return { r, d: Math.hypot(s.x - x, s.y - y) - (r.contact ? 3 : 0), room: (r.contact ? reach.dot : reach.other) + extra }; })
      .filter((h) => h.d <= h.room)
      .sort((a, b) => a.d - b.d)
      .find((h) => visible(h.r) >= VISIBLE)?.r ?? null;
  }
  const at = (e: MouseEvent) => { const b = host.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };

  function pin(r: Residue, from: HTMLElement | null = null) {
    pinned = r;
    glide = { x: 0, y: 0 };
    pace = 0;
    tapped = null;
    tip.hide();
    card.open(cardFor(r), from);
    dirty = true;
  }

  /** Turn to a residue and open its card. Tries nearby angles when the protein would be in the way. */
  function choose(num: number, from: HTMLElement) {
    const r = dots.find((d) => d.num === num);
    if (!r) return;
    drawing.finish();
    const front = facing(r.p, q);
    let best = { to: front, score: -1 };
    for (const tilt of [0, 15, 30, 45, 60]) {
      for (let k = 0; k < (tilt ? 8 : 1); k++) {
        const to = turnBy(front, [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4), 0], (tilt * Math.PI) / 180);
        const score = visible(r, to);
        if (score > best.score + 0.01) best = { to, score };
      }
      if (best.score >= 0.85) break;
    }
    turnTo(best.to);
    pin(r, from);
  }

  host.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (e.button !== 0 || !e.isPrimary || e.target !== grab) return;
    const { x, y } = at(e);
    drag = { id: e.pointerId, x, y, lastX: x, lastY: y, at: e.timeStamp, moved: false };
    turning = null;
    glide = { x: 0, y: 0 };
  });
  host.addEventListener('pointermove', (e) => {
    const { x, y } = at(e);
    if (e.pointerType === 'mouse') mouse = card.el.contains(e.target as Node) ? null : { x, y };
    if (letGo && Math.hypot(x - letGo.x, y - letGo.y) > 12) letGo = null;
    if (!drag || drag.id !== e.pointerId) { dirty = true; return; }
    if (!drag.moved) {
      if (Math.hypot(x - drag.x, y - drag.y) <= DRAG_PX) return;
      drag.moved = dragged = true;
      pace = 0;
      tapped = null;
      host.setPointerCapture(e.pointerId);
      host.classList.add('dragging');
      hint.hidden = true;
      tip.hide();
    }
    const [dx, dy] = [x - drag.lastX, y - drag.lastY];
    push(dx, dy);
    const per = Math.max(1, e.timeStamp - drag.at) * view.round;
    glide = { x: 0.6 * glide.x + 0.4 * (dy / per), y: 0.6 * glide.y + 0.4 * (dx / per) };
    drag.lastX = x;
    drag.lastY = y;
    drag.at = e.timeStamp;
  });
  const release = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const speed = Math.hypot(glide.x, glide.y);
    const keep = still || !drag.moved || e.timeStamp - drag.at > 90 ? 0 : Math.min(1, 0.002 / (speed || 1));
    glide = { x: glide.x * keep, y: glide.y * keep };
    if (drag.moved) { released = performance.now(); letGo = at(e); }
    drag = null;
    host.classList.remove('dragging');
  };
  for (const t of ['pointerup', 'pointercancel'] as const) host.addEventListener(t, release);
  // A touch starts out captured by the circle, which loses it when the host takes over. Only the host's own loss counts.
  host.addEventListener('lostpointercapture', (e) => { if (e.target === host) release(e); });
  host.addEventListener('pointerleave', () => { mouse = null; dirty = true; });
  host.addEventListener('click', (e) => {
    if (dragged || card.el.contains(e.target as Node) || !drawing.ready()) return;
    const { x, y } = at(e);
    const touch = (e as PointerEvent).pointerType === 'touch';
    const hit = pick(x, y, touch ? 6 : 0, residues);
    if (hit?.contact) { pin(hit); return; }
    card.close();
    tapped = touch ? hit : null;
    dirty = true;
  });
  grab.addEventListener('dblclick', reset);
  grab.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const way = KEYS[e.key];
    if (way) {
      e.preventDefault();
      turning = null;
      pace = 0;
      q = turnBy(q, [way[1], way[0], 0], KEY_STEP);
      released = performance.now();
      hint.hidden = true;
      dirty = true;
    } else if (e.key.toLowerCase() === 'r') reset();
  });

  function look() {
    const over = mouse && !drag && !(letGo && pace) && drawing.ready() ? pick(mouse.x, mouse.y, 0, residues) : null;
    hover = drag ? null : over ?? tapped;
    host.classList.toggle('on-dot', !!hover?.contact);
    if (!hover || hover === pinned) { tip.hide(); return; }
    const s = where(hover);
    tip.show(label(hover), s.x, s.y - dotRadius * s.scale);
  }

  let playing = true;
  function step(now: number, dt: number) {
    if (turning) {
      const t = Math.min(1, (now - turning.start) / 750);
      q = between(turning.from, turning.to, t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
      if (t === 1) { q = turning.to; turning = null; }
      dirty = true;
    } else if (!drag) {
      const speed = Math.hypot(glide.x, glide.y);
      if (speed > 1e-6) {
        q = turnBy(q, [glide.x, glide.y, 0], speed * dt);
        const fade = Math.exp(-dt / 300);
        glide = { x: glide.x * fade, y: glide.y * fade };
        dirty = true;
      }
      // Goes on from wherever it was left. The near side moves from right to left.
      // The pointer holds it still, except right after a drag, when it is only there because the drag ended there.
      const go = !still && !pinned && !tapped && !(mouse && !letGo && (hover || onProtein(mouse))) && now - released > RESUME_MS;
      pace += ((go ? 1 : 0) - pace) * Math.min(1, dt / (go ? 350 : 80));
      if (!go && pace < 0.01) pace = 0;
      if (pace) { q = turnBy(q, [0, 1, 0], -(FULL / TURN_MS) * dt * pace); dirty = true; }
    }
    if (!dirty && !playing) return;
    dirty = false;
    look();
    playing = drawing.draw(q, dt, { hover: hover?.num ?? null, pinned: pinned?.num ?? null });
    if (pinned) card.place(where(pinned), visible(pinned) < VISIBLE, dots.map(where));
    host.dataset.turn = q.map((n) => n.toFixed(5)).join(' ');
    host.dataset.frames = String(Number(host.dataset.frames ?? 0) + 1);
  }

  let onScreen = false;
  let frame = 0;
  let last = 0;
  const loop = (now: number) => {
    step(now, last ? Math.min(now - last, 50) : 0);
    last = now;
    frame = requestAnimationFrame(loop);
  };
  const update = () => {
    const run = onScreen && !document.hidden;
    if (run && !frame) { last = 0; frame = requestAnimationFrame(loop); }
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
    host.dataset.running = String(run);
  };
  const seenBy = new IntersectionObserver(([e]) => { onScreen = !!e?.isIntersecting; update(); });
  seenBy.observe(host);
  document.addEventListener('visibilitychange', update);
  // Resizing empties the canvas, so draw again at once: waiting for the next frame would show a blank one.
  new ResizeObserver(() => { view = size(); dirty = true; step(performance.now(), 0); }).observe(host);
  addEventListener('redraw', () => { dirty = true; }); // used by scripts/checks/interact.mjs

  return {
    choose,
    stop() { seenBy.disconnect(); onScreen = false; update(); card.close(); tip.hide(); grab.remove(); hint.remove(); },
  };
}

/** The "List the 19 residues" button and its list. Arrow keys, Home and End move; Esc closes. */
export function setUpList(root: HTMLElement, choose: (num: number, from: HTMLElement) => void) {
  const button = root.querySelector<HTMLButtonElement>('[data-list-toggle]')!;
  const list = root.querySelector<HTMLElement>('[data-list]')!;
  const items = [...list.querySelectorAll<HTMLButtonElement>('button')];
  const toggle = (open: boolean) => {
    list.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => { toggle(!!list.hidden); if (!list.hidden) items[0]?.focus(); });
  list.addEventListener('keydown', (e) => {
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const n = items.length;
    const to: Record<string, number> = { ArrowDown: (i + 1) % n, ArrowRight: (i + 1) % n, ArrowUp: (i + n - 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 };
    if (e.key in to) { e.preventDefault(); items[to[e.key]!]!.focus(); }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); toggle(false); button.focus(); }
  });
  document.addEventListener('click', (e) => { if (!list.hidden && !root.contains(e.target as Node)) toggle(false); });
  for (const item of items) item.addEventListener('click', () => { toggle(false); choose(Number(item.dataset.num), button); });
}
