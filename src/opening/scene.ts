/* The film itself: what is on the screen at a given second. The picture is cut into layers (sky, temple and floor, statue,
   weights) that stand at different distances, and its own light (the cracks, the bolt, the lightning) is taken off them, to
   be given back when the charge gets there. The numbers are read off the picture. */
import type { Art } from './art.ts';
import { AT, bounce, cameraAt, chargeAt, clamp, dice, FIST, flash, HIT, inOut, mix, NAME, NECK, openAt, out, rungsAt, smooth, SOLES, span, worldAt, type Camera, type Facts, type Mark, type Spot, type Stage } from './film.ts';
import { copies, grey, must, program, shape, sheet, type GL, type Program, type Shape, type Sheet } from './gl.ts';
import { letters, nameSheet } from './letters.ts';
import { BOLT_F, COPY_F, DOUBLE_F, DUST_F, DUST_V, GLINT_F, GRAIN_F, GRAIN_V, HALVE_F, IRON_F, IRON_V, LIGHTNING_F, LINE_F, LINE_V, MESH_V, NAME_F, RUNG_F, RUNG_V, SCREEN_F, SKY_F, SKY_V, STATUE_F, store, TEMPLE_F, TEXT_F, TEXT_V, WHOLE_V } from './shaders.ts';

// ---- how far each thing stands: 1 is the statue, less is behind it, more is in front
const floorDepth = (y: number) => (y < 1890 ? 0.78 : y < 2236 ? mix(0.78, 1, (y - 1890) / 346) : 1 + (0.25 * (y - 2236)) / 340);
const templeDepth = (x: number, y: number) => mix(0.7 + 0.14 * Math.min(1, Math.abs(x - 740) / 740), floorDepth(y), smooth(span(y, 1790, 1895)));
const statueDepth = (x: number, y: number) => 1 + (0.05 * Math.exp(-(((x - 700) / 170) ** 2)) + 0.035 * smooth(span(x, 880, 1050)) * Math.exp(-(((y - 1080) / 260) ** 2))) * (1 - smooth(span(y, 1860, 1965)));
const SKY = 0.28, NAME_AT = 0.86;

function grid(gl: GL, [x0, y0, x1, y1]: [number, number, number, number], step: number, depth: (x: number, y: number) => number): Shape {
  const w = Math.ceil((x1 - x0) / step), h = Math.ceil((y1 - y0) / step), points: number[] = [], faces: number[] = [];
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const x = mix(x0, x1, i / w), y = mix(y0, y1, j / h); points.push(x, y, depth(x, y)); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + w + 1; faces.push(a, a + 1, b, b, a + 1, b + 1); }
  return shape(gl, [3], new Float32Array(points), new Uint16Array(faces));
}

