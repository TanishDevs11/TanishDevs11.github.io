import type { Verdict } from './types';

const SEPIQ = 'SEPIQ-2026-VHH-Epitope-Prediction/README.md';
const RT = 'RT-plm-benchmark/README.md';

/** Tab 1. AUPRC for the same models under two ways of splitting. */
export const splitFigure = {
  source: SEPIQ,
  floor: 0.3777,
  neighbours: { released: '46.29%', clean: '0.00%' },
  lead: { released: '0.046', clean: '0.289' },
  rows: [
    { name: 'LightGBM', released: 0.9661, clean: 0.8, say: { released: ['fails', 'inflated by the leak'], clean: ['holds', 'holds'] } },
    { name: '1-NN lookup, no fitting', released: 0.9204, clean: 0.5107, say: { released: ['fails', 'copying leaked answers'], clean: ['fails', 'collapses'] } },
    { name: 'Logistic regression', released: 0.6366, clean: 0.5651, say: { released: ['fails', 'inflated by the leak'], clean: [null, 'baseline'] } },
    { name: 'Sequence length only', released: 0.3815, clean: 0.3869, say: { released: [null, 'near the floor'], clean: [null, 'near the floor'] } },
    { name: 'Prevalence floor', released: 0.3777, clean: 0.3777, say: { released: [null, 'reference'], clean: [null, 'reference'] } },
  ] as { name: string; released: number; clean: number; say: Record<'released' | 'clean', [Verdict | null, string]> }[],
};

/** Tab 2. PR-AUC against the 95th percentile with shuffled labels. */
export const shuffleFigure = {
  source: RT,
  chance: 0.3684,
  range: [0.2, 0.7] as const,
  rows: [
    { name: '4-mer composition', score: 0.6212, null95: 0.5398 },
    { name: 'ESM-2 650M', score: 0.422, null95: 0.5217 },
    { name: 'ESM-2 8M', score: 0.3706, null95: 0.5676 },
    { name: 'Physicochemical', score: 0.3623, null95: 0.4254 },
    { name: 'Protein length', score: 0.2599, null95: 0.4111 },
  ],
};

/** Tab 3. PC1 variance and cohort make-up. */
export const batchFigure = {
  source: 'HNSC-RNAseq-Internship/README.md',
  rows: [
    ['PC1 share of variance, before correction', '70%'],
    ['PC1 share of variance, after ComBat-Seq', '47%'],
    ['Tumour samples from TCGA', '482'],
    ['Tumour samples from GTEx', '0'],
    ['Normal samples from TCGA', '37'],
    ['Normal samples from GTEx', '273'],
  ],
};
