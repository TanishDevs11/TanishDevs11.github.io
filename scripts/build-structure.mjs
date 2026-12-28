// Downloads PDB 1N8Z (HER2 + trastuzumab Fab) and writes src/data/her2.json.
// Run once with `npm run structure`. The JSON is committed, so the site never calls RCSB.
import { mkdir, writeFile } from 'node:fs/promises';

const URL_1N8Z = 'https://files.rcsb.org/download/1N8Z.pdb';
const OUT = new URL('../src/data/her2.json', import.meta.url);
const CUTOFF = 4.5; // Å, any heavy atom to any heavy atom
const EXPECTED_FOOTPRINT = [557, 558, 560, 561, 569, 570, 571, 572, 573, 579, 591, 593, 596, 598, 600, 602, 603, 604, 605];
// PDB numbers leave out the 22-residue signal peptide.
const FULL_LENGTH_OFFSET = 22;
const EXPECTED_CONTACTS = {
  557: 'heavy Tyr57 3.5', 558: 'heavy Arg50 3.1, heavy Arg59 3.4', 560: 'heavy Arg50 2.6, light Thr94 2.8', 561: 'heavy Arg59 3.7',
  569: 'light Tyr92 3', 570: 'heavy Tyr105 3.5, heavy Gly103 3.7', 571: 'light His91 2.9, heavy Tyr105 3.3', 572: 'light His91 3.1, light Tyr92 3.2',
  573: 'heavy Tyr33 3.4, heavy Tyr105 3.4', 579: 'heavy Gly103 4.5', 591: 'heavy Gly103 3.7', 593: 'heavy Gly103 2.4, heavy Phe104 4.3',
  596: 'light Asn30 3', 598: 'light Asn30 3.5, light Asp28 4.5', 600: 'light Asn30 3.8', 602: 'light Thr31 3, light Asn30 3.1',
  603: 'light Phe53 3.6, light Ser50 3.6', 604: 'light Phe53 3.8', 605: 'light Phe53 4.2',
};
const EXPECTED_GAPS = [[101, 111], [302, 306], [360, 365], [580, 591]];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };

const res = await fetch(URL_1N8Z);
assert(res.ok, `RCSB answered ${res.status}`);
const pdb = await res.text();

// ATOM records only: waters and sugars are HETATM and must not count as contacts.
const atoms = [];
for (const l of pdb.split('\n')) {
  if (l.startsWith('ENDMDL')) break;
  if (!l.startsWith('ATOM')) continue;
  const alt = l[16];
  const element = l.slice(76, 78).trim() || l.slice(12, 16).trim()[0];
  if ((alt !== ' ' && alt !== 'A') || element === 'H') continue;
  atoms.push({
    name: l.slice(12, 16).trim(), code: l.slice(17, 20), chain: l[21], num: Number(l.slice(22, 26)), key: l.slice(22, 27).trim(),
    p: [Number(l.slice(30, 38)), Number(l.slice(38, 46)), Number(l.slice(46, 54))],
  });
}
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

// 1. Footprint, and the antibody residues nearest to each contact
const antibody = atoms.filter((a) => a.chain === 'A' || a.chain === 'B');
const CHAIN = { A: 'light', B: 'heavy' };
const title = (code) => code[0] + code.slice(1).toLowerCase();
const touched = new Map();
for (const a of atoms) {
  if (a.chain !== 'C') continue;
  for (const b of antibody) {
    const d = dist2(a.p, b.p);
    if (d > CUTOFF ** 2) continue;
    const near = touched.get(a.num) ?? new Map();
    const key = `${b.chain}${b.key}`;
    if (!near.has(key) || near.get(key).d > d) near.set(key, { d, chain: CHAIN[b.chain], res: `${title(b.code)}${b.key}` });
    touched.set(a.num, near);
  }
}
const footprint = [...touched.keys()].sort((a, b) => a - b);
assert(same(footprint, EXPECTED_FOOTPRINT), `Footprint is wrong (${footprint.length}): ${footprint}`);
const contacts = footprint.map((num) => ({
  num, full: num + FULL_LENGTH_OFFSET,
  near: [...touched.get(num).values()].sort((a, b) => a.d - b.d).slice(0, 2).map((n) => [n.chain, n.res, Number(Math.sqrt(n.d).toFixed(1))]),
}));
for (const { num, near } of contacts) {
  const got = near.map((n) => n.join(' ')).join(', ');
  assert(got === EXPECTED_CONTACTS[num], `Contacts of ${num} are "${got}", expected "${EXPECTED_CONTACTS[num]}"`);
}
// The file itself says where chain C sits in UniProt P04626, so check the numbering offset against it.
const dbref = pdb.split('\n').find((l) => l.startsWith('DBREF') && l[12] === 'C');
assert(Number(dbref.slice(55, 60)) - Number(dbref.slice(14, 18)) === FULL_LENGTH_OFFSET, `Offset is wrong: ${dbref}`);

