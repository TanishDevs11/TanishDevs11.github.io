import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, DoubleSide,
  Fog, Group, HemisphereLight, MathUtils, Mesh, MeshLambertMaterial, PerspectiveCamera,
  Points, PointsMaterial, Quaternion, Scene, SphereGeometry, TubeGeometry, Vector3, WebGLRenderer,
} from 'three';
import data from '../data/her2.json';
import { mix, tokens } from './colors';
import { fitView, FOV, type Quat, UPRIGHT, type Vec, type View } from './projection';
import type { Drawing } from './residue-viewer';
import { segments } from './residues';

// Light, as a share of full brightness. Round 1 in total where a tube faces you, so its colour there is the
// token itself. White light only: a tinted one would shift every hue.
const SOFT = 0.42;
const KEY = 0.62;
const ANTIBODY_OPACITY = 0.85;
const HALO = 0.85;

export const DOT = 2.1; // Å
export const TUBE = 0.85;
/** The view the page opens on, and the one used for the stills. */
export const START: Quat = UPRIGHT;
const RADIUS = data.radius + DOT + 1.5; // the bounding sphere of the Cα atoms, plus what is drawn around them

const DOCK_MS = 2800;
const LIGHT_MS = 900;
const SLIDE = 40; // Å
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const vec = (p: Vec) => new Vector3(...p);
const curveOf = (ca: Vec[]) => new CatmullRomCurve3(ca.map(vec), false, 'centripetal');

/** A soft round sprite for the halo behind each contact residue. */
function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.9)');
  r.addColorStop(0.35, 'rgba(255,255,255,.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export function createHeroScene(canvas: HTMLCanvasElement, docked: boolean) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 10, 1200);
  const fog = new Fog(0, 1, 2);
  scene.fog = fog;
  const hemi = new HemisphereLight('white', 'silver', SOFT * Math.PI);
  const sun = new DirectionalLight('white', KEY * Math.PI);
  sun.position.set(-0.35, 0.55, 1);
  scene.add(hemi, sun);

  // HER2, the antibody and the dots are one group. her2.json is centred on the bounding sphere of the
  // whole complex, so turning this group is the only motion there is.
  const complex = new Group();
  const antibody = new Group();
  complex.add(antibody);
  scene.add(complex);

  // HER2: one tube per resolved stretch, so nothing crosses a gap in the model.
  // Its colour runs along the chain, by residue number.
  const colors = tokens();
  const her2Mat = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true });
  const greenMat = new MeshLambertMaterial({ transparent: true, opacity: 0, side: DoubleSide, color: colors.holds, emissive: new Color(colors.holds).multiplyScalar(0.4) });
  const last = segments.at(-1)!.residues.at(-1)!.num;
  const balls = new Map<number, Mesh>();
  const bead = new SphereGeometry(DOT, 18, 12);
  for (const { ca, residues } of segments) {
    const curve = curveOf(ca);
    const n = ca.length;
    const tube = new TubeGeometry(curve, n * 5, TUBE, 8);
    const paint = new Float32Array(tube.attributes.position!.count * 3);
    for (let ring = 0; ring <= n * 5; ring++) {
      const at = Math.round((ring / (n * 5)) * (n - 1));
      const c = new Color(mix(...colors.chain, residues[at]!.num / last));
      for (let k = 0; k <= 8; k++) c.toArray(paint, (ring * 9 + k) * 3);
    }
    tube.setAttribute('color', new BufferAttribute(paint, 3));
    complex.add(new Mesh(tube, her2Mat));
    residues.forEach((r, i) => {
      if (!r.contact) return;
      const ball = new Mesh(bead, greenMat);
      ball.position.copy(vec(r.p));
      balls.set(r.num, ball);
      complex.add(ball);
      // Green sleeve over half a residue either side, clamped to this stretch
      const from = Math.max(0, i - 0.5) / (n - 1);
      const to = Math.min(n - 1, i + 0.5) / (n - 1);
      const part = Array.from({ length: 7 }, (_, k) => curve.getPoint(from + ((to - from) * k) / 6));
      complex.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(part), 8, 1.02, 8), greenMat));
    });
  }

  const haloMat = new PointsMaterial({ size: 30, map: haloTexture(), transparent: true, opacity: 0, depthWrite: false, fog: false, color: colors.holds, blending: AdditiveBlending });
  const haloGeo = new BufferGeometry();
  haloGeo.setAttribute('position', new BufferAttribute(new Float32Array([...balls.values()].flatMap((b) => b.position.toArray())), 3));
  const halos = new Points(haloGeo, haloMat);
  complex.add(halos);

  // Thinner than HER2, and drawn after the contact residues, so those show through it. Light chain first in the file.
  const antibodyMats = [colors.pale, colors.heavy].map((color) => new MeshLambertMaterial({ color, transparent: true, opacity: 0, side: DoubleSide }));
  data.antibody.forEach((seg, i) => {
    const tube = new Mesh(new TubeGeometry(curveOf(seg.ca as unknown as Vec[]), seg.ca.length * 4, 0.6, 8), antibodyMats[i]);
    tube.renderOrder = 1;
    antibody.add(tube);
  });
  halos.renderOrder = 2;

  // Shows which other residue the pointer is on. The contact residues have dots of their own.
  const marker = new Mesh(bead, new MeshLambertMaterial({ color: colors.text }));
  marker.visible = false;
  complex.add(marker);
  const places = new Map(segments.flatMap((s) => s.residues).map((r) => [r.num, vec(r.p)]));
  const unturn = new Quaternion();

  let clock = docked ? DOCK_MS + LIGHT_MS : 0;

  /** Only the background differs between the themes. */
  function setTheme() { fog.color = new Color(tokens().ground); }

  function resize(w: number, h: number, pad = 0): View {
    const view = fitView(w, h, RADIUS, pad);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 0, view.dist);
    camera.updateProjectionMatrix();
    // Just enough to set the far side back: about a quarter at the very back, nothing in front.
    fog.near = view.dist;
    fog.far = view.dist + RADIUS * 4;
    return view;
  }

  function draw(q: Quat, dt: number, marked: { hover: number | null; pinned: number | null }) {
    clock += dt;
    complex.quaternion.set(...q);

    // The antibody slides in level, from the right of the screen whatever the current angle is.
    const away = 1 - easeOut(Math.min(1, clock / DOCK_MS));
    antibody.position.set(SLIDE * away, 0, 0).applyQuaternion(unturn.copy(complex.quaternion).invert());
    for (const m of antibodyMats) m.opacity = ANTIBODY_OPACITY * (1 - away) ** 2;
    const lit = MathUtils.clamp((clock - DOCK_MS * 0.8) / LIGHT_MS, 0, 1);
    greenMat.opacity = lit;
    haloMat.opacity = HALO * (lit + 0.7 * Math.sin(lit * Math.PI)); // one brief swell

    for (const [num, ball] of balls) ball.scale.setScalar(num === marked.pinned ? 1.6 : num === marked.hover ? 1.45 : 1);
    const spot = marked.hover !== null && !balls.has(marked.hover) ? places.get(marked.hover) : undefined;
    marker.visible = !!spot;
    if (spot) marker.position.copy(spot);
    renderer.render(scene, camera);
    return clock < DOCK_MS + LIGHT_MS;
  }

  setTheme();
  return {
    draw, resize, setTheme,
    ready: () => clock > DOCK_MS * 0.9,
    finish() { clock = DOCK_MS + LIGHT_MS; },
  } satisfies Drawing & { setTheme(): void };
}
