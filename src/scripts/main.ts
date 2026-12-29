import { site } from '../data/site';
import { initHero } from './hero';

const $ = <T extends Element>(sel: string, from: ParentNode = document) => from.querySelector<T>(sel);
const $$ = <T extends Element>(sel: string, from: ParentNode = document) => [...from.querySelectorAll<T>(sel)];

/* ---------- toast, email ---------- */
const toast = $<HTMLElement>('#toast')!;
let toastTimer = 0;
function say(text: string) {
  // A modal dialog makes the rest of the page inert, so the message moves inside it.
  ($('dialog[open]') ?? document.body).append(toast);
  toast.textContent = text;
  toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('on'), 2400);
}

const EMAIL = site.email;
async function copyEmail() {
  try {
    await navigator.clipboard.writeText(EMAIL);
    say('Email address copied');
  } catch {
    say(`Could not copy. It is ${EMAIL}`);
  }
}
$('[data-copy-email]')?.addEventListener('click', copyEmail);
if (/Mac|iPhone|iPad/.test(navigator.platform)) $$('[data-mod]').forEach((el) => { el.textContent = '⌘'; });

/* ---------- menu: mark the section on screen ---------- */
{
  const links = new Map($$<HTMLAnchorElement>('.nav-links a[href^="#"]').map((a) => [a.hash.slice(1), a]));
  // A thin band a little above the middle of the window. Whichever section crosses it is the current one.
  const spy = new IntersectionObserver((seen) => {
    for (const e of seen) {
      const link = links.get(e.target.id);
      if (e.isIntersecting) link?.setAttribute('aria-current', 'true'); else link?.removeAttribute('aria-current');
    }
  }, { rootMargin: '-40% 0px -59% 0px' });
  for (const id of links.keys()) { const s = document.getElementById(id); if (s) spy.observe(s); }
}

/* ---------- dialog ---------- */
function setUpDialog(dialog: HTMLDialogElement) {
  $('[data-close]', dialog)?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // backdrop
  // Keep Tab inside the dialog
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const stops = $$<HTMLElement>('a[href], button, input, summary', dialog).filter((el) => el.offsetParent);
    const first = stops[0];
    const last = stops.at(-1);
    if (e.shiftKey && (document.activeElement === first || !stops.includes(document.activeElement as HTMLElement))) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  });
}

/* ---------- command palette ---------- */
const palette = $<HTMLDialogElement>('#palette')!;
const input = $<HTMLInputElement>('#palette-input')!;
const options = $$<HTMLElement>('[role="option"]', palette);
let active: HTMLElement | undefined;

const shown = () => options.filter((o) => !o.hidden);
function select(next: HTMLElement | undefined) {
  active?.setAttribute('aria-selected', 'false');
  active = next;
  if (!next) { input.removeAttribute('aria-activedescendant'); return; }
  next.setAttribute('aria-selected', 'true');
  input.setAttribute('aria-activedescendant', next.id);
  next.scrollIntoView({ block: 'nearest' });
}
function filterPalette() {
  const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
  for (const o of options) {
    const text = `${o.dataset.label} ${o.parentElement?.getAttribute('aria-label')}`.toLowerCase();
    o.hidden = !words.every((w) => text.includes(w));
  }
  const list = shown();
  $<HTMLElement>('.palette-empty', palette)!.hidden = list.length > 0;
  select(list[0]);
}
function openPalette() {
  if (palette.open) return palette.close();
  viewer?.close();
  input.value = '';
  filterPalette();
  palette.showModal();
  input.focus();
}
function run(option: HTMLElement | undefined) {
  if (!option) return;
  const { href, tab, action } = option.dataset;
  palette.close();
  if (action === 'copy') { void copyEmail(); return; }
  if (!href) return;
  if (tab !== undefined) { window.open(href, '_blank', 'noopener,noreferrer'); return; }
  const target = href.startsWith('#') ? $<HTMLElement>(href) : null;
  if (!target) { location.href = href; return; }
  // Move, and put focus on the section
  history.replaceState(null, '', href);
  target.scrollIntoView();
  const heading = $<HTMLElement>('h1, h2', target);
  heading?.setAttribute('tabindex', '-1');
  heading?.focus({ preventScroll: true });
}
setUpDialog(palette);
$$('[data-open-palette]').forEach((b) => b.addEventListener('click', openPalette));
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
});
input.addEventListener('input', filterPalette);
input.addEventListener('keydown', (e) => {
  const list = shown();
  const i = active ? list.indexOf(active) : -1;
  const moves: Record<string, number> = { ArrowDown: (i + 1) % list.length, ArrowUp: (i - 1 + list.length) % list.length, PageDown: Math.min(i + 6, list.length - 1), PageUp: Math.max(i - 6, 0) };
  if (e.key in moves) { e.preventDefault(); select(list[moves[e.key]!]); }
  else if (e.key === 'Enter') { e.preventDefault(); run(active); }
});
options.forEach((o) => {
  o.addEventListener('click', () => run(o));
  o.addEventListener('pointermove', () => { if (o !== active) select(o); });
});

