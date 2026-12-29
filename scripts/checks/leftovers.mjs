// Searches the build and the source for the old light and green themes, misplaced "catalytic site", and other people's email addresses.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { site } from '../../src/data/site.ts';
const root = fileURLToPath(new URL('../../', import.meta.url));
const problems = [];
let n = 0;
for (const dir of ['dist/', 'src/', 'public/']) for (const f of (await readdir(root + dir, { recursive: true })).filter((x) => /\.(html|js|css|svg|json|xml|txt|ts|astro)$/.test(x))) {
  n++;
  const text = await readFile(root + dir + f, 'utf8');
  const hit = (what, re, from = text) => { const m = from.match(re); if (m) problems.push(`${dir}${f}: ${what}: ${[...new Set(m)].slice(0, 5).join(', ')}`); };
  hit('light theme', /prefers-color-scheme|hero-(?:light|dark)|data-theme=['"]?light|color-scheme:\s*light|['"]light['"]\s*[:?)]|#(?:F3F6F1|E4EBE3|C5D1C6|10231F|51665E|1E6B45|B23A1C|FCFDFB)\b/gi);
  hit('green theme', /data-theme|hero-(?:green|black)|favicon-black|themechange|#(?:04332A|063E33|1F7A66|B9E5D6)\b/gi);
  hit('old colour', /#(?:B6F09C|FF8A6B|9DB5AB|9BA39E|0D1F1C|14302B|2A4A43|EAF2EC|080A09|121513|2A302D|EDEFEC|DDE8E0|DFE2DF|FF8066|9CCBE6)\b/gi);
  hit('catalytic outside the note', /catalytic|active site/gi, text.replace(/<details class="what">[\s\S]*?<\/details>/g, ''));
  hit('dead account', /hemahema\w*/gi);
  const mails = (text.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi) ?? []).filter((m) => m !== site.email);
  if (mails.length) problems.push(`${dir}${f}: email ${mails}`);
}
console.log(`${n} files searched`);
console.log(problems.length ? problems.join('\n') : 'No problems');
process.exitCode = problems.length ? 1 : 0;