/** Noise whose sides meet, the raw stuff of clouds and dust. */
function noise(gl: GL): WebGLTexture {
  const size = 256, sum = new Float32Array(size * size), random = dice(7);
  for (let cells = 4, weight = 1; cells <= 64; cells *= 2, weight *= 0.52) {
    const knots = Float32Array.from({ length: cells * cells }, random), step = size / cells;
    for (let y = 0; y < size; y++) {
      const v = Math.floor(y / step), ky = smooth(y / step - v), up = v * cells, down = ((v + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const u = Math.floor(x / step), kx = smooth(x / step - u), next = (u + 1) % cells;
        sum[y * size + x] = (sum[y * size + x] ?? 0) + weight * mix(mix(knots[up + u] ?? 0, knots[up + next] ?? 0, kx), mix(knots[down + u] ?? 0, knots[down + next] ?? 0, kx), ky);
      }
    }
  }
  const low = sum.reduce((a, b) => Math.min(a, b), Infinity), high = sum.reduce((a, b) => Math.max(a, b), 0);
  return grey(gl, { width: size, height: size, points: Uint8Array.from(sum, (v) => (255 * (v - low)) / (high - low)) }, gl.REPEAT);
}

// ---- lines of light. Each piece: its two ends (x, y, half its width, the second the light gets there), their depths, how bright
type Lines = number[];
const piece = (into: Lines, a: Spot, b: Spot, wa: number, wb: number, ta: number, tb: number, da: number, db: number, bright = 1) => into.push(a.x, a.y, wa, ta, b.x, b.y, wb, tb, da, db, bright);

interface Way { from: Spot; to: Spot; wide: number; at: number; until: number; seed: number; rough?: number; branches?: number; bright?: number }
/** A stroke of lightning with its branches. `place` lays it in the picture: as it is in the sky, flattened on the floor. */
function stroke(into: Lines, way: Way, depth: (p: Spot) => number, place: (p: Spot) => Spot = (p) => p): void {
  const random = dice(way.seed), long = Math.hypot(way.to.x - way.from.x, way.to.y - way.from.y), { rough = 0.17, branches = 5, bright = 1 } = way;
  let line = [way.from, way.to];
  for (let step = long; step > 26; step /= 2) {
    line = line.flatMap((a, i) => {
      const b = line[i + 1];
      if (!b) return [a];
      const off = (random() - 0.5) * 2 * rough * step, l = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      return [a, { x: (a.x + b.x) / 2 - ((b.y - a.y) / l) * off, y: (a.y + b.y) / 2 + ((b.x - a.x) / l) * off }];
    });
  }
  const n = line.length - 1, second = (i: number) => mix(way.at, way.until, i / n), thin = (i: number) => way.wide * (1 - 0.55 * (i / n));
  for (let i = 0; i < n; i++) {
    const p = line[i], q = line[i + 1];
    if (p && q) { const a = place(p), b = place(q); piece(into, a, b, thin(i), thin(i + 1), second(i), second(i + 1), depth(a), depth(b), bright); }
  }
  for (let b = 0; b < branches; b++) {
    const i = Math.floor(mix(0.06, 0.82, (b + random()) / branches) * n), p = line[i], q = line[Math.min(n, i + 3)];
    if (!p || !q) continue;
    const turn = Math.atan2(q.y - p.y, q.x - p.x) + (random() < 0.5 ? -1 : 1) * mix(0.45, 1.05, random()), reach = long * mix(0.14, 0.34, random()) * (1 - (0.5 * i) / n);
    stroke(into, { from: p, to: { x: p.x + Math.cos(turn) * reach, y: p.y + Math.sin(turn) * reach }, wide: thin(i) * 0.5, at: second(i), until: second(i) + ((way.until - way.at) * reach) / long, seed: Math.floor(random() * 1e6), rough: rough * 1.1, branches: branches > 3 ? 2 : 0, bright: bright * 0.7 }, depth, place);
  }
}

interface Storm { far: Lines; near: Lines; hit: Lines; ground: Lines; base: Lines }
function storm(): Storm {
  const sky = () => SKY, far: Lines = [], near: Lines = [], hit: Lines = [], ground: Lines = [], base: Lines = [];
  stroke(far, { from: { x: 380, y: 210 }, to: { x: 250, y: 1130 }, wide: 4.5, at: AT.far, until: AT.far + 0.05, seed: 11, branches: 6 }, sky);
  stroke(near, { from: { x: 1130, y: 60 }, to: { x: 1010, y: 1420 }, wide: 7, at: AT.near, until: AT.near + 0.06, seed: 29, branches: 8 }, sky);
  stroke(hit, { from: { x: 1010, y: -700 }, to: { x: HIT.x + 24, y: HIT.y }, wide: 13, at: AT.strike - 0.1, until: AT.strike - 0.01, seed: 46, rough: 0.12, branches: 9 }, () => 1.02);
  stroke(hit, { from: { x: 880, y: -700 }, to: { x: HIT.x - 60, y: HIT.y - 10 }, wide: 7, at: AT.strike - 0.07, until: AT.strike, seed: 83, rough: 0.13, branches: 6 }, () => 1.02);
  // on the floor the charge runs out to all sides, flat, and larger as it comes nearer
  const flat = (p: Spot): Spot => ({ x: 740 + p.x * (1 + p.y / 900), y: 2246 + p.y * 0.62 });
  const roots: [x: number, y: number, tx: number, ty: number][] = [[-250, 6, -690, 60], [-250, 10, -560, 330], [-180, 10, -300, 420], [-60, -4, -90, 470], [120, -6, 170, 450], [300, -30, 420, 360], [390, -40, 700, 230], [390, -44, 760, 20], [-240, 0, -760, -60]];
  roots.forEach(([x, y, tx, ty], i) => stroke(ground, { from: { x, y }, to: { x: tx, y: ty }, wide: 3.4, at: AT.strike + 0.02 + i * 0.006, until: AT.strike + 0.3 + i * 0.01, seed: 300 + i * 17, rough: Math.abs(ty) < 100 ? 0.34 : 0.22, branches: 5 }, (p) => floorDepth(p.y) + 0.002, flat));
  // and from the iron up the pedestal, into the soles
  const climbs: [x: number, y: number, tx: number, ty: number][] = [[470, 2060, 520, 1950], [610, 2120, 560, 1948], [690, 2110, 640, 1975], [800, 2106, 850, 1952], [930, 2100, 880, 1960], [1010, 2100, 960, 1985]];
  climbs.forEach(([x, y, tx, ty], i) => stroke(base, { from: { x, y }, to: { x: tx, y: ty }, wide: 3.6, at: AT.climb - 0.34 + i * 0.014, until: AT.climb + 0.02 + i * 0.01, seed: 500 + i * 13, rough: 0.24, branches: 4 }, () => 1.004));
  return { far, near, hit, ground, base };
}

// ---- dust and crumbs
function dust(): { behind: Float32Array; front: Float32Array } {
  const random = dice(5), behind: number[] = [], front: number[] = [];
  const puff = (into: number[], x: number, y: number, depth: number, vx: number, vy: number, size: number, grows: number, birth: number, life: number, thick: number) => into.push(x, y, depth, random(), vx, vy, size, grows, birth, life, thick, (random() - 0.5) * 0.7);
  const burst = (x: number, y: number, n: number, strong: number, birth: number, depth: number) => {
    for (let i = 0; i < n; i++) {
      const side = (random() - 0.5) * 2, up = random();
      puff(front, x + side * 80, y + (random() - 0.5) * 20, depth + random() * 0.03, side * 1150 * strong, -(60 + 760 * up * (1 - Math.abs(side) * 0.7)) * strong, (22 + 30 * random()) * strong, (70 + 130 * random()) * strong, birth + random() * 0.02, 0.6 + random() * 0.6, 0.74);
    }
  };
  burst(495, 2262, 26, 1, 0.002, 1.03); burst(1132, 2218, 20, 0.95, 0.004, 1.03); burst(800, 2270, 8, 0.7, 0.006, 1.04);
  burst(330, 2444, 5, 0.42, 0.56, 1.17); burst(505, 2418, 5, 0.4, 0.57, 1.17); burst(1190, 2376, 4, 0.38, 0.6, 1.14); burst(1320, 2440, 5, 0.42, 0.6, 1.17);
  for (let i = 0; i < 16; i++) { const x = 180 + 1080 * random(); puff(behind, x, 2200 - 60 * random(), 0.93, (x - 740) * 1.1, -(240 + 620 * random()), 50 + 40 * random(), 130 + 150 * random(), 0.01, 0.8 + random() * 0.7, 0.5); }
  return { behind: new Float32Array(behind), front: new Float32Array(front) };
}

interface Crumbs { chalk: number[]; sparks: number[]; climb: number[]; bolt: number[]; name: number[] }
function crumbs(): Crumbs {
  const random = dice(21), all: Crumbs = { chalk: [], sparks: [], climb: [], bolt: [], name: [] };
  for (let i = 0; i < 300; i++) {
    const left = i % 2 === 0, x = left ? 495 : 1132, y = left ? 2254 : 2212, a = -Math.PI * mix(0.06, 0.94, random()), v = 260 + 1500 * random() ** 1.6;
    all.chalk.push(x + (random() - 0.5) * 150, y, 1 + random() * 0.22, 1.2 + 3 * random() ** 2, Math.cos(a) * v, Math.sin(a) * v * 1.1, 0.002 + random() * 0.012, 0.35 + random() * 0.6);
  }
  for (let i = 0; i < 150; i++) {
    const x = i % 3 === 0 ? HIT.x + (random() - 0.5) * 60 : i % 3 === 1 ? 560 : 1060, a = -Math.PI * random(), v = 500 + 1900 * random();
    all.sparks.push(x, 2128 + (random() - 0.5) * 60, 1.02 + random() * 0.14, 1.1 + 1.5 * random(), Math.cos(a) * v, Math.sin(a) * v, random() * 0.02, 0.2 + random() * 0.45);
  }
  // these live by the film's clock: they leave the marble as the charge goes past
  for (let i = 0; i < 170; i++) {
    const k = i / 170, y = mix(SOLES, NECK, k), x = 690 + (random() - 0.5) * (y > 1450 ? 360 : 420), a = -Math.PI * mix(0.15, 0.85, random()), v = 60 + 340 * random();
    all.climb.push(x, y, 1.05 + random() * 0.1, 0.9 + 1.6 * random() ** 2, Math.cos(a) * v, Math.sin(a) * v, mix(AT.climb, 3.3, k) + (random() - 0.5) * 0.12, 0.4 + random() * 0.7);
  }
  for (let i = 0; i < 130; i++) { const a = random() * Math.PI * 2, v = 160 + 1250 * random() ** 1.5; all.bolt.push(FIST.x + (random() - 0.5) * 60, FIST.y + (random() - 0.5) * 90, 1.05 + random() * 0.2, 1 + 1.8 * random() ** 2, Math.cos(a) * v, Math.sin(a) * v, AT.bolt + random() * 0.03, 0.3 + random() * 0.6); }
  for (let i = 0; i < 160; i++) all.name.push(130 + 1190 * random(), random(), 0.9 + random() * 0.2, 1 + 1.8 * random() ** 2, (random() - 0.5) * 420, -60 - 300 * random(), AT.name + random() * 0.34, 0.4 + random() * 0.6);
  return all;
}

// ---- the callouts, where the picture has them
interface Callout { at: number; word: string; target: Spot; elbow: Spot; end: Spot; side: -1 | 1; value: (k: number) => string | null; unit: string }
const whole = (v: number) => Math.round(v).toLocaleString('ro-RO', { useGrouping: false });
function callouts(f: Facts): Callout[] {
  const counted = (v: number | null, say: (x: number) => string) => (k: number) => (v ? say(v * k) : null), tons = (f.volume ?? 0) >= 1000;
  return [
    { at: AT.reps, word: 'REPS', target: { x: 563.5, y: 1460.5 }, elbow: { x: 483, y: 1541.5 }, end: { x: 347, y: 1541.5 }, side: 1, value: counted(f.reps, whole), unit: '' },
    { at: AT.sets, word: 'SETS', target: { x: 476, y: 1157 }, elbow: { x: 420, y: 1213 }, end: { x: 301, y: 1213 }, side: 1, value: counted(f.sets, whole), unit: '' },
    { at: AT.volume, word: 'VOL', target: { x: 599, y: 925 }, elbow: { x: 523, y: 846.5 }, end: { x: 400, y: 846.5 }, side: 1, value: counted(f.volume, tons ? (v) => (v / 1000).toLocaleString('ro-RO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : whole), unit: tons ? 't' : 'kg' },
    { at: AT.max, word: '1RM', target: { x: 795.5, y: 977 }, elbow: { x: 864, y: 907.7 }, end: { x: 966, y: 907.7 }, side: -1, value: counted(f.max, whole), unit: 'kg' },
  ];
}
/** `wide`: how much room what stands on the line will take in the end. */
function calloutLines(list: Callout[], wide: (c: Callout) => number): Lines {
  const lines: Lines = [];
  for (const c of list) {
    const d = statueDepth(c.target.x, c.target.y), way = Math.atan2(c.elbow.y - c.target.y, c.elbow.x - c.target.x);
    piece(lines, c.target, { x: c.target.x + 0.1, y: c.target.y }, 7.5, 7.5, c.at, c.at, d, d);
    for (const { r, from } of [{ r: 15, from: 0.03 }, { r: 21, from: 0.07 }]) {
      const spot = (i: number): Spot => ({ x: c.target.x + Math.cos(way + (i / 30) * Math.PI * 2) * r, y: c.target.y + Math.sin(way + (i / 30) * Math.PI * 2) * r });
      for (let i = 0; i < 30; i++) piece(lines, spot(i), spot(i + 1), 1.5, 1.5, c.at + from + i * 0.005, c.at + from + (i + 1) * 0.005, d, d, 0.9);
    }
    const start = { x: c.target.x + Math.cos(way) * 21, y: c.target.y + Math.sin(way) * 21 };
    piece(lines, start, c.elbow, 1.9, 1.9, c.at + 0.08, c.at + 0.2, d, d);
    piece(lines, c.elbow, { x: c.elbow.x - c.side * Math.max(Math.abs(c.end.x - c.elbow.x), wide(c)), y: c.elbow.y }, 1.9, 1.9, c.at + 0.2, c.at + 0.34, d, d);
  }
  return lines;
}

/** The chart's line: it takes half a second whatever its length. */
function chartLines(points: Spot[]): Lines {
  const lines: Lines = [], long = points.slice(1).map((p, i) => Math.hypot(p.x - (points[i]?.x ?? p.x), p.y - (points[i]?.y ?? p.y))), sum = long.reduce((a, b) => a + b, 0) || 1;
  let gone = 0;
  points.slice(1).forEach((q, i) => {
    const p = points[i], step = long[i] ?? 0;
    if (!p) return;
    const pieces = Math.max(1, Math.round(step / 40)), at = (k: number): Spot => ({ x: mix(p.x, q.x, k), y: mix(p.y, q.y, k) }), start = gone, second = (k: number) => AT.chart + 0.5 * inOut((start + step * k) / sum);
    for (let j = 0; j < pieces; j++) { const a = at(j / pieces), b = at((j + 1) / pieces); piece(lines, a, b, 5.6, 5.6, second(j / pieces), second((j + 1) / pieces), templeDepth(a.x, a.y), templeDepth(b.x, b.y)); }
    gone += step;
  });
  return lines;
}

/** The weights: where each is in the picture and in the sheet they share, and how far it stands. */
interface Iron { x: number; y: number; w: number; h: number; u: number; v: number; depth: number }
const BAR: Iron = { x: 300, y: 1985, w: 984, h: 300, u: 0, v: 0, depth: 1.018 }, LEFT: Iron = { x: 236, y: 2256, w: 344, h: 204, u: 0, v: 304, depth: floorDepth(2436) };
const RIGHT: Iron = { x: 1116, y: 2240, w: 284, h: 226, u: 348, v: 304, depth: floorDepth(2432) }, PLATE: Iron = { x: 1240, y: 2246, w: 136, h: 74, u: 636, v: 304, depth: floorDepth(2306) };

interface Lamp { x: number; y: number; /** How far in front of the marble. */ z: number; power: number; reach: number }

export interface Film {
  size: (stage: Stage, density: number) => void;
  /** `leaving`: how long the way out has been open, below zero until then; `mark`: where its ten lines go. */
  draw: (t: number, leaving: number, mark: Mark | null) => void;
}

export function makeFilm(gl: GL, art: Art, facts: Facts): Film {
  // light can be kept as it is only where the card draws into half floats: every iPhone of the last years does
  const fine = gl.getExtension('EXT_color_buffer_float') != null || gl.getExtension('EXT_color_buffer_half_float') != null;
  const made = (v: string, f: string) => program(gl, v, store(fine) + f);
  const P = {
    sky: made(SKY_V, SKY_F), copy: made(WHOLE_V, COPY_F), lightning: made(MESH_V, LIGHTNING_F), temple: made(MESH_V, TEMPLE_F), statue: made(MESH_V, STATUE_F), bolt: made(MESH_V, BOLT_F), iron: made(IRON_V, IRON_F),
    line: made(LINE_V, LINE_F), text: made(TEXT_V, TEXT_F), name: made(MESH_V, NAME_F), dust: made(DUST_V, DUST_F), grain: made(GRAIN_V, GRAIN_F), glint: made(MESH_V, GLINT_F),
    halve: made(WHOLE_V, HALVE_F), double: made(WHOLE_V, DOUBLE_F), screen: made(WHOLE_V, SCREEN_F), rung: made(RUNG_V, RUNG_F),
  };
  const pictures = art.map((image, name) => grey(gl, image, name === 'temple' || name === 'temple-edge' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE));
  const cloudy = noise(gl), type = letters(gl), list = callouts(facts), lit = storm(), puffs = dust(), bits = crumbs();
  const temple = grid(gl, [-600, 540, 2049, 2760], 36, templeDepth), statue = grid(gl, [280, 672, 1120, 2248], 40, statueDepth), bolt = grid(gl, [780, 560, 1240, 1700], 38, statueDepth), column = grid(gl, [1150, 1380, 1300, 1900], 30, templeDepth), lightning = grid(gl, [600, 430, 1449, 1955], 900, () => SKY);
  const square = shape(gl, [2], new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1])), nothing = must(gl.createVertexArray(), 'vertex array');
  const line = (v: Lines) => copies(gl, [4, 4, 3], new Float32Array(v)), crumb = (v: number[]) => copies(gl, [4, 4], new Float32Array(v));
  const room = (c: Callout): number => {
    const value = c.value(1);
    if (!value) return type.row([], 'word', c.word, 0, 0, 40, 1, 1, 1, 0.04) + 6;
    return type.row([], 'figure', value, 0, 0, 82, 1, 1) + (c.unit ? type.row([], 'figure', c.unit, 0, 0, 46, 1, 1) + 14 : 0);
  };
  const strokes = { far: line(lit.far), near: line(lit.near), hit: line(lit.hit), ground: line(lit.ground), base: line(lit.base), call: line(calloutLines(list, room)), chart: line(chartLines(facts.line)), arcs: line([]), name: line([]) };
  const smoke = { behind: copies(gl, [4, 4, 4], puffs.behind), front: copies(gl, [4, 4, 4], puffs.front) };
  const grains = { chalk: crumb(bits.chalk), sparks: crumb(bits.sparks), climb: crumb(bits.climb), bolt: crumb(bits.bolt), name: crumb([]) };
  const words = shape(gl, [3, 3], new Float32Array(0)), nameBox = shape(gl, [3], new Float32Array(0)), glintBox = shape(gl, [3], new Float32Array(0)), rungs = copies(gl, [4, 1], new Float32Array(0));

  interface Sized { stage: Stage; density: number; scene: Sheet; sky: Sheet; down: Sheet[]; up: Sheet[]; name: WebGLTexture }
  let now: Sized | null = null;
  const size = (stage: Stage, density: number) => {
    if (now) { for (const old of [now.scene, now.sky, ...now.down, ...now.up]) old.drop(); gl.deleteTexture(now.name); }
    const w = Math.round(stage.width * density), h = Math.round(stage.height * density);
    gl.canvas.width = w; gl.canvas.height = h;
    const down = [4, 8, 16, 32, 64].map((k) => sheet(gl, Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)), fine));
    now = { stage, density, scene: sheet(gl, w, h, fine), sky: sheet(gl, Math.ceil(w / 2), Math.ceil(h / 2), fine), down, up: down.slice(0, -1).map((x) => sheet(gl, x.width, x.height, fine)), name: nameSheet(gl, Math.min(2048, stage.name.width * stage.unit * density * 1.06)) };
    const { x, y, width } = stage.name, high = width * NAME.high, corner = (a: number, b: number) => [x + a * width, y + b * high, NAME_AT];
    nameBox.fill(new Float32Array([corner(-0.5, -0.5), corner(0.5, -0.5), corner(-0.5, 0.5), corner(-0.5, 0.5), corner(0.5, -0.5), corner(0.5, 0.5)].flat()));
    const foot = y + high * (0.5 - NAME.foot), head = y - high * (NAME.head - 0.5), own: Lines = [];
    grains.name.fill(Float32Array.from(bits.name, (v, i) => (i % 8 === 1 ? mix(foot, head, v) : v)));
    [0.24, 0.52, 0.79].forEach((at, i) => stroke(own, { from: { x: x + (at - 0.5) * width * 0.7 + 60, y: y - high / 2 - 620 }, to: { x: x + (at - 0.5) * width, y: head + 14 }, wide: 7.5 - i, at: AT.name - 0.07 + i * 0.035, until: AT.name + i * 0.035, seed: 700 + i * 31, branches: 6 }, () => NAME_AT));
    strokes.name.fill(new Float32Array(own));
  };

  const draw = (t: number, leaving: number, mark: Mark | null) => {
    if (!now) return;
    const { stage, density, scene, sky: above, down, up, name } = now, cam: Camera = cameraAt(stage, t);
    const world = worldAt(t), since = t - AT.strike, after = t >= AT.strike;

    // ---- what shines, and how much
    const far = flash(t, AT.far, 0.075, 3) + 0.7 * flash(t, AT.far + 0.13, 0.05, 4), near = flash(t, AT.near, 0.09, 5) + 0.8 * flash(t, AT.near + 0.15, 0.06, 6);
    const blow = flash(t, AT.strike - 0.012, 0.11, 7), fired = flash(t, AT.bolt, 0.13, 8) + 0.5 * flash(t, AT.bolt + 0.24, 0.08, 9), named = flash(t, AT.name, 0.12, 10) + 0.5 * flash(t, AT.name + 0.2, 0.08, 12);
    const day = smooth(span(t, 4.7, 5.55)), charge = chargeAt(t), climbing = span(t, AT.climb - 0.25, AT.climb + 0.1) * (1 - smooth(span(t, 3.2, 3.8))), burning = span(t, AT.bolt, AT.bolt + 0.05) * (1 - day);
    const ambient = after ? mix(0.05 + 0.09 * smooth(span(t, AT.strike + 0.2, 2.6)) + 0.16 * span(t, AT.bolt, AT.bolt + 0.3), 1, day) : 0.0045;
    const sky = after ? mix(0.22 + 0.3 * span(t, AT.bolt - 0.05, AT.bolt + 0.2), 1, day) : 0.05 + 0.3 * near;
    const hum = after ? (0.75 + 0.25 * dice(Math.floor(t * 30))()) * Math.exp(-since / 0.5) : 0;
    const lamps: Lamp[] = [
      { x: HIT.x, y: HIT.y - 40, z: 210, power: after ? 7 * blow + 1.5 * hum : 0, reach: 330 },
      { x: 660 + 90 * Math.sin(charge * 5), y: mix(SOLES + 30, NECK - 60, charge), z: 170, power: 1.9 * climbing * (0.86 + 0.14 * Math.sin(t * 61)), reach: 215 },
      { x: FIST.x + 14, y: FIST.y - 20, z: 150, power: 7 * fired + 1.15 * burning, reach: 370 },
      { x: stage.name.x, y: stage.name.y - 60, z: 420, power: 5 * named, reach: 620 },
    ];
    const tremble = 15 * (after ? Math.exp(-since / 0.2) : 0) + 6 * (t >= AT.bolt ? Math.exp(-(t - AT.bolt) / 0.16) : 0) + 5 * (t >= AT.name ? Math.exp(-(t - AT.name) / 0.15) : 0);
    const shake = tremble > 0.2 ? { x: tremble * Math.sin(t * 171 + 1) * 0.8, y: tremble * Math.sin(t * 217) } : { x: 0, y: 0 };

    // ---- how each kind of thing is drawn
    const over = () => { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
    const place = (p: Program) => {
      p.use();
      p.put('uRest', stage.rest.x, stage.rest.y); p.put('uCam', cam.x, cam.y); p.put('uOrbit', cam.orbit.x, cam.orbit.y);
      p.put('uScreen', stage.width, stage.height); p.put('uShake', shake.x, shake.y); p.put('uLens', cam.zoom, stage.unit, cam.roll);
    };
    const light = (p: Program) => { p.many('uLamp', 4, lamps.flatMap((l) => [l.x, l.y, l.z, l.power])); p.many('uReach', 1, lamps.map((l) => l.reach)); };
    const everywhere = () => { gl.bindVertexArray(nothing); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const lines = (what: Shape, burst: number, level: number, tail: number, halo = 0, glow = 1) => {
      place(P.line);
      P.line.put('uDense', density); P.line.put('uWide', 1); P.line.put('uHalo', halo); P.line.put('uGlow', glow); P.line.put('uSharp', 0.004); P.line.put('uLit', t, burst, level, tail);
      // a joint is in two pieces at once: the brighter one counts, not their sum
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); what.draw(); over();
    };
    const grain = (what: Shape, clock: number, fall: number, bright: number, glow: number) => { place(P.grain); P.grain.put('uWorld', clock); P.grain.put('uFall', fall); P.grain.put('uLight', bright); P.grain.put('uGlow', glow); what.draw(); };
    const chalk = (what: Shape) => { place(P.dust); P.dust.put('uWorld', world); P.dust.put('uAmbient', ambient * 0.8); P.dust.put('uSource', lamps[world < 1 ? 0 : 2]?.x ?? 0, HIT.y - 160); P.dust.look('uNoise', 0, cloudy); light(P.dust); what.draw(); };
    const text = (v: number[], bright: number, glow: number) => { if (!v.length) return; words.fill(new Float32Array(v)); place(P.text); P.text.look('uLetters', 0, type.picture); P.text.put('uLight', bright); P.text.put('uGlow', glow); words.draw(); };

    // ---- the sky, and in it, behind everything, the name. The clouds are soft: half as many points show them as well
    above.into();
    gl.disable(gl.BLEND);
    place(P.sky);
    P.sky.put('uDepth', SKY); P.sky.put('uSky', sky); P.sky.put('uDrift', t * 0.006);
    P.sky.look('uStorm', 0, pictures.storm); P.sky.look('uNoise', 1, cloudy);
    P.sky.many('uFlash', 4, after ? [1240, 660, 1.5 * fired + 0.25 * hum, 620, 760, 60, 1.3 * named, 760, ...(t < 2 ? [700, 500, 0.9 * blow, 1500] : t < 2.8 ? [330, 420, 0.8 * flash(t, 2.2, 0.1, 21), 700] : [1190, 330, 0.9 * flash(t, 2.96, 0.11, 22), 800])] : [340, 330, 1.7 * far, 620, 1120, 420, 2.6 * near, 900, 960, 300, 2 * flash(t, AT.strike - 0.09, 0.1, 14), 1200]);
    everywhere();
    scene.into();
    P.copy.use(); P.copy.look('uFrom', 0, above.picture);
    everywhere();
    over();
    if (t > AT.bolt - 0.04) {
      place(P.lightning); P.lightning.put('uLit', (t - AT.bolt + 0.04) / 0.2, 7 * (0.2 + fired), mix(0.5, 1, day), 0.8);
      P.lightning.look('uStorm', 0, pictures.storm); P.lightning.look('uLightning', 1, pictures.lightning); lightning.draw();
    }
    if (t < AT.strike) { lines(strokes.far, 2.4 * far, 0, 0.5, 5); lines(strokes.near, 3 * near, 0, 0.5, 5); }
    const gone = span(leaving, 0, 0.1);
    if (t > AT.name - 0.1 && gone < 1) {
      const rise = span(t, AT.name + 0.02, AT.name + 0.42), first = span(t, AT.name - 0.03, AT.name);
      place(P.name);
      P.name.put('uBox', stage.name.x, stage.name.y, stage.name.width, stage.name.width * NAME.high); P.name.put('uCap', NAME.foot, NAME.head);
      P.name.put('uStep', span(t, AT.name - 0.03, AT.name + 0.12), 12.4 * mix(rise, out(rise, 2), 0.4), Math.max(named, 0.5 * (1 - rise)) * first, gone);
      P.name.look('uName', 0, name); P.name.look('uNoise', 1, cloudy);
      nameBox.draw();
      if (t < AT.name + 0.7) { lines(strokes.name, 3.4 * named, 0, 0.3, 5); grain(grains.name, t, 900, 2.2, 0.8); }
    }

    // ---- the temple and the floor, with the line of the strength between the columns
    const building = (what: Shape, cut: number) => {
      place(P.temple);
      P.temple.put('uAmbient', ambient); P.temple.put('uBlur', clamp((cam.zoom - 1.08) * 1.9, 0, 2.1)); P.temple.put('uDay', day); P.temple.put('uCut', 1177, 1177, 0, cut);
      P.temple.look('uTemple', 0, pictures.temple); P.temple.look('uEdge', 1, pictures['temple-edge']); light(P.temple); what.draw();
    };
    building(temple, 0);
    if (t > AT.chart - 0.05) { lines(strokes.chart, 2.2, 1, 0.12, 3.4, 0.5); arrow(t, text); building(column, 1); }
    if (after && world < 4) chalk(smoke.behind);

    // ---- the statue
    place(P.statue);
    P.statue.put('uAmbient', ambient); P.statue.put('uDay', day); P.statue.put('uRim', 0.5 * near + 1.1 * fired + 0.3 * far + 0.6 * named); P.statue.put('uLit', charge * 1.12 - 0.04, after ? 5.5 * (1 - day) : 0, after ? 1 : 0, 0.045);
    P.statue.look('uStatue', 0, pictures.statue); P.statue.look('uEdge', 1, pictures['statue-edge']); P.statue.look('uRelief', 2, pictures.relief); P.statue.look('uCracks', 3, pictures.cracks);
    light(P.statue); statue.draw();
    if (t > AT.bolt - 0.05) {
      place(P.bolt); P.bolt.put('uLit', (t - AT.bolt) / 0.12, 5 * (0.15 + fired), 1, 1.2); P.bolt.look('uBolt', 0, pictures.bolt); bolt.draw();
      if (t < AT.bolt + 1) grain(grains.bolt, t, 700, 2.6, 0.9);
    }
    const stare = Math.max(1.1 * flash(t, AT.eyes, 0.3, 1), 0.34 * span(t, AT.eyes, AT.eyes + 0.1) * (1 - smooth(span(t, 4.3, 5.5))));
    if (stare > 0.004) for (const eye of [{ x: 746, y: 782, k: 1 }, { x: 784, y: 791, k: 0.8 }]) glint(place, eye, 150 * eye.k * (0.6 + 0.4 * Math.min(1, stare)), 1.5 * stare * eye.k);
    const struck = flash(t, AT.bolt - 0.03, 0.09, 1);
    if (struck > 0.01) glint(place, FIST, 520, 2.6 * struck);
    if (t > AT.climb && t < 4.6) grain(grains.climb, t, -120, 2.4, 0.9);

    // ---- in front of it: the charge on the floor, the weights and the chalk
    if (after && t < AT.climb + 0.7) { lines(strokes.ground, 3.2, 0, 0.26, 4); lines(strokes.base, 3.6, 0, 0.24, 4); }
    irons(t, world, ambient, day, place, light);
    if (after && since < 1.1) { const own = arcs(t, since); if (own.length) { strokes.arcs.fill(new Float32Array(own)); lines(strokes.arcs, 0, 2.2 * (1 - 0.7 * span(since, 0.3, 1.1)), 1, 4); } }
    if (after && world < 4) { chalk(smoke.front); grain(grains.chalk, world, 1500, 0.55 + 1.6 * blow + 0.5 * hum, 0); grain(grains.sparks, world, 2600, 3.2, 1); }
    if (t > AT.strike - 0.11 && since < 0.5) lines(strokes.hit, 5 * Math.max(blow, after ? 0 : 0.5), 0, 0.16, 5);
    if (t >= AT.reps) { const { shade, said } = calls(t); text(shade, 0, 0); lines(strokes.call, 2.4, 0.95, 0.09, 0, 0.25); text(said, 0.96, 0.05); }

    // ---- the glow, small and wide
    gl.disable(gl.BLEND);
    let from = scene;
    down.forEach((to, i) => { to.into(); P.halve.use(); P.halve.look('uFrom', 0, from.picture); P.halve.put('uStep', (i ? 1 : 1.2) / from.width, (i ? 1 : 1.2) / from.height); P.halve.put('uFirst', i ? 0 : 1); everywhere(); from = to; });
    for (let i = up.length - 1; i >= 0; i--) {
      const to = up[i], own = down[i];
      if (!to || !own) continue;
      to.into(); P.double.use(); P.double.look('uFrom', 0, from.picture); P.double.look('uOwn', 1, own.picture); P.double.put('uStep', 0.5 / from.width, 0.5 / from.height); P.double.put('uWide', 0.62); everywhere(); from = to;
    }

    // ---- onto the screen
    const onScreen = (p: Spot, d: number): Spot => {
      const k = cam.zoom ** d * stage.unit, x = (p.x - mix(stage.rest.x, cam.x, d) + (d - 1) * cam.orbit.x) * k, y = (p.y - mix(stage.rest.y, cam.y, d) + (d - 1) * cam.orbit.y) * k;
      return { x: 0.5 + (Math.cos(cam.roll) * x - Math.sin(cam.roll) * y + shake.x) / stage.width, y: 0.5 - (Math.sin(cam.roll) * x + Math.cos(cam.roll) * y + shake.y) / stage.height };
    };
    const push = after && world < 0.62 ? { ...onScreen(HIT, 1), r: 0.03 + world * 1.9, k: 0.05 * (1 - world / 0.62) } : t > AT.bolt && t < AT.bolt + 0.5 ? { ...onScreen(FIST, 1.03), r: (t - AT.bolt) * 1.7, k: 0.022 * (1 - (t - AT.bolt) / 0.5) } : { x: 0, y: 0, r: 0, k: 0 };
    const white = (after ? 1.3 * Math.exp(-since / 0.05) : 0) + (t >= AT.bolt ? 0.32 * Math.exp(-(t - AT.bolt) / 0.06) : 0) + (t >= AT.name ? 0.2 * Math.exp(-(t - AT.name) / 0.06) : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    P.screen.use();
    P.screen.look('uScene', 0, scene.picture); P.screen.look('uGlow', 1, from.picture);
    P.screen.put('uWave', push.x, push.y, push.r, push.k); P.screen.put('uTone', mix(0.85, 0.16, day), white, 0.55 * (1 - day), 0.03);
    P.screen.put('uSize', stage.width, stage.height); P.screen.put('uTime', Math.floor(t * 24) / 24); P.screen.put('uSeen', smooth(span(t, 0, 0.08)));
    P.screen.many('uSlat', 1, Array.from({ length: 10 }, (_, i) => openAt(leaving, i)));
    everywhere();
    if (leaving <= 0) return;
    rungs.fill(new Float32Array(rungsAt(stage, leaving, mark).flatMap((r) => [r.x, r.y, r.half, r.thick, r.seen])));
    over(); P.rung.use(); P.rung.put('uScreen', stage.width, stage.height); P.rung.put('uDense', density); rungs.draw();
  };

  const irons = (t: number, world: number, ambient: number, day: number, place: (p: Program) => void, light: (p: Program) => void) => {
    place(P.iron);
    P.iron.put('uAmbient', ambient); P.iron.put('uDay', day); P.iron.look('uIron', 0, pictures.iron); P.iron.look('uEdge', 1, pictures['iron-edge']); light(P.iron);
    const show = (what: Iron, dx: number, dy: number, angle: number, flip = 1) => { P.iron.put('uBox', what.x, what.y, what.w, what.h); P.iron.put('uFrom', what.u, what.v); P.iron.put('uDepth', what.depth); P.iron.put('uMove', dx, dy, angle, flip); P.iron.put('uSeen', 1); square.draw(); };
    const plate = bounce(world - 0.012, 190, 2, 0.05), left = bounce(world - 0.006, 250, 3, 0.09), right = bounce(world - 0.016, 215, 3, 0.09), bar = bounce(world, 84, 4), swing = (b: typeof bar) => (b.jump ? 0.12 : 1) * Math.sin(Math.PI * b.through) * (b.jump % 2 ? -1 : 1);
    show(PLATE, 10 * swing(plate), -plate.up, 0.5 * swing(plate), plate.jump ? 1 : Math.cos(2 * Math.PI * plate.through));
    // it comes down with the lightning
    const falls = span(t, AT.strike, AT.strike - 0.13);
    if (t > AT.strike - 0.13) show(BAR, 0, -bar.up - 2300 * falls, 0.05 * swing(bar) - 0.12 * falls);
    show(LEFT, -26 * swing(left), -left.up, -0.62 * swing(left));
    show(RIGHT, 30 * swing(right), -right.up, 0.56 * swing(right));
  };

  /** A point of light with its rays, on the marble. */
  const glint = (place: (p: Program) => void, at: Spot, size: number, power: number) => {
    const d = statueDepth(at.x, at.y), [l, r, a, b] = [at.x - size, at.x + size, at.y - size, at.y + size];
    glintBox.fill(new Float32Array([l, a, d, r, a, d, l, b, d, l, b, d, r, a, d, r, b, d]));
    place(P.glint); P.glint.put('uSpot', at.x, at.y, size, power); glintBox.draw();
  };

  /** Short arcs that crawl on the bar while it cools down, others every 24th of a second. */
  const arcs = (t: number, since: number): Lines => {
    const beat = Math.floor(t * 24), random = dice(beat * 131 + 9), own: Lines = [], { up } = bounce(worldAt(t), 84, 4), at = t - 0.02;
    const spot = (k: number): Spot => ({ x: mix(400, 1235, k), y: mix(2143, 2098, k) - up });
    for (let i = 0; i < 5; i++) {
      if (random() < span(since, 0.35, 1.1)) continue;
      const a = random(), b = clamp(a + (random() - 0.5) * 0.9), p = spot(a), q = spot(b), middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + (random() - 0.6) * 150 }, look = { wide: 2.6, at, until: at, rough: 0.3, branches: 1 };
      stroke(own, { ...look, from: p, to: middle, seed: beat * 7 + i }, () => 1.03); stroke(own, { ...look, from: middle, to: q, seed: beat * 11 + i }, () => 1.03);
    }
    return own;
  };

  /** The point of the chart's line, once the line is there. */
  const arrow = (t: number, text: (v: number[], bright: number, glow: number) => void) => {
    const seen = span(t, AT.chart + 0.5, AT.chart + 0.56), tip = facts.line.at(-1), before = facts.line.at(-2);
    if (!seen || !tip || !before) return;
    const size = 36 * (1.25 - 0.25 * out(span(t, AT.chart + 0.5, AT.chart + 0.7))), v: number[] = [];
    type.point(v, tip, Math.atan2(tip.y - before.y, tip.x - before.x), size, templeDepth(tip.x, tip.y), seen);
    text(v, 1 + 2 * (1 - span(t, AT.chart + 0.5, AT.chart + 0.8)), 0.6);
  };

  /** The callouts' words and numbers, and the shade under them. */
  const calls = (t: number): { shade: number[]; said: number[] } => {
    const shade: number[] = [], said: number[] = [];
    for (const c of list) {
      const k = span(t, c.at + 0.12, c.at + 0.3), d = statueDepth(c.target.x, c.target.y), value = c.value(out(span(t, c.at + 0.14, c.at + 0.66), 4));
      if (!k) continue;
      const x = c.side > 0 ? c.elbow.x - 2 : c.elbow.x + 4, base = c.elbow.y - 13, rise = 14 * (1 - out(k));
      type.blob(shade, x - c.side * 64, base - (value ? 38 : 8), value ? 360 : 270, value ? 240 : 150, d, 0.62 * k);
      if (!value) { type.row(said, 'word', c.word, x, base + rise, 40, d, k, c.side, 0.04); continue; }
      const small = (at: number) => (c.unit ? type.row(said, 'figure', c.unit, at, base + rise, 46, d, 0.86 * k, c.side) + 8 : 0), large = (at: number) => type.row(said, 'figure', value, at, base + rise, 82, d, k, c.side);
      if (c.side > 0) large(x - small(x)); else small(x + large(x) + 8);
      type.row(said, 'word', c.word, x, base - 71 + rise, 31, d, 0.88 * k, c.side, 0.05);
    }
    return { shade, said };
  };

  return { size, draw };
}
