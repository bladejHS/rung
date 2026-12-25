/* The opening as a film (2026-12-25, the user: "mai spectaculoasă și mai animată", made from a picture of their own).
   One charge goes through it: the lightning throws the barbell down, the charge enters the marble through the feet and
   climbs, lighting its cracks and the numbers of the log on the way, fires the bolt in the fist, draws the line of the
   strength between the columns and burns the name into the sky, in ten rungs.
   Every frame is a function of the second alone, so any moment can be drawn and looked at on its own.
   Lengths are the picture's own pixels, 1449 across. */
import { exerciseById, type Exercise } from '../data/exercises.ts';
import { addDays } from '../logic/dates.ts';
import { bestE1rm, historyOf, loadOf } from '../logic/progress.ts';
import type { SessionLog } from '../logic/store.ts';

export interface Spot { x: number; y: number }

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const out = (x: number, power = 3) => 1 - (1 - x) ** power;
export const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
/** Numbers that look random and are the same every day. */
export const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
  return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
};

/** When each thing happens, in seconds. */
export const AT = {
  far: 0.1, near: 0.36,
  strike: 0.68, climb: 1.5,
  reps: 2.04, sets: 2.38, volume: 2.7, max: 2.94,
  eyes: 3.36, bolt: 3.8, chart: 4.22, name: 5.02,
  leave: 6, end: 7,
};
/** The moment the still version shows: everything in its place. */
export const REST = 5.95;

export const PICTURE = { w: 1449, h: 2576 };
/** The barbell where it lands, the fist, the soles and the neck: the way of the charge. */
export const HIT: Spot = { x: 800, y: 2130 }, FIST: Spot = { x: 1040, y: 1048 }, SOLES = 1935, NECK = 855;

export interface Stage {
  width: number; height: number;
  /** Screen points to one of the picture's, with the camera at rest. */
  unit: number;
  /** The point of the picture in the middle of the screen, at rest. */
  rest: Spot;
  /** The middle of the name and how wide it is. */
  name: { x: number; y: number; width: number };
}

/** A phone sees the picture from edge to edge, standing on the lower edge of the screen, with more sky above it. */
export function stageFor(width: number, height: number, top = 0): Stage {
  const unit = Math.min(width / 1330, height / 2640), tall = height / unit;
  const sky = PICTURE.h - tall + top / unit;
  return {
    width, height, unit,
    rest: { x: PICTURE.w / 2, y: PICTURE.h - tall / 2 },
    name: { x: PICTURE.w / 2, y: clamp(sky + 330, 330, 470), width: 1196 },
  };
}

export interface Camera extends Spot { zoom: number; roll: number; /** How far it went around: what is far slides against what is near. */ orbit: Spot }

type Key = [at: number, x: number, y: number, zoom: number, roll: number, orbitX: number, orbitY: number];
/** The storm from afar; behind the white of the strike the camera is already on the floor, and from there it does not
 *  stop: around the barbell, up with the charge, to the eyes, over to the bolt, back to all of it. */
const FAR: Key[] = [[0, 742, 1330, 1.2, 0, 60, 0], [0.8, 752, 1290, 1.32, 0.004, -40, 0]];
const path = (s: Stage): Key[] => [
  [AT.strike - 0.05, 640, 1840, 1.86, -0.05, -480, 20],
  [AT.strike + 0.42, 664, 1812, 1.7, -0.03, -120, 0],
  [AT.climb, 680, 1770, 1.74, 0.006, 260, 0],
  [AT.reps, 646, 1610, 1.86, 0.014, 190, 0],
  [AT.sets, 636, 1390, 1.86, 0.004, -40, 0],
  [AT.volume, 646, 1180, 1.86, -0.01, -190, 0],
  [AT.max + 0.16, 656, 1010, 1.86, -0.016, -230, 0],
  [AT.eyes + 0.08, 764, 896, 2.38, -0.012, -150, 0],
  [AT.bolt + 0.08, 902, 930, 1.74, 0.014, 80, 0],
  [4.5, 930, 1200, 1.34, 0.008, 130, 0],
  [5.5, s.rest.x, s.rest.y, 1, 0, 0, 0],
];