// 2. Cα traces, broken wherever residues are missing
const trace = (chain) => atoms.filter((a) => a.chain === chain && a.name === 'CA');
const segmentsOf = (cas) => {
  const segs = [];
  cas.forEach((a, i) => {
    const prev = cas[i - 1];
    // Neighbouring Cα atoms sit about 3.8 Å apart. Anything longer is a gap in the model.
    if (!prev || a.num - prev.num > 1 || dist2(a.p, prev.p) > 4.5 ** 2) segs.push([]);
    segs.at(-1).push(a);
  });
  return segs;
};
const C = trace('C');
assert(C.length === 581 && C[0].num === 1 && C.at(-1).num === 607, `Chain C: ${C.length} residues, ${C[0].num}-${C.at(-1).num}`);
const segC = segmentsOf(C);
const gaps = segC.slice(1).map((s, i) => [segC[i].at(-1).num, s[0].num]);
assert(same(gaps, EXPECTED_GAPS), `Gaps are wrong: ${JSON.stringify(gaps)}`);

// 3. Lay the longest axis across the screen, roll it to the best side, then centre it on its bounding sphere.
//    The site only ever turns the result about y, so the pivot has to be right here.
const all = [...C, ...trace('A'), ...trace('B')].map((a) => a.p);
const mean = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k], 0) / all.length);
const cov = [0, 1, 2].map((i) => [0, 1, 2].map((j) => all.reduce((s, p) => s + (p[i] - mean[i]) * (p[j] - mean[j]), 0) / all.length));
const norm = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const power = (m, avoid) => {
  let v = norm([0.6, 0.5, 0.62]);
  for (let i = 0; i < 500; i++) {
    v = m.map((row) => dot(row, v));
    if (avoid) { const d = dot(v, avoid); v = v.map((x, k) => x - d * avoid[k]); }
    v = norm(v);
  }
  return v;
};
let ex = power(cov);
const centroid = (list) => [0, 1, 2].map((k) => list.reduce((s, a) => s + a.p[k], 0) / list.length);
const toAntibody = centroid([...trace('A'), ...trace('B')]).map((x, k) => x - centroid(C)[k]);
if (dot(ex, toAntibody) < 0) ex = ex.map((x) => -x); // antibody on the right
const ey = power(cov, ex);
const ez = cross(ex, ey);
const ROLL = 2.75;
const LEAN = -0.16;
const turn = (p) => {
  const [x, y0, z0] = [ex, ey, ez].map((e) => dot(p.map((v, k) => v - mean[k]), e));
  const y = y0 * Math.cos(ROLL) - z0 * Math.sin(ROLL);
  const z = y0 * Math.sin(ROLL) + z0 * Math.cos(ROLL);
  return [x * Math.cos(LEAN) - y * Math.sin(LEAN), x * Math.sin(LEAN) + y * Math.cos(LEAN), z];
};
// Smallest enclosing sphere: step towards the farthest point, by less each time.
const turned = all.map(turn);
let centre = [0, 0, 0];
const farthest = () => turned.reduce((best, p) => (dist2(p, centre) > dist2(best, centre) ? p : best));
for (let i = 1; i <= 20000; i++) { const f = farthest(); centre = centre.map((c, k) => c + (f[k] - c) / (i + 1)); }
const radius = Number(Math.sqrt(dist2(farthest(), centre)).toFixed(2));
const place = (p) => turn(p).map((v, k) => Number((v - centre[k]).toFixed(2)));
const LETTER = { ALA: 'A', ARG: 'R', ASN: 'N', ASP: 'D', CYS: 'C', GLN: 'Q', GLU: 'E', GLY: 'G', HIS: 'H', ILE: 'I', LEU: 'L', LYS: 'K', MET: 'M', PHE: 'F', PRO: 'P', SER: 'S', THR: 'T', TRP: 'W', TYR: 'Y', VAL: 'V' };
const pack = (segs) => segs.map((s) => ({ res: s.map((a) => a.num), seq: s.map((a) => LETTER[a.code]).join(''), ca: s.map((a) => place(a.p)) }));

const out = {
  source: 'PDB 1N8Z', url: URL_1N8Z, cutoff: CUTOFF, residues: C.length, radius, contacts, gaps,
  her2: pack(segC),
  antibody: [...pack(segmentsOf(trace('A'))), ...pack(segmentsOf(trace('B')))].map(({ ca }) => ({ ca })),
};
await mkdir(new URL('.', OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(out));
console.log(`HER2 ${C.length} residues in ${segC.length} segments; gaps ${gaps.map((g) => g.join('→')).join(', ')}`);
console.log(`Footprint: ${footprint.length} residues: ${footprint.join(', ')}`);
console.log(`Bounding sphere ${radius} Å`);
console.log('Antibody segments:', out.antibody.map((s) => s.ca.length).join(', '));
