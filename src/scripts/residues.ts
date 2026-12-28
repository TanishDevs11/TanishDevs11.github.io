/** HER2 residues from src/data/her2.json, ready to show. The only place their wording is written. */
import data from '../data/her2.json';
import type { CardContent } from './card';
import { type Ball, smooth, type Vec } from './projection';

const NAMES: Record<string, [string, string]> = {
  A: ['Ala', 'Alanine'], R: ['Arg', 'Arginine'], N: ['Asn', 'Asparagine'], D: ['Asp', 'Aspartate'], C: ['Cys', 'Cysteine'],
  Q: ['Gln', 'Glutamine'], E: ['Glu', 'Glutamate'], G: ['Gly', 'Glycine'], H: ['His', 'Histidine'], I: ['Ile', 'Isoleucine'],
  L: ['Leu', 'Leucine'], K: ['Lys', 'Lysine'], M: ['Met', 'Methionine'], F: ['Phe', 'Phenylalanine'], P: ['Pro', 'Proline'],
  S: ['Ser', 'Serine'], T: ['Thr', 'Threonine'], W: ['Trp', 'Tryptophan'], Y: ['Tyr', 'Tyrosine'], V: ['Val', 'Valine'],
};
export const DOMAIN_IV = 488; // first residue, PDB numbering
export const RCSB = 'https://www.rcsb.org/structure/1N8Z';

type Contact = { num: number; full: number; near: [string, string, number][] };
const contacts = new Map((data.contacts as Contact[]).map((c) => [c.num, c]));

export interface Residue { num: number; short: string; name: string; p: Vec; contact?: Contact }
export const segments = data.her2.map((s) => ({
  ca: s.ca as unknown as Vec[],
  residues: s.res.map((num, i): Residue => {
    const [short, name] = NAMES[s.seq[i]!]!;
    return { num, short: `${short}${num}`, name, p: s.ca[i] as unknown as Vec, contact: contacts.get(num) };
  }),
}));
export const contactResidues = segments.flatMap((s) => s.residues).filter((r) => r.contact);

export const label = (r: Residue) => `${r.short} · ${r.name}`;

export function cardFor(r: Residue): CardContent {
  const { full, near } = r.contact!;
  const say = ([chain, res, d]: [string, string, number]) => `${chain} chain ${res}, ${d.toFixed(1)} Å`;
  return {
    title: label(r),
    lines: [
      { text: `HER2 domain IV, position ${full} in the full-length protein` },
      { text: `Closest to antibody ${say(near[0]!)}` },
      ...(near[1] ? [{ text: `Next closest: ${say(near[1])}`, muted: true }] : []),
    ],
    link: { label: 'View in RCSB', href: RCSB },
  };
}

/** The chain as a string of small balls, for working out what is hidden behind it. */
export const solidsOf = (traces: Vec[][], r: number): Ball[] => traces.flatMap((ca) => smooth(ca).map((p) => ({ p, r })));
