// Turns the six photos the user chose into the app's pictures: one silver grade over all of them, crops for the smaller
// screens, no metadata, small webp files (every one is precached by the service worker).
// node scripts/photos.mjs <folder with the originals>
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const from = process.argv[2];
if (!from) throw new Error('Give the folder with the original photos.');
const source = (start) => {
  const name = readdirSync(from).find((f) => f.startsWith(start));
  if (!name) throw new Error(`Missing photo: ${start}`);
  return join(from, name);
};

/** file, original, crop [left, top, width, height] as shares of the picture, longest width, how much colour stays, contrast */
const LIST = [
  ['barbell', 'e765a2a3', [0, 0, 1, 1], 900, 0, 1.06],
  ['plate', 'e765a2a3', [0.17, 0.0, 0.56, 0.62], 560, 0, 1.06],
  ['runner', '81d21af2', [0, 0, 1, 1], 1000, 0.5, 1.08],
  ['road', '81d21af2', [0.4, 0.3, 0.6, 0.6], 720, 0.5, 1.08],
  ['forest', '81d21af2', [0, 0, 1, 0.37], 1000, 0.45, 1.1],
  ['handstand', 'd421113b', [0, 0.03, 1, 0.95], 880, 0, 1.08],
  ['balance', 'd421113b', [0.16, 0.42, 0.84, 0.46], 720, 0, 1.08],
  ['turf', '1ca0e543', [0, 0, 1, 1], 900, 0.62, 1.05],
  ['lanes', '1ca0e543', [0, 0.5, 1, 0.5], 900, 0.62, 1.05],
  ['rack', '1ca0e543', [0.28, 0.1, 0.72, 0.5], 720, 0.4, 1.12],
  ['boxer', '78527e81', [0, 0, 1, 1], 900, 0, 1.04],
  ['gloves', '78527e81', [0.2, 0.32, 0.66, 0.6], 640, 0, 1.04],
  ['night', '8b9dbf24', [0, 0.012, 1, 0.988], 1100, 0.6, 1.04],
  ['ridge', '8b9dbf24', [0.24, 0.03, 0.76, 0.46], 1000, 0.55, 1.04],
  ['watch', '8b9dbf24', [0, 0.44, 1, 0.56], 1000, 0.6, 1.08],
];

for (const [name, start, [l, t, w, h], width, colour, contrast] of LIST) {
  const file = source(start), { width: W = 0, height: H = 0 } = await sharp(file).metadata();
  const crop = { left: Math.round(l * W), top: Math.round(t * H), width: Math.floor(w * W), height: Math.floor(h * H) };
  const img = sharp(file).extract(crop).resize({ width, withoutEnlargement: false, kernel: 'lanczos3' })
    .modulate({ saturation: colour })
    // a touch of contrast around the dark end, so every photo sinks into the same black
    .linear(contrast, -128 * (contrast - 1) - 4);
  // the handstand is a grainy film scan: sharpening would only feed the grain, and the file with it
  const grain = start === 'd421113b';
  const out = await (grain ? img : img.sharpen({ sigma: 0.7 })).webp({ quality: grain ? 62 : 74, effort: 6 }).toFile(`public/photos/${name}.webp`);
  console.log(name.padEnd(10), `${out.width}×${out.height}`, `${Math.round(out.size / 1024)} KB`);
}
