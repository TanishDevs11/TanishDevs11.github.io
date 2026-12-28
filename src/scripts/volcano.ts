/** Disease panel: the sampled volcano plot, with hover, a pinned card and a gene search. */
import data from '../data/volcano.json';
import { createCard, createTip } from './card';
import { sharpen, tokens } from './colors';

type Row = [id: number, symbol: string, fold: number, padj: number, group: number];
interface Gene { ensembl: string; name: string; symbol: string; fold: number; padj: number; group: number; x: number; y: number }

const FLOOR = 300; // everything stored as 0 sits in a band above this line
const TOP = 310;
const BAND = 44; // px
const PAD = { left: 38, right: 10, top: 6, bottom: 24 };
const GROUPS = ['', 'Matrix or collagen gene: signal that held up', 'Olfactory receptor: cohort artefact'];

const genes: Gene[] = (data.genes as Row[]).map(([id, symbol, fold, padj, group]) => {
  const ensembl = `ENSG${String(id).padStart(11, '0')}`;
  return { ensembl, symbol, name: symbol || ensembl, fold, padj, group, x: 0, y: 0 };
});
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(2)}`;
const pText = (p: number) => (p === 0 ? 'below 1e-300' : p < 0.001 ? p.toExponential(1) : String(Number(p.toPrecision(2))));

export function initVolcano(host: HTMLElement, search: HTMLFormElement, legend: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', host.dataset.label ?? '');
  host.prepend(canvas);
  host.classList.add('live');
  const card = createCard(host, () => { pinned = null; draw(); });
  const mark = createTip(host);
  const tip = createTip(host);
  mark.el.classList.add('mark-label');

  let colors = tokens();
  let g: CanvasRenderingContext2D;
  let [w, h] = [1, 1];
  let hover: Gene | null = null;
  let pinned: Gene | null = null;
  let found: Gene | null = null;
  let group = 0; // the legend entry being pointed at
  let held = 0; // or chosen with a click, a tap or the keyboard
  let k = 1; // dots grow a little with the plot

  const x0 = Math.floor(Math.min(...genes.map((n) => n.fold))) - 0.5;
  const x1 = Math.ceil(Math.max(...genes.map((n) => n.fold))) + 0.5;
  const px = (fold: number) => PAD.left + ((fold - x0) / (x1 - x0)) * (w - PAD.left - PAD.right);
  const py = (score: number) => h - PAD.bottom - (score / TOP) * (h - PAD.bottom - PAD.top - BAND);

  function layout() {
    w = host.clientWidth || 1;
    h = host.clientHeight || 1;
    k = Math.max(1, Math.min(1.7, Math.sqrt((w * h) / 180000)));
    hover = null;
    g = sharpen(canvas, w, h);
    // Genes with padj 0 have no height of their own, so they are spread inside the band to stay apart.
    const placed: Gene[] = [];
    const rows = [0.5, 0.2, 0.8, 0.35, 0.65].map((t) => PAD.top + 4 + t * (BAND - 8));
    for (const n of [...genes].sort((a, b) => b.group - a.group || a.fold - b.fold)) {
      n.x = px(n.fold);
      if (n.padj > 0) { n.y = py(-Math.log10(n.padj)); continue; }
      const room = (y: number) => Math.min(99, ...placed.map((q) => Math.hypot(q.x - n.x, q.y - y)));
      n.y = rows.find((y) => room(y) >= 7 * k) ?? rows.reduce((a, b) => (room(b) > room(a) ? b : a));
      placed.push(n);
    }
    draw();
  }

  function dot(n: Gene, r: number) {
    g.beginPath();
    if (n.group === 2) { g.moveTo(n.x, n.y - r - 1); g.lineTo(n.x + r + 1, n.y); g.lineTo(n.x, n.y + r + 1); g.lineTo(n.x - r - 1, n.y); g.closePath(); }
    else g.arc(n.x, n.y, r, 0, Math.PI * 2);
  }

  function draw() {
    g.clearRect(0, 0, w, h);
    g.font = `12px ${getComputedStyle(document.documentElement).getPropertyValue('--mono')}`;
    g.lineWidth = 1;
    g.strokeStyle = colors.line;
    g.fillStyle = colors.muted;
    const rule = (ax: number, ay: number, bx: number, by: number, dash: number[] = []) => { g.setLineDash(dash); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); };
    const base = Math.round(h - PAD.bottom) + 0.5;
    rule(PAD.left, base, w - PAD.right, base);
    rule(px(0), PAD.top, px(0), base);
    rule(PAD.left, PAD.top + BAND, w - PAD.right, PAD.top + BAND, [3, 4]);
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (const t of [0, 100, 200, FLOOR]) g.fillText(String(t), PAD.left - 6, py(t) + (t === FLOOR ? 3 : 0));
    g.fillText('>300', PAD.left - 6, PAD.top + BAND / 2);
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (let t = Math.ceil(x0 / 5) * 5; t <= x1; t += 5) g.fillText(String(t).replace('-', '−'), px(t), base + 7);

    const lit = group || held;
    for (const which of [0, 2, 1]) for (const n of genes) {
      if (n.group !== which) continue;
      dot(n, (which ? 3.2 : 1.7) * k * (lit && lit === which ? 1.4 : 1));
      g.fillStyle = g.strokeStyle = [colors.data, colors.holds, colors.fails][which]!;
      g.globalAlpha = lit && lit !== which ? 0.14 : which ? 1 : 0.75;
      if (which === 2) { g.lineWidth = 1.6; g.stroke(); } else g.fill();
    }
    g.globalAlpha = 1;
    for (const n of new Set([found, hover, pinned])) {
      if (!n) continue;
      g.fillStyle = g.strokeStyle = [colors.text, colors.holds, colors.fails][n.group]!;
      dot(n, 4.5 * k);
      g.fill();
      g.strokeStyle = colors.text;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(n.x, n.y, 4.5 * k + 5, 0, Math.PI * 2);
      g.stroke();
    }
    if (found && found !== pinned) mark.show(found.name, found.x, found.y); else mark.hide();
    if (hover && hover !== pinned) { mark.hide(); tip.show(`${hover.name}\nlog2 fold change ${signed(hover.fold)}\nadjusted p-value ${pText(hover.padj)}`, hover.x, hover.y - 4 * k); } else tip.hide();
    if (pinned) card.place(pinned);
  }

  const near = (e: MouseEvent, reach: number) => {
    const b = host.getBoundingClientRect();
    const [x, y] = [e.clientX - b.left, e.clientY - b.top];
    const score = (n: Gene) => Math.hypot(n.x - x, n.y - y);
    const best = genes.reduce((a, n) => (score(n) < score(a) ? n : a));
    return score(best) <= reach ? best : null;
  };
  function pin(n: Gene, from: HTMLElement | null = null) {
    pinned = n;
    card.open({
      title: n.name,
      lines: [
        { text: `log2 fold change ${signed(n.fold)}` },
        { text: `Adjusted p-value ${pText(n.padj)}` },
        ...(n.group ? [{ text: GROUPS[n.group]!, muted: true }] : n.symbol ? [] : [{ text: 'No gene symbol in the results table', muted: true }]),
      ],
      link: { label: 'View gene', href: `https://www.ensembl.org/Homo_sapiens/Gene/Summary?g=${n.ensembl}` },
    }, from);
    draw();
  }
  host.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const next = card.el.contains(e.target as Node) ? null : near(e, 12);
    if (next !== hover) { hover = next; host.classList.toggle('on-dot', !!hover); draw(); }
  });
  host.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });
  host.addEventListener('click', (e) => {
    if (card.el.contains(e.target as Node)) return;
    const hit = near(e, (e as PointerEvent).pointerType === 'touch' ? 20 : 12);
    if (hit) pin(hit); else card.close();
  });

  // Pointing at a legend entry lights up that group. A click, tap or Enter keeps it lit.
  for (const b of legend.querySelectorAll<HTMLButtonElement>('button')) {
    const mine = Number(b.dataset.group);
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { group = mine; draw(); } });
    b.addEventListener('pointerleave', () => { group = 0; draw(); });
    b.addEventListener('click', () => {
      held = held === mine ? 0 : mine;
      for (const o of legend.querySelectorAll('button')) o.setAttribute('aria-pressed', String(Number(o.dataset.group) === held));
      draw();
    });
  }

  const input = search.querySelector('input')!;
  const status = search.querySelector<HTMLElement>('[role=status]')!;
  let wait = 0;
  function look() {
    const q = input.value.trim().toUpperCase();
    found = q ? genes.find((n) => n.symbol.toUpperCase() === q || n.ensembl === q) ?? null : null;
    clearTimeout(wait);
    if (!q) status.textContent = '';
    else if (found) status.textContent = `${found.name}: ${signed(found.fold)}, adjusted p ${pText(found.padj)}. Press Enter for its card.`;
    // Give someone still typing a moment before telling them it is missing.
    else wait = window.setTimeout(() => {
      const starts = genes.filter((n) => n.symbol.toUpperCase().startsWith(q)).map((n) => n.symbol);
      status.textContent = starts.length
        ? `In the sample: ${starts.slice(0, 4).join(', ')}${starts.length > 4 ? ` and ${starts.length - 4} more` : ''}.`
        : `${input.value.trim()} is not in this sample of ${genes.length.toLocaleString('en')} genes.`;
    }, 250);
    draw();
  }
  input.addEventListener('input', () => { card.close(); look(); });
  search.addEventListener('submit', (e) => { e.preventDefault(); look(); if (found) pin(found, input); });

  addEventListener('themechange', () => { colors = tokens(); draw(); });
  document.fonts.ready.then(() => draw());
  new ResizeObserver(layout).observe(host);
  layout();
}