/* ---------- tabs ---------- */
for (const box of $$<HTMLElement>('[data-tabs]')) {
  const tabs = $$<HTMLButtonElement>('[role="tab"]', box);
  const show = (tab: HTMLButtonElement, focus: boolean) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')!)?.toggleAttribute('data-active', on);
    }
    if (focus) tab.focus({ preventScroll: true });
    const bar = tab.parentElement!;
    bar.scrollTo({ left: tab.offsetLeft - bar.offsetLeft - 24 });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => show(tab, false));
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const to: Record<string, number> = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 };
      if (e.key in to) { e.preventDefault(); show(tabs[to[e.key]!]!, true); }
    });
  });
}

/* ---------- lab figures ---------- */
const splitFig = $<HTMLElement>('#split-fig');
splitFig?.addEventListener('change', (e) => { splitFig.dataset.split = (e.target as HTMLInputElement).value; });
{
  // Browsers may restore a radio after a reload
  const checked = splitFig && $<HTMLInputElement>('input:checked', splitFig);
  if (splitFig && checked) splitFig.dataset.split = checked.value;
}
const wipe = $<HTMLElement>('#wipe');
const slider = wipe && $<HTMLInputElement>('input', wipe);
if (wipe && slider) {
  const sync = () => {
    wipe.style.setProperty('--at', `${slider.value}%`);
    slider.setAttribute('aria-valuetext', `${slider.value}% before, ${100 - Number(slider.value)}% after`);
  };
  slider.addEventListener('input', sync);
  sync();
}

/* ---------- project filter ---------- */
const filterButtons = $$<HTMLButtonElement>('[data-filter]');
const rows = $$<HTMLElement>('.row[data-area]');
function filterProjects(area: string) {
  for (const b of filterButtons) b.setAttribute('aria-pressed', String(b.dataset.filter === area));
  for (const r of rows) r.hidden = area !== 'All' && r.dataset.area !== area;
  const n = rows.filter((r) => !r.hidden).length;
  const status = $('#filter-status');
  if (status) status.textContent = `${n} ${n === 1 ? 'project' : 'projects'} shown`;
}
filterButtons.forEach((b) => b.addEventListener('click', () => filterProjects(b.dataset.filter!)));
$$<HTMLElement>('[data-filter-link]').forEach((a) => a.addEventListener('click', () => filterProjects(a.dataset.filterLink!)));

