// Saves the GitHub profile photo of each collaborator into public/people/. Runs before every build.
// A photo that is already saved is kept (use --refresh to replace it). If GitHub cannot be reached
// the build carries on, and the site shows initials for that person.
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { people } from '../src/data/people.ts';

const dir = fileURLToPath(new URL('../public/people/', import.meta.url));
await mkdir(dir, { recursive: true });
for (const [id, p] of Object.entries(people)) {
  const file = `${dir}${id}.webp`;
  if (existsSync(file) && !process.argv.includes('--refresh')) continue;
  try {
    const res = await fetch(`${p.github}.png?size=192`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    await sharp(Buffer.from(await res.arrayBuffer())).resize(192, 192).webp({ quality: 82 }).toFile(file);
    console.log(`saved photo: ${id}`);
  } catch (e) {
    console.warn(`no photo for ${id}, using initials (${e.message})`);
  }
}
