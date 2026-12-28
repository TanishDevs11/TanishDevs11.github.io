// Reads the built site as a visitor would get it and looks for things that must not be there.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { projects } from '../../src/data/projects.ts';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const repos = fileURLToPath(new URL('../../.cache/repos/', import.meta.url));
const problems = [];
const files = (await readdir(dist, { recursive: true })).filter((f) => /\.(html|js|css|xml|txt|json|svg)$/.test(f));
const allowed = new Set(projects.map((p) => p.repo).filter(Boolean));

for (const f of files) {
  const raw = await readFile(dist + f, 'utf8');
  // SVG path data is full of long digit runs, so leave geometry attributes out.
  const text = f.endsWith('.html') ? raw.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/ (d|viewBox|points|transform)="[^"]*"/g, ' ') : raw;
  const phones = text.match(/tel:|(?<![\d.\w])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d.\w])|(?<![\d.\w])\+\d[\d\s()-]{8,14}\d(?![\d.])/g);
  if (phones) problems.push(`${f}: phone-like ${[...new Set(phones)]}`);
  for (const m of raw.matchAll(/https:\/\/github\.com\/TanishDevs11\/[\w.-]+/gi)) if (!allowed.has(m[0])) problems.push(`${f}: repo not on the list ${m[0]}`);
  if (/railway\.app/i.test(raw)) problems.push(`${f}: old Railway demo link`);
  if (f.endsWith('.html')) {
    const words = text.match(/passionate|cutting-edge|leverag\w*|innovative|deep learning/gi);
    if (words) problems.push(`${f}: banned wording ${words}`);
    for (const m of raw.matchAll(/(?:href|src|srcset)="(\/[^"#]*)/g)) {
      const path = m[1].endsWith('/') ? `${m[1]}index.html` : m[1];
      if (!existsSync(dist + path)) problems.push(`${f}: broken internal link ${m[1]}`);
    }
  }
}

// Every metric needs a source that exists and contains the number.
let count = 0;
for (const p of projects) for (const m of p.metrics) {
  count++;
  if (!m.source) { problems.push(`${p.slug}: "${m.label}" has no source`); continue; }
  if (m.source === 'brief') { console.log(`note: ${p.slug} "${m.label}" = ${m.value} comes from the brief, not a repo file`); continue; }
  if (!existsSync(repos)) continue;
  const body = await readFile(repos + m.source, 'utf8').catch(() => null);
  if (body === null) problems.push(`${p.slug}: source missing ${m.source}`);
  else if (m.source.endsWith('.csv')) { if (body.trim().split('\n').length - 1 !== Number(m.value)) problems.push(`${p.slug}: ${m.value} is not the row count of ${m.source}`); }
  else for (const n of m.value.split(' + ')) if (!body.includes(n)) problems.push(`${p.slug}: ${n} is not in ${m.source}`);
}
// Numbers written in the prose should appear in that project's own source files.
if (existsSync(repos)) for (const p of projects.filter((x) => x.repo)) {
  const body = (await Promise.all(p.sources.map((s) => readFile(repos + s, 'utf8').catch(() => '')))).join('\n').replaceAll(',', '');
  const prose = [p.summary, p.question, ...p.did, ...p.found, ...p.failed, ...p.figures.map((x) => x.caption)].join(' ');
  for (const n of new Set(prose.replace(/(\d),(\d{3})/g, '$1$2').match(/(?<![\w-])\d+(?:\.\d+)?/g) ?? [])) if (!body.includes(n)) console.log(`check by hand: ${p.slug} prose number ${n}`);
}
console.log(`${files.length} files, ${count} metrics checked`);
console.log(problems.length ? problems.join('\n') : 'No problems');
process.exitCode = problems.length ? 1 : 0;