function along(keys: Key[], t: number): Camera {
  const last = keys.length - 1, i = clamp(keys.findIndex((k) => k[0] > t) - 1, t >= (keys[last]?.[0] ?? 0) ? last : 0, last);
  const a = keys[i], b = keys[i + 1] ?? a;
  if (!a || !b) throw new Error('camera');
  const before = keys[i - 1], after = keys[i + 2], long = b[0] - a[0], k = long > 0 ? clamp((t - a[0]) / long) : 0;
  // one smooth curve through all the points: the speed at each is that of the way from the one before to the one after
  const at = (of: (key: Key) => number) => {
    const slope = (p: Key | undefined, q: Key | undefined) => (p && q ? (0.9 * (of(q) - of(p))) / (q[0] - p[0]) : 0);
    const from = slope(before, b) * long, to = slope(a, after) * long, k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * of(a) + (k3 - 2 * k2 + k) * from + (3 * k2 - 2 * k3) * of(b) + (k3 - k2) * to;
  };
  return { x: at((q) => q[1]), y: at((q) => q[2]), zoom: Math.exp(at((q) => Math.log(q[3]))), roll: at((q) => q[4]), orbit: { x: at((q) => q[5]), y: at((q) => q[6]) } };
}
export const cameraAt = (s: Stage, t: number): Camera => (t < AT.strike ? along(FAR, t) : along(path(s), t));

/** The world's own clock from the strike on: it nearly stops while everything thrown up hangs in the air. */
const PACE: [after: number, speed: number][] = [[0, 1.1], [0.1, 1.1], [0.2, 0.2], [0.46, 0.2], [0.66, 1.25], [3, 1.1]];
export function worldAt(t: number): number {
  const s = t - AT.strike;
  if (s <= 0) return 0;
  let sum = 0;
  for (let i = 0; i < PACE.length; i++) {
    const [from, v] = PACE[i] ?? [0, 1], next = PACE[i + 1];
    if (!next || s <= next[0]) return sum + (s - from) * (next ? mix(v, mix(v, next[1], (s - from) / (next[0] - from)), 0.5) : v);
    sum += (next[0] - from) * mix(v, next[1], 0.5);
  }
  return sum;
}

/** What falls in the picture, in its pixels to a second squared: a plate of 45 cm is 260 of them across. */
const FALL = 5600;
/** Thrown up to `high`, then again to a part of it, until it lies still: how high it is and how far through each jump. */
export function bounce(world: number, high: number, times = 3, keeps = 0.24): { up: number; jump: number; through: number } {
  let from = 0, h = high;
  for (let jump = 0; jump < times; jump++) {
    const long = Math.sqrt((8 * h) / FALL), k = (world - from) / long;
    if (k < 1) return { up: k <= 0 ? 0 : 4 * h * k * (1 - k), jump, through: clamp(k) };
    from += long; h *= keeps;
  }
  return { up: 0, jump: times, through: 1 };
}

/** A flash of lightning: there at once, gone slowly, with the flicker of its return strokes. */
export function flash(t: number, at: number, long: number, seed = 1): number {
  const d = t - at;
  if (d < 0 || d > long * 6) return 0;
  const beat = Math.floor(d * 34), r = dice(seed * 977 + beat)();
  return Math.min(1, d / 0.012 + 0.4) * Math.exp(-d / long) * (beat < 1 ? 1 : 0.5 + 0.5 * r);
}

/** How far up the charge is: 0 at the soles, 1 at the neck. It gets to every callout's height just as that one lights up. */
const RISE: [at: number, up: number][] = [[AT.climb, 0], [AT.reps, 0.44], [AT.sets, 0.72], [AT.volume, 0.935], [3.02, 1]];
export function chargeAt(t: number): number {
  const i = RISE.findIndex(([at]) => t < at), a = RISE[i - 1], b = RISE[i];
  return a && b ? mix(a[1], b[1], span(t, a[0], b[0])) : i === 0 ? 0 : 1;
}

// ---- what the picture says about the person
/** The last seven days with training, the best estimated maximum, and how the strength of one lift went. */
export interface Facts { sets: number | null; reps: number | null; volume: number | null; max: number | null; line: Spot[] }

/** The line the picture itself has, for when the log is still short. */
export const DRAWN: Spot[] = [[868, 1812], [938, 1727], [974, 1754], [1006, 1734], [1061, 1735], [1101, 1628], [1135, 1653], [1184, 1580], [1232, 1612], [1298, 1474]].map(([x = 0, y = 0]) => ({ x, y }));
const CHART = { left: 868, right: 1296, low: 1800, high: 1476 };

