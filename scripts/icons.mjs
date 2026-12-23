// Renders the app icons and the iPhone launch images from code: a chalk ladder that climbs out of the dark.
// node scripts/icons.mjs prints the <link> lines of the launch images, to be kept in index.html.
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

/** `size`: how much of the icon the ladder may fill; a maskable icon is cut to a circle, so there it stays smaller. */
const svg = (size) => {
  const h = 512 * size, w = h * 0.5, x1 = 256 - w / 2, x2 = 256 + w / 2, y1 = 256 - h / 2, y2 = 256 + h / 2, rail = h * 0.088, rungs = 5;
  const grey = (k) => { const v = Math.round(64 + k * 184); return `rgb(${v},${v},${v - Math.round(k * 5)})`; };
  const steps = Array.from({ length: rungs }, (_, i) => {
    const y = y2 - h * 0.11 - i * ((h * 0.78) / (rungs - 1)), t = h * 0.066;
    return `<rect x="${x1}" y="${y - t / 2}" width="${w}" height="${t}" fill="${grey(i / (rungs - 1))}"/>`;
  }).join('');
  const side = (x) => `<rect x="${x - rail / 2}" y="${y1}" width="${rail}" height="${h}" rx="${rail * 0.32}" fill="url(#rail)"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f1f21"/><stop offset=".6" stop-color="#070708"/><stop offset="1" stop-color="#000"/></linearGradient>
  <linearGradient id="rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset=".4" stop-color="#d2d1ce"/><stop offset="1" stop-color="#3d3d40"/></linearGradient>
  <radialGradient id="light" cx=".5" cy="0" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <rect width="512" height="512" fill="url(#bg)"/><rect width="512" height="512" fill="url(#light)"/>${steps}${side(x1)}${side(x2)}</svg>`);
};

const icon = (size, px, file) => sharp(svg(size)).resize(px).png({ compressionLevel: 9 }).toFile(`public/${file}`);
await icon(0.7, 512, 'icon-512.png');
await icon(0.7, 192, 'icon-192.png');
await icon(0.54, 512, 'icon-maskable-512.png');
await icon(0.7, 180, 'apple-touch-icon.png');
await icon(0.86, 32, 'favicon-32.png');

// Without its own launch image an iPhone shows a white page before the first paint. Plain black runs straight into the opening.
const PHONES = [[440, 956, 3], [430, 932, 3], [428, 926, 3], [420, 912, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [402, 874, 3], [393, 852, 3], [390, 844, 3], [375, 812, 3], [375, 667, 2]];
mkdirSync('public/start', { recursive: true });
for (const [w, h, d] of PHONES) {
  const width = w * d, height = h * d;
  await sharp({ create: { width, height, channels: 3, background: '#000' } }).png({ palette: true, colours: 2, compressionLevel: 9 }).toFile(`public/start/${width}x${height}.png`);
  console.log(`<link rel="apple-touch-startup-image" href="start/${width}x${height}.png" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)">`);
}
