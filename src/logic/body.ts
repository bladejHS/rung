/* Body tracking (rail 2, Mindset): weekly averages of the scale, the rate against the goal, the waist as tiebreaker and
   the five scenarios of Table 3.4. Pure. */
import type { Goal, Level } from './profile.ts';

export interface Week { start: string; avg: number; n: number }

export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const weekdayOf = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
export const mondayOf = (date: string) => addDays(date, -weekdayOf(date));

/** Weeks with at least 2 weigh-ins (the book: 2–7 a week, compared as averages), oldest first. */
export function weeklyAverages(weights: Record<string, number>): Week[] {
  const map = new Map<string, number[]>();
  for (const [d, kg] of Object.entries(weights)) {
    const w = mondayOf(d);
    map.set(w, [...(map.get(w) ?? []), kg]);
  }
  return [...map.entries()]
    .filter(([, list]) => list.length >= 2)
    .map(([start, list]) => ({ start, n: list.length, avg: Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 100) / 100 }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** % of body weight a week, over up to the last 3 weeks of averages; null with fewer than 2. */
export function weeklyRate(weeks: Week[]): number | null {
  const w = weeks.slice(-4);
  if (w.length < 2) return null;
  const first = w[0]!, last = w[w.length - 1]!;
  const span = (Date.parse(last.start) - Date.parse(first.start)) / (7 * 864e5);
  if (span <= 0) return null;
  return Math.round((((last.avg - first.avg) / first.avg) * 100 / span) * 100) / 100;
}

/** The rate the goal asks for, % a week (chapter 3 and Table 14.2). A month is taken as 4.3 weeks. */
export function targetRate(goal: Goal, level: Level): [number, number] {
  if (goal === 'fatloss') return [-1, -0.5];
  if (goal === 'muscle') return level === 'beginner' ? [0.23, 0.47] : [0.12, 0.23];
  return [-0.25, 0.25];
}

export interface Scenario { n: 1 | 2 | 3 | 4 | 5; title: string; text: string; good: boolean }

/** Table 3.4: which of the five outcomes the data shows. `strength` is the % change of the main lifts. */
export function scenario(rate: number | null, strength: number | null, waistDelta: number | null): Scenario | null {
  if (rate == null || strength == null) return null;
  const up = strength > 1, down = strength < -2;
  const leaner = waistDelta != null ? waistDelta < -1 : false;
  if (rate > 0.5 && (waistDelta == null || waistDelta > 1)) {
    return { n: 4, good: false, title: 'Câștig cu prea multă grăsime', text: 'Greutatea urcă repede și talia crește. Încetinește surplusul (sau treci printr-o slăbire), forța singură nu justifică ritmul.' };
  }
  if (rate < -1 && down) {
    return { n: 5, good: false, title: 'Slăbire cu pierdere de mușchi', text: 'Greutatea scade repede și forța scade. Crește caloriile puțin și verifică proteina și somnul.' };
  }
  if (Math.abs(rate) <= 0.25 && up && (waistDelta == null || waistDelta <= 0)) {
    return { n: 3, good: true, title: 'Recompoziție', text: 'Forța urcă, greutatea stă, talia nu crește: pierzi grăsime și câștigi mușchi în același timp. Continuă.' };
  }
  if (rate < -0.25 && !down) {
    return { n: 2, good: true, title: 'Slăbire cu mușchii păstrați', text: 'Greutatea scade în ritm bun și forța se ține. Exact ce vrei într-o slăbire.' };
  }
  if (rate > 0 && up) {
    return { n: 1, good: true, title: 'Câștig curat', text: 'Forța urcă, greutatea urcă în ritmul țintă' + (leaner ? ', iar talia scade' : '') + '. Continuă.' };
  }
  return null;
}

/** Waist change, cm, between the first and the last of the last 4 readings. More than 1 cm is likely fat. */
export function waistDelta(waist: Record<string, number>): number | null {
  const list = Object.entries(waist).sort((a, b) => a[0].localeCompare(b[0])).slice(-4);
  if (list.length < 2) return null;
  return Math.round((list[list.length - 1]![1] - list[0]![1]) * 10) / 10;
}

/** Chapter 13: a deload started early runs to the end of the week, and through the next one when the week is almost over. */
export function earlyDeload(today: string): { from: string; until: string } {
  const sunday = addDays(mondayOf(today), 6);
  return { from: today, until: weekdayOf(today) >= 3 ? addDays(sunday, 7) : sunday };
}

/** The signs that a deload is due (Sustainability chapter). Two or more at once: deload now. */
export const DELOAD_SIGNS = [
  'Dureri de articulații care nu trec',
  'Forța scade de la o săptămână la alta',
  'Te simți epuizat, stors',
  'Febră musculară extremă care nu trece',
  'Nu mai ai chef de antrenament',
  'Dormi greu',
];
