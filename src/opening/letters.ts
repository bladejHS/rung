/* The words of the film, drawn once with the app's own font into two sheets: the letters and figures of the callouts, and
   the name. Afterwards a number that counts up is only a row of squares. */
import { NAME, type Spot } from './film.ts';
import { grey, must, type GL } from './gl.ts';

const FAMILY = "'Archivo', system-ui, sans-serif";
/** The words under which each size is kept: narrow figures, wide small words. */
const CUTS = { figure: { font: `condensed 640 132px ${FAMILY}`, size: 132, signs: '0123456789,kgt ' }, word: { font: `expanded 660 58px ${FAMILY}`, size: 58, signs: 'VOLSETRP1M' } };
export type Cut = keyof typeof CUTS;
interface Sign { u: number; v: number; uw: number; vh: number; wide: number }
/** One corner after another, x, y, depth, u, v, how visible: two triangles to a sign. */
export interface Letters { picture: WebGLTexture; row: (into: number[], cut: Cut, text: string, x: number, y: number, size: number, depth: number, seen: number, align?: -1 | 0 | 1, apart?: number) => number; blob: (into: number[], x: number, y: number, w: number, h: number, depth: number, seen: number) => void; point: (into: number[], at: Spot, angle: number, size: number, depth: number, seen: number) => void }

function paper(width: number, height: number): { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const pen = must(canvas.getContext('2d', { willReadFrequently: true }), 'canvas');
  pen.fillStyle = '#000'; pen.fillRect(0, 0, width, height); pen.fillStyle = '#fff';
  return { canvas, pen };
}

/** An older browser does not know a stretch in the font of a canvas and would keep the one before. */
function set(pen: CanvasRenderingContext2D, font: string): void {
  pen.font = font.replace(/^(condensed|expanded) /, '');
  pen.font = font;
}

const WIDE = 1024, HIGH = 512, PAD = 6;
/** The arrow's point in its corner of the sheet. */
const POINT = { x: 200, y: HIGH - 72, side: 64, tail: 10, long: 44, half: 23 };
export function letters(gl: GL): Letters {
  const { canvas, pen } = paper(WIDE, HIGH), signs = new Map<string, Sign>();
  let x = PAD, y = 0;
  for (const [cut, { font, size, signs: list }] of Object.entries(CUTS)) {
    set(pen, font);
    pen.textBaseline = 'alphabetic';
    for (const sign of list) {
      const wide = pen.measureText(sign).width;
      if (x + wide + PAD * 2 > WIDE) { x = PAD; y += Math.ceil(size * 1.12); }
      pen.fillText(sign, x, y + size * 0.86);
      signs.set(cut + sign, { u: (x - PAD) / WIDE, v: y / HIGH, uw: (wide + PAD * 2) / WIDE, vh: (size * 1.1) / HIGH, wide: wide / size });
      x += wide + PAD * 2;
    }
    x = PAD; y += Math.ceil(size * 1.12);
  }
  // a soft shade to lay words on, and the point of an arrow
  const shade = pen.createRadialGradient(80, HIGH - 80, 0, 80, HIGH - 80, 72);
  for (const [k, v] of [[0, 1], [0.35, 0.8], [0.7, 0.28], [1, 0]]) shade.addColorStop(k ?? 0, `rgba(255,255,255,${v})`);
  pen.fillStyle = shade; pen.fillRect(8, HIGH - 152, 144, 144);
  pen.fillStyle = '#fff';
  pen.beginPath();
  pen.moveTo(POINT.x + POINT.tail + POINT.long, POINT.y + POINT.side / 2);
  pen.lineTo(POINT.x + POINT.tail, POINT.y + POINT.side / 2 - POINT.half); pen.lineTo(POINT.x + POINT.tail, POINT.y + POINT.side / 2 + POINT.half);
  pen.fill();
  const square = (into: number[], l: number, t: number, w: number, h: number, depth: number, u: number, v: number, uw: number, vh: number, seen: number) => {
    const corner = (a: number, b: number) => into.push(l + w * a, t + h * b, depth, u + uw * a, v + vh * b, seen);
    corner(0, 0); corner(1, 0); corner(0, 1); corner(0, 1); corner(1, 0); corner(1, 1);
  };
  return {
    picture: grey(gl, canvas),
    row: (into, cut, text, at, base, size, depth, seen, align = -1, apart = 0) => {
      const list = [...text].flatMap((c) => signs.get(cut + c) ?? []), wide = list.reduce((n, s) => n + (s.wide + apart) * size, 0) - apart * size;
      let left = align < 0 ? at : align > 0 ? at - wide : at - wide / 2;
      const more = (PAD / CUTS[cut].size) * size;
      for (const s of list) { square(into, left - more, base - size * 0.86, s.wide * size + more * 2, size * 1.1, depth, s.u, s.v, s.uw, s.vh, seen); left += (s.wide + apart) * size; }
      return wide;
    },
    blob: (into, at, base, w, h, depth, seen) => square(into, at - w / 2, base - h / 2, w, h, depth, 8 / WIDE, (HIGH - 152) / HIGH, 144 / WIDE, 144 / HIGH, seen),
    point: (into, at, angle, size, depth, seen) => {
      const c = Math.cos(angle) * size / POINT.long, s = Math.sin(angle) * size / POINT.long;
      const corner = (a: number, b: number) => {
        const along = a * POINT.side - POINT.tail, side = (b - 0.5) * POINT.side;
        into.push(at.x + c * along - s * side, at.y + s * along + c * side, depth, (POINT.x + a * POINT.side) / WIDE, (POINT.y + b * POINT.side) / HIGH, seen);
      };
      corner(0, 0); corner(1, 0); corner(0, 1); corner(0, 1); corner(1, 0); corner(1, 1);
    },
  };
}

/** The name, as wide as its sheet. */
export function nameSheet(gl: GL, wide: number): WebGLTexture {
  const { canvas, pen } = paper(Math.round(wide), Math.round(wide * NAME.high)), text = 'RUNG';
  const font = (size: number) => `expanded 780 ${size}px ${FAMILY}`;
  set(pen, font(100));
  const size = (100 * wide * 0.965) / pen.measureText(text).width;
  set(pen, font(+size.toFixed(2)));
  pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
  const box = pen.measureText(text);
  pen.fillText(text, wide / 2 + (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2, canvas.height / 2 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
  return grey(gl, canvas);
}

/** The font may still be on its way: the film waits for it, but not for long. */
export async function fontReady(): Promise<void> {
  const cuts = [CUTS.figure.font, CUTS.word.font, `expanded 780 100px ${FAMILY}`];
  await Promise.race([Promise.all(cuts.map((f) => document.fonts.load(f, 'RUNG 0123'))), new Promise((r) => { window.setTimeout(r, 1200); })]);
}
