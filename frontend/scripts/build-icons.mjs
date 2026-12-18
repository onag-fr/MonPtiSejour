// Icônes du produit (V0.9.1.0, décision E6) produites à partir de public/favicon.svg, fourni par le
// propriétaire : favicon.ico (16, 32 et 48 px, fond transparent) et apple-touch-icon.png
// (180 px, sans coins arrondis : iOS ajoute les siens et remplit la transparence en noir).
// Chrome headless via le protocole DevTools, comme les tests navigateur : aucune dépendance.
// Usage : npm run icons --workspace=frontend (fichiers produits versionnés dans public/).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { launchBrowser, sleep } from './browser/cdp.mjs';

const svg = readFileSync(resolve('public/favicon.svg'), 'utf8');
// Variante pleine pour l'écran d'accueil : fond sans coins arrondis.
const square = svg.replace(/(<rect\b[^>]*?)\s+rx="[^"]*"/, '$1');
if (square === svg) throw Error('favicon.svg : rectangle de fond à coins arrondis introuvable.');

const browser = await launchBrowser({ port: 9335 });
const png = async (source, size) => {
  const page = `<!doctype html><html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}" width="${size}" height="${size}" style="display:block"></body></html>`;
  await browser.send('Page.navigate', {
    url: 'data:text/html;base64,' + Buffer.from(page).toString('base64'),
  });
  await sleep(400);
  await browser.send('Emulation.setDefaultBackgroundColorOverride', {
    color: { r: 0, g: 0, b: 0, a: 0 },
  });
  const { result } = await browser.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width: size, height: size, scale: 1 },
  });
  return Buffer.from(result.data, 'base64');
};

try {
  writeFileSync(resolve('public/apple-touch-icon.png'), await png(square, 180));
  // ICO : en-tête, une entrée par taille, puis les images PNG (format admis depuis Windows Vista).
  const sizes = [16, 32, 48];
  const images = [];
  for (const s of sizes) images.push(await png(svg, s));
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(s, e);
    header.writeUInt8(s, e + 1);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(images[i].length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += images[i].length;
  });
  writeFileSync(resolve('public/favicon.ico'), Buffer.concat([header, ...images]));
  console.log(
    'Icônes produites : public/favicon.ico (16, 32, 48 px), public/apple-touch-icon.png (180 px).',
  );
} finally {
  await browser.close();
}
