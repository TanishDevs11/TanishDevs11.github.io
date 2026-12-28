import type { GROUND } from '../data/theme';

const stage = document.getElementById('stage');
const list = document.getElementById('hero-list');
const theme = () => document.documentElement.dataset.theme as keyof typeof GROUND;

/** No WebGL: a picture of the same pose. The list still opens each card, without turning anything. */
async function showStill() {
  const img = document.getElementById('still') as HTMLImageElement | null;
  if (!stage || !img) return;
  const sync = () => { img.src = img.dataset[theme()] ?? img.src; };
  sync();
  stage.querySelector('canvas')?.remove();
  stage.classList.add('fallback');
  addEventListener('themechange', sync);
  if (!list) return;
  const [{ createCard }, { setUpList }, { cardFor, contactResidues }] = await Promise.all([import('./card'), import('./residue-viewer'), import('./residues')]);
  const card = createCard(stage, () => {});
  stage.addEventListener('click', (e) => { if (!card.el.contains(e.target as Node)) card.close(); });
  setUpList(list, (num, from) => { card.open(cardFor(contactResidues.find((r) => r.num === num)!), from); card.place(null); });
}

async function start(stage: HTMLElement) {
  const [{ createHeroScene, DOT, START, TUBE }, { createResidueViewer, setUpList }, { segments, solidsOf }] =
    await Promise.all([import('./hero-scene'), import('./residue-viewer'), import('./residues')]);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  // Reduced motion starts with everything in place. Dragging still works.
  const scene = createHeroScene(canvas, matchMedia('(prefers-reduced-motion: reduce)').matches);
  addEventListener('themechange', () => scene.setTheme());
  const viewer = createResidueViewer({
    host: stage, drawing: scene, residues: segments.flatMap((s) => s.residues), solids: solidsOf(segments.map((s) => s.ca), TUBE),
    dotRadius: DOT, start: START, reach: { dot: 18, other: 12 },
  });
  let choose = viewer.choose;
  if (list) setUpList(list, (num, from) => choose(num, from));
  canvas.addEventListener('webglcontextlost', () => { viewer.stop(); choose = () => {}; void showStill(); });
  requestAnimationFrame(() => canvas.classList.add('on'));
}

export function initHero() {
  if (!stage) return;
  // A software renderer would drop frames all the way through, so it gets the still.
  const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!probe) return void showStill();
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const go = () => start(stage).catch(showStill);
  const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 200));
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });
}