export function factsFrom(logs: SessionLog[], lifts: Exercise[], bodyKg: number, today: string): Facts {
  const kept = logs.filter((l) => l.date <= today && l.entries.some((e) => e.sets.some((s) => s.reps > 0))).sort((a, b) => a.date.localeCompare(b.date));
  const last = kept.at(-1)?.date;
  if (!last) return { sets: null, reps: null, volume: null, max: null, line: DRAWN };
  const until = last > addDays(today, -7) ? today : last;
  const done = kept.filter((l) => l.date > addDays(until, -7) && l.date <= until).flatMap((l) => l.entries).flatMap((x) => {
    const e = exerciseById(x.exerciseId);
    return x.sets.filter((s) => s.reps > 0).map((s) => ({ reps: e?.timed ? 0 : s.reps, kg: e ? loadOf(e, s.kg, bodyKg) : s.kg }));
  });
  // a pull-up lifts the body too: as "1RM" it would look like a plate count nobody put on the bar
  const bar = lifts.filter((e) => !e.body && !e.assisted && !e.timed).map((e) => historyOf(e, kept, bodyKg).map((h) => bestE1rm(h.sets)).filter((v) => v > 0));
  const longest = bar.reduce<number[]>((a, b) => (b.length > a.length ? b : a), []), best = Math.max(0, ...bar.flat());
  return { sets: done.length, reps: done.reduce((n, s) => n + s.reps, 0), volume: done.reduce((n, s) => n + s.reps * s.kg, 0), max: best || null, line: lineOf(longest) };
}

/** What the lift trained longest went up to, from its first session to its last, between the columns. The best so far, not
 *  each day's: a lighter week is no loss. A change under a tenth keeps its size: a kilogram must not look like a mountain. */
function lineOf(days: number[]): Spot[] {
  const best = days.reduce<number[]>((a, v) => [...a, Math.max(v, a.at(-1) ?? 0)], []), n = Math.min(8, best.length);
  if (n < 4 || best.at(-1) === best[0]) return DRAWN;
  const values = Array.from({ length: n }, (_, i) => best[Math.round((i * (best.length - 1)) / (n - 1))] ?? 0);
  const high = Math.max(...values), low = Math.min(...values), room = Math.max(high - low, high * 0.1), middle = (high + low) / 2;
  return values.map((v, i) => ({ x: mix(CHART.left, CHART.right, i / (values.length - 1)), y: mix(CHART.low, CHART.high, 0.5 + (v - middle) / room) }));
}

// ---- the end: the ten rungs of the name stretch across the screen, open it onto the app and climb into its mark
/** Where the name's letters begin and end in its sheet, from its lower edge, and the sheet's height to its width. */
export const NAME = { high: 0.31, foot: 0.22, head: 0.78 };
/** How open a slat is, the topmost being 0, some seconds after the film left. */
export const openAt = (since: number, slat: number) => inOut(span(since, 0.26 + (9 - slat) * 0.022, 0.7 + (9 - slat) * 0.022));

/** The mark of the app on the screen: the two ends of its rungs, the height of each from the lowest up, how thick they are. */
export interface Mark { left: number; right: number; rungs: number[]; thick: number }
export interface Rung { x: number; y: number; half: number; thick: number; seen: number }
export function rungsAt(s: Stage, since: number, mark: Mark | null): Rung[] {
  if (since <= 0) return [];
  const high = s.name.width * NAME.high * s.unit, top = s.height / 2 + (s.name.y - s.rest.y) * s.unit - high / 2, cap = (NAME.head - NAME.foot) * high;
  return Array.from({ length: 10 }, (_, i) => {
    const wide = out(span(since, 0, 0.3), 4), down = inOut(span(since, 0.04, 0.34)), slat = 9 - i;
    const from = top + high * (1 - NAME.foot) - (cap * (i + 0.5)) / 10, edge = (s.height * (slat + 1 - openAt(since, slat))) / 10;
    const y = mix(from, edge, down), thick = mix(cap * 0.05, 2, out(span(since, 0, 0.22)));
    const fly = inOut(span(since, 0.52 + i * 0.012, 0.9 + i * 0.012));
    if (!mark) return { x: s.width / 2, y, half: (s.width / 2 + 4) * mix((s.name.width * s.unit) / s.width, 1, wide), thick, seen: 1 - span(since, 0.6, 0.9) };
    const half = mix((s.name.width * s.unit) / 2, s.width / 2 + 4, wide);
    return { x: mix(s.width / 2, (mark.left + mark.right) / 2, fly), y: mix(y, mark.rungs[i] ?? y, fly), half: mix(half, (mark.right - mark.left) / 2 + mark.thick / 2, fly), thick: mix(thick, mark.thick / 2, fly), seen: 1 };
  });
}
