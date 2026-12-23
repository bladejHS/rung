// Renders the app icons from one SVG: a lime ladder on near-black.
import sharp from 'sharp';

const svg = (pad) => {
  const s = 512, inner = s - pad * 2;
  const x1 = pad + inner * 0.3, x2 = pad + inner * 0.7, top = pad + inner * 0.16, bottom = pad + inner * 0.84;
  const rungs = Array.from({ length: 6 }, (_, i) => {
    const y = bottom - ((bottom - top) / 6) * (i + 0.5);
    const o = (0.35 + i * 0.13).toFixed(2);
    return `<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" stroke="#D4FF3A" stroke-opacity="${o}" stroke-width="${inner * 0.045}" stroke-linecap="round"/>`;
  }).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect width="${s}" height="${s}" fill="#0A0A0B"/>
  <radialGradient id="g" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#D4FF3A" stop-opacity=".16"/><stop offset="1" stop-color="#D4FF3A" stop-opacity="0"/></radialGradient><rect width="${s}" height="${s}" fill="url(#g)"/>
  <line x1="${x1}" x2="${x1}" y1="${top}" y2="${bottom}" stroke="#F2F2EF" stroke-width="${inner * 0.05}" stroke-linecap="round"/>
  <line x1="${x2}" x2="${x2}" y1="${top}" y2="${bottom}" stroke="#F2F2EF" stroke-width="${inner * 0.05}" stroke-linecap="round"/>${rungs}</svg>`);
};

await sharp(svg(40)).png().toFile('public/icon-512.png');
await sharp(svg(40)).resize(192).png().toFile('public/icon-192.png');
await sharp(svg(110)).png().toFile('public/icon-maskable-512.png');
await sharp(svg(40)).resize(180).png().toFile('public/apple-touch-icon.png');
await sharp(svg(20)).resize(32).png().toFile('public/favicon-32.png');
console.log('icons done');
