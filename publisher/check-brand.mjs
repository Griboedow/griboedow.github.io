import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const out = new URL('../dist/', import.meta.url);
async function verifyName(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = new URL(encodeURIComponent(entry.name) + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) await verifyName(file);
    else if (entry.isFile() && entry.name.endsWith('.html')) {
      assert.doesNotMatch(await readFile(file, 'utf8'), /\bNikolay Kochkin\b/i, file.pathname);
    }
  }
}
await verifyName(out);
const svg = await readFile(new URL('assets/chaos-brand.svg', out), 'utf8');
const html = await readFile(new URL('index.html', out), 'utf8');
assert.match(svg, /Case 45941/);
assert.match(html, /<title>Nikolai Kochkin’s Personal Projects<\/title>/);
assert.match(html, /<h1 id="projects-heading">Projects<\/h1>/);
assert.doesNotMatch(html, /Mathematics<br><em>in motion/);
const icon = html.match(/rel="icon" type="image\/svg\+xml" href="([^"]+)"/)?.[1];
assert.ok(icon?.startsWith('data:image/svg+xml,'));
assert.equal(decodeURIComponent(icon.split(',').slice(1).join(',')), svg);

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const size of [16, 32, 38]) {
      const result = await page.evaluate(async ({icon,size}) => {
        const image = new Image(size, size);
        image.src = icon;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, size, size);
        const pixels = ctx.getImageData(0,0,size,size).data;
        const corners = [3,size*4-1,(size*(size-1))*4+3,pixels.length-1];
        let strong = 0;
        for (let i=3;i<pixels.length;i+=4) if (pixels[i]>=110) strong++;
        return {strong, corners: corners.map(i=>pixels[i])};
      }, {icon,size});
      assert.ok(result.strong > size*size*.10, JSON.stringify({scheme,size,...result}));
      assert.ok(result.strong < size*size*.75, JSON.stringify({scheme,size,...result}));
      assert.ok(result.corners.every(a=>a<28), JSON.stringify({scheme,size,...result}));
    }
  }
} finally { await browser.close(); }
console.log('Optical fan favicon renders at 16, 32 and 38 px in light and dark modes.');
