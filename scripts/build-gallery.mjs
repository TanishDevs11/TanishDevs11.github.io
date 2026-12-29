// Makes a small version of every photo in public/gallery/ for the Gallery cards. Runs before every build and dev
// server. The output, public/gallery/small/, is not committed. Each one just covers a 640 by 480 card, uncropped.
import { mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = fileURLToPath(new URL('../public/gallery/', import.meta.url));
await rm(`${dir}small`, { recursive: true, force: true });
await mkdir(`${dir}small`, { recursive: true });
const files = (await readdir(dir)).filter((f) => f.endsWith('.webp'));
const sizes = await Promise.all(files.map(async (f) => (await sharp(dir + f).resize(640, 480, { fit: 'outside', withoutEnlargement: true }).webp({ quality: 76 }).toFile(`${dir}small/${f}`)).size));
console.log(`gallery: ${files.length} card photos, ${Math.round(sizes.reduce((a, b) => a + b, 0) / 1024)} KB`);
