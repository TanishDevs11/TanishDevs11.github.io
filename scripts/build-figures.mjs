// Copies the figures the site uses out of .cache/repos and compresses them to WebP. Output is committed.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const ROOT = new URL('../', import.meta.url);
const REPOS = new URL('.cache/repos/', ROOT);
const HNSC = 'HNSC-RNAseq-Internship/figures/report_figures';
const SEPIQ = 'SEPIQ-2026-VHH-Epitope-Prediction/reports';
const FIGURES = {
  'sepiq-domains': `${SEPIQ}/figures/her2_domain_schematic.png`,
  'sepiq-docking': `${SEPIQ}/phase7/figures/docking_structural_render.png`,
  'rt-null': 'RT-plm-benchmark/bench/figures/search_null_capacity.png',
  'hnsc-pca-before': `${HNSC}/fig1_pca_before_batch_correction.jpg`,
  'hnsc-pca-after': `${HNSC}/fig2_pca_after_combatseq_pc1_pc2.jpg`,
  'hnsc-volcano': `${HNSC}/fig5_volcano_plot_tumor_vs_normal.jpg`,
  'hnsc-heatmap': `${HNSC}/fig6_heatmap_top100_degs.jpg`,
  'hnsc-reactome': `${HNSC}/fig7_reactome_pathway_enrichment.jpg`,
};

await mkdir(new URL('public/figures/', ROOT), { recursive: true });
const manifest = {};
await Promise.all(Object.entries(FIGURES).map(async ([id, source]) => {
  const input = await readFile(new URL(source, REPOS));
  const info = await sharp(input).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  await writeFile(new URL(`public/figures/${id}.webp`, ROOT), info.data);
  manifest[id] = { src: `/figures/${id}.webp`, width: info.info.width, height: info.info.height, source };
  console.log(id, `${info.info.width}x${info.info.height}`, `${Math.round(info.data.length / 1024)} KB`);
}));
await writeFile(new URL('src/data/figures.json', ROOT),
  JSON.stringify(Object.fromEntries(Object.keys(FIGURES).map((k) => [k, manifest[k]])), null, 2) + '\n');

