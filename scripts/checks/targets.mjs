// Reads the built HTML. Every link to another page must open in a new tab, and nothing else may.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const problems = [];
const count = { 'new tab': 0, 'same page': 0, home: 0, mailto: 0 };
for (const f of (await readdir(dist, { recursive: true })).filter((x) => x.endsWith('.html'))) {
  const here = new URL(f.replaceAll('\\', '/').replace(/index\.html$/, ''), 'https://site.test/');
  const html = await readFile(dist + f, 'utf8');
  const say = (msg, tag) => problems.push(`${f}: ${msg}: ${tag.slice(0, 140)}`);
  for (const [whole, attrs, inner] of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    const get = (n) => attrs.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1];
    const to = new URL(get('href').replaceAll('&amp;', '&'), here);
    const kind = to.protocol === 'mailto:' ? 'mailto'
      : to.origin === here.origin && to.pathname === here.pathname && to.hash ? 'same page'
        : to.origin === here.origin && to.pathname === '/' && here.pathname !== '/' ? 'home' : 'new tab';
    count[kind]++;
    if (kind === 'new tab') {
      if (get('target') !== '_blank' || get('rel') !== 'noopener noreferrer') say('should open in a new tab', whole);
      if (!/opens in a new tab/.test(inner + (get('aria-label') ?? ''))) say('no hidden note', whole);
      if (!/icon-out/.test(inner) && !/<img/.test(inner)) say('no arrow', whole);
    } else if (get('target')) say(`${kind} link should stay in this tab`, whole);
  }
  // The command menu is not made of links, so it is marked with data-tab.
  for (const [tag, attrs] of html.matchAll(/<div role="option"([^>]*)>/g)) {
    const href = attrs.match(/data-href="([^"]*)"/)?.[1];
    const stays = !href || href.startsWith('#') || href === '/';
    if (stays === /data-tab/.test(attrs)) say('command menu entry has the wrong target', tag);
  }
}
console.log(count);
console.log(problems.length ? problems.join('\n') : 'No problems');
process.exitCode = problems.length ? 1 : 0;
