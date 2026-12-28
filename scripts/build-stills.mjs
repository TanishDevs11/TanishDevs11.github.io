// Renders the hero stills and the social image from the real 3D scene, using local Chrome.
// Run with `npm run stills` after changing the hero. Output is committed to public/.
import { chromium } from 'playwright';
import { dev } from 'astro';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = process.argv.at(-1)?.startsWith('--out=') ? process.argv.at(-1).slice(6) : `${root}public`;

const server = await dev({ root, logLevel: 'error', server: { port: 4390 } });
const base = `http://localhost:${server.address.port}`;
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, reducedMotion: 'reduce' });
  await page.goto(`${base}/404/`);
  const shoot = async (theme, size) => {
    const url = await page.evaluate(async ({ theme, size }) => {
      const { createHeroScene, START } = await import('/src/scripts/hero-scene.ts');
      document.documentElement.dataset.theme = theme;
      const canvas = document.createElement('canvas');
      const s = createHeroScene(canvas, true);
      s.resize(size, size);
      s.draw(START, 0, { hover: null, pinned: null });
      return canvas.toDataURL('image/png'); // same task as the render, so the buffer is still there
    }, { theme, size });
    return Buffer.from(url.split(',')[1], 'base64');
  };
  for (const theme of ['green', 'black']) {
    const info = await sharp(await shoot(theme, 1200)).webp({ quality: 82 }).toFile(`${outDir}/hero-${theme}.webp`);
    console.log(`hero-${theme}.webp ${Math.round(info.size / 1024)} KB`);
  }
  const hero = await shoot('green', 600);
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.evaluate((src) => {
    document.documentElement.dataset.theme = 'green';
    document.body.innerHTML = `<div style="position:fixed;inset:0;background:var(--ground);color:var(--text);z-index:99">
      <img src="${src}" style="position:absolute;right:20px;top:15px;width:600px;height:600px;max-width:none" alt="">
      <div style="position:absolute;left:64px;top:170px;font:600 128px/.95 var(--sans);letter-spacing:-.045em">Tanish N</div>
      <div style="position:absolute;left:68px;top:322px;font:400 22px/1.45 var(--mono);color:var(--proteins)">Computational biology<br>and machine learning</div>
      <div class="serif" style="position:absolute;left:68px;top:412px;font-size:31px;line-height:1.25">I build models for biology,<br><span style="color:var(--action)">then try to break them.</span></div></div>`;
    return document.fonts.ready;
  }, `data:image/png;base64,${hero.toString('base64')}`);
  await page.waitForTimeout(400);
  const og = await sharp(await page.screenshot()).png({ palette: true, quality: 90 }).toFile(`${outDir}/og.png`);
  console.log(`og.png ${Math.round(og.size / 1024)} KB`);
} finally {
  await browser.close();
  await server.stop();
}
