// Samples the real DESeq2 table for the volcano panel and writes src/data/volcano.json (committed).
// The full table has 52,568 rows and is never shipped.
import { readFile, writeFile } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const SOURCE = 'HNSC-RNAseq-Internship/results/DESeq2_Results_All_Genes.csv';
const EVERY = 40;

// Named in the report, so always included.
const REPORT = ['MMP9', 'MMP11', 'LOXL2', 'FN1', 'POSTN', 'COL1A1', 'SERPINE1', 'PLAU', 'ITGA3', 'LAMC2', 'KRT31', 'STATH', 'CST4'];
// The matrix and collagen genes that HNSC-RNAseq-Internship/README.md names as the signal that held (key findings 1 and 2).
const HELD = ['MMP9', 'MMP11', 'LOXL2', 'ADAMTS2', 'FN1', 'POSTN', 'TNC', 'TGFBI', 'SERPINE1', 'PLAU', 'ITGA3', 'ITGA5', 'ITGA6', 'LAMA3', 'LAMC2', 'COL1A1', 'COL4A2', 'COL5A1', 'COL6A3', 'COL12A1'];
const OLFACTORY = /^OR\d+[A-Z]+\d+$/;

const [head, ...lines] = (await readFile(new URL(`.cache/repos/${SOURCE}`, ROOT), 'utf8')).trim().split('\n');
const cells = (l) => l.trim().split(',').map((c) => c.replace(/^"|"$/g, ''));
const columns = cells(head);
const [iId, iSymbol, iFold, iPadj] = ['Gene', 'Gene_Symbol', 'log2FoldChange', 'padj'].map((n) => {
  if (!columns.includes(n)) throw new Error(`No column ${n}`);
  return columns.indexOf(n);
});
// Ensembl ID order, so every 40th gene keeps the real density.
const rows = lines.map(cells).sort((a, b) => a[iId].localeCompare(b[iId]));
const wanted = new Set([...REPORT, ...HELD]);
const picked = rows.filter((r, i) => i % EVERY === 0 || wanted.has(r[iSymbol]));

const genes = picked.map((r) => {
  const [id, symbol, fold, padj] = [r[iId], r[iSymbol], Number(r[iFold]), Number(r[iPadj])];
  if (!/^ENSG\d{11}$/.test(id) || !Number.isFinite(fold) || !(padj >= 0 && padj <= 1)) throw new Error(`Bad row: ${r}`);
  const group = HELD.includes(symbol) ? 1 : OLFACTORY.test(symbol) ? 2 : 0;
  // 19,813 genes have no symbol and carry their Ensembl ID instead. Leave the name out for those.
  return [Number(id.slice(4)), symbol === id ? '' : symbol, Number(fold.toFixed(2)), Number(padj.toPrecision(3)), group];
});

const find = (s) => genes.find((g) => g[1] === s);
for (const s of wanted) if (!find(s)) throw new Error(`${s} is missing`);
if (find('MMP9')[2] !== 3.68 || find('STATH')[2] !== -8.62) throw new Error('MMP9 or STATH has the wrong fold change');

await writeFile(new URL('src/data/volcano.json', ROOT), JSON.stringify({ source: SOURCE, tested: rows.length, genes }));
const n = (g) => genes.filter((x) => x[4] === g).length;
console.log(`volcano: ${genes.length} of ${rows.length} genes, ${n(1)} matrix and collagen, ${n(2)} olfactory, ${genes.filter((g) => g[3] === 0).length} with padj 0`);
