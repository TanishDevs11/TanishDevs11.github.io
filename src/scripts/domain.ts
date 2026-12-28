/** Proteins panel: HER2 domain IV as a thin line, drawn from the same data and driven by the same viewer as the hero. */
import { mix, sharpen, tokens } from './colors';
import { enclose, fitView, smooth, toScreen, turn, UPRIGHT, type Vec, type View } from './projection';
import { createResidueViewer, setUpList, type Drawing } from './residue-viewer';
import { DOMAIN_IV, segments } from './residues';

const DOT = 0.85; // Å
const PER = 5;
const LEAN = -0.4;

export function initDomain(host: HTMLElement, list: HTMLElement | null) {
  const cut = segments
    .map((s) => ({ ca: s.ca.filter((_, i) => s.residues[i]!.num >= DOMAIN_IV), residues: s.residues.filter((r) => r.num >= DOMAIN_IV) }))
    .filter((s) => s.ca.length > 1);
  // Its own middle is the pivot here, not the middle of the whole complex.
  const all = cut.flatMap((s) => s.ca);
  const { centre: mid, radius } = enclose(all);
  // Leaned a little further than in the hero, once, so the chain fills the panel and crosses itself less.
  const shift = (p: Vec): Vec => {
    const [x, y] = [p[0] - mid[0], p[1] - mid[1]];
    return [x * Math.cos(LEAN) - y * Math.sin(LEAN), x * Math.sin(LEAN) + y * Math.cos(LEAN), p[2] - mid[2]];
  };
  const parts = cut.map((s) => ({ line: smooth(s.ca.map(shift), PER), residues: s.residues.map((r) => ({ ...r, p: shift(r.p) })) }));
  const residues = parts.flatMap((s) => s.residues);

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  host.classList.add('live');
  let g: CanvasRenderingContext2D;
  let view: View;
  let colors = tokens();
  const end = residues.at(-1)!.num;
  const mixed = (t: number) => mix(...colors.chain, t);
  addEventListener('themechange', () => { colors = tokens(); });

  const drawing: Drawing = {
    ready: () => true,
    finish() {},
    resize(w, h, pad) {
      g = sharpen(canvas, w, h);
      view = fitView(w, h, radius + 2.5, pad);
      return view;
    },
    draw(q, _dt, marked) {
      g.clearRect(0, 0, view.w, view.h);
      g.lineCap = 'round';
      // Far things are dimmer and drawn first.
      const near = (z: number) => 0.55 + 0.45 * Math.min(1, Math.max(0, (z + radius) / (2 * radius)));
      const jobs: { z: number; run(): void }[] = [];
      // The hero's cyan to blue, over this domain alone, so the whole range is used here too.
      const shade = (num: number) => (num - DOMAIN_IV) / (end - DOMAIN_IV);
      for (const part of parts) {
        const pts = part.line.map((p) => toScreen(turn(p, q), view));
        for (let i = 0; i + 1 < pts.length; i++) {
          const [a, b] = [pts[i]!, pts[i + 1]!];
          jobs.push({ z: a.z, run() {
            g.strokeStyle = mix(colors.ground, mixed(shade(part.residues[Math.min(part.residues.length - 1, Math.round(i / PER))]!.num)), near(a.z));
            g.lineWidth = (1 + 0.6 * near(a.z)) * Math.min(1.5, Math.max(1, view.h / 420));
            g.beginPath();
            g.moveTo(a.x, a.y);
            g.lineTo(b.x, b.y);
            g.stroke();
          } });
        }
        for (const r of part.residues) {
          const s = toScreen(turn(r.p, q), view);
          const on = r.num === marked.pinned || r.num === marked.hover;
          const size = r.contact ? DOT * s.scale * (on ? 1.6 : 1) : on ? DOT * s.scale : Math.max(2, 0.27 * s.scale);
          jobs.push({ z: s.z + 0.2, run() {
            g.fillStyle = r.contact ? mix(colors.ground, colors.holds, on ? 1 : 0.5 + 0.5 * near(s.z)) : on ? colors.text : mix(colors.ground, mixed(shade(r.num)), near(s.z));
            g.beginPath();
            g.arc(s.x, s.y, size, 0, Math.PI * 2);
            g.fill();
          } });
        }
      }
      jobs.sort((a, b) => a.z - b.z).forEach((j) => j.run());
      return false;
    },
  };
  const viewer = createResidueViewer({
    host, drawing, residues, solids: parts.flatMap((s) => s.line.map((p) => ({ p, r: 0.12 }))), dotRadius: DOT, start: UPRIGHT, reach: { dot: 22, other: 20 },
  });
  if (list) setUpList(list, viewer.choose);
}
