/* When to ease off (chapters 2 and 13): the signs, the two of them the log shows by itself, how much the user sleeps,
   and how long an early deload lasts. Pure. */
import { addDays, daysBetween, mondayOf, weekdayOf } from './dates.ts';
import { bestE1rm, type Done } from './progress.ts';

/** The signs that a deload is due (Sustainability chapter). Two or more at once: deload now. */
export const DELOAD_SIGNS = [
  'Dureri de articulații care nu trec',
  'Forța scade de la o săptămână la alta',
  'Te simți epuizat, stors',
  'Febră musculară extremă care nu trece',
  'Nu mai ai chef de antrenament',
  'Dormi greu',
];
/** The two the log can answer: strength going down, short nights. */
export const WEAKER = 1, SLEEPLESS = 5;

/** Chapter 13: a deload started early runs to the end of the week, and through the next one when the week is almost over. */
export function earlyDeload(today: string): { from: string; until: string } {
  const sunday = addDays(mondayOf(today), 6);
  return { from: today, until: weekdayOf(today) >= 3 ? addDays(sunday, 7) : sunday };
}

/** The average of the last seven days' noted nights; null with fewer than three. */
export function nightsNow(sleep: Record<string, number>, today: string): number | null {
  const list = Object.entries(sleep).filter(([d]) => d <= today && daysBetween(d, today) < 7).map(([, h]) => h);
  return list.length >= 3 ? list.reduce((a, b) => a + b, 0) / list.length : null;
}

/** Strength going down: the last two sessions both at least 5% under the best of the two before them. A rep more or
 *  less moves the estimate by about 3%, so a single poor day does not count. */
export function falling(h: Done[]): boolean {
  const best = h.slice(-4).map((x) => bestE1rm(x.sets));
  const [a = 0, b = 0, c = 0, d = 0] = best;
  return best.length === 4 && Math.max(c, d) > 0 && Math.max(c, d) <= Math.max(a, b) * 0.95;
}

/** Signs nobody has to tick: strength down on two big lifts, and nights under six hours. */
export function measuredSigns(lifts: Done[][], sleep: Record<string, number>, today: string): number[] {
  const nights = nightsNow(sleep, today);
  return [...(lifts.filter(falling).length >= 2 ? [WEAKER] : []), ...(nights != null && nights < 6 ? [SLEEPLESS] : [])];
}