/* ---------- gallery ---------- */
interface Shot { src: string; alt: string; width: number; height: number }
const viewer = $<HTMLDialogElement>('#viewer');
if (viewer) {
  const image = $<HTMLImageElement>('#viewer-img')!;
  const stage = $<HTMLElement>('#viewer-stage')!;
  let photos: Shot[] = [];
  let at = 0;
  let opener: HTMLElement | null = null;

  function show(i: number) {
    at = (i + photos.length) % photos.length;
    const p = photos[at]!;
    image.removeAttribute('src'); // so the last photo never sits under the wrong description
    Object.assign(image, { width: p.width, height: p.height, alt: p.alt, src: p.src });
    $('#viewer-count')!.textContent = photos.length > 1 ? `${at + 1} of ${photos.length}` : '';
  }
  const step = (by: number) => { if (photos.length > 1) show(at + by); };

  $$<HTMLButtonElement>('.shot').forEach((button) => button.addEventListener('click', () => {
    const card = button.closest('.event')!;
    opener = button;
    photos = JSON.parse(button.dataset.photos!) as Shot[];
    $('#viewer-title')!.textContent = $('h3', card)!.textContent;
    $('#viewer-meta')!.textContent = `${$('[data-date]', card)!.textContent}, ${$('.place', card)!.textContent}`;
    const link = $('.post', card)!.cloneNode(true) as HTMLElement;
    link.classList.remove('nojs-only');
    $('#viewer-link')!.replaceChildren(link);
    $<HTMLElement>('#viewer-move')!.hidden = photos.length < 2;
    // Tall enough for the tallest photo of the event, so the buttons stay put.
    stage.style.aspectRatio = String(Math.min(...photos.map((p) => p.width / p.height)));
    show(0);
    viewer.showModal();
  }));
  setUpDialog(viewer);
  viewer.addEventListener('close', () => opener?.focus());
  $$<HTMLButtonElement>('[data-step]', viewer).forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
  viewer.addEventListener('keydown', (e) => {
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (by && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); step(by); }
  });
  let from: { x: number; y: number } | null = null;
  stage.addEventListener('pointerdown', (e) => { from = e.isPrimary && e.pointerType !== 'mouse' && (visualViewport?.scale ?? 1) < 1.01 ? { x: e.clientX, y: e.clientY } : null; });
  // Claim a sideways swipe. Otherwise Chrome treats it as a flick and ignores a tap that follows quickly.
  stage.addEventListener('touchmove', (e) => {
    const p = e.touches[0]!;
    if (from && e.cancelable && e.touches.length === 1 && Math.abs(p.clientX - from.x) > Math.abs(p.clientY - from.y)) e.preventDefault();
  }, { passive: false });
  stage.addEventListener('pointercancel', () => { from = null; });
  stage.addEventListener('pointerup', (e) => {
    if (!from) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    from = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });
}
$('#events-all')?.addEventListener('click', (e) => {
  $('#events')!.classList.add('all');
  $<HTMLElement>('.event[data-more] .shot')?.focus();
  (e.currentTarget as HTMLElement).hidden = true;
});

/* ---------- résumé sheet ---------- */
const sheet = $<HTMLElement>('#sheet');
if (sheet) {
  let from: { x: number; y: number } | null = null;
  let moved = false;
  sheet.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; moved = false; });
  addEventListener('pointermove', (e) => {
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.hypot(dx, dy) > 6) { moved = true; sheet.classList.add('drag'); }
    const clamp = (n: number) => Math.max(-38, Math.min(38, n));
    sheet.style.setProperty('--ry', `${clamp(-16 + dx * 0.25)}deg`);
    sheet.style.setProperty('--rx', `${clamp(6 - dy * 0.2)}deg`);
  });
  const end = () => {
    if (!from) return;
    from = null;
    sheet.classList.remove('drag');
    sheet.style.removeProperty('--rx');
    sheet.style.removeProperty('--ry');
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  sheet.addEventListener('dragstart', (e) => e.preventDefault());
  sheet.addEventListener('click', (e) => { if (moved) e.preventDefault(); });
}

/* ---------- structure and volcano panels: loaded when they come near the screen ---------- */
function whenNear(el: HTMLElement | null, load: (el: HTMLElement) => Promise<void>) {
  if (!el) return;
  const watch = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { watch.disconnect(); void load(el); } }, { rootMargin: '600px' });
  watch.observe(el);
}
whenNear($('#domain'), async (el) => (await import('./domain')).initDomain(el, $('#domain-list')));
whenNear($('#volcano'), async (el) => (await import('./volcano')).initVolcano(el, $<HTMLFormElement>('#gene-search')!, $<HTMLElement>('#volcano-legend')!));

initHero();
