/* The cardio of the week, put on its days by the app (chapter 14, "Cardio"): easy sessions of 30–60 minutes, after the
   weights or on a free day, fewer for those already on their feet, and the first thing to go when fatigue shows. Pure. */
import { addDays, daysBetween } from './dates.ts';
import type { WeekPlan } from './generator.ts';
import type { CardioKind, Goal, Profile } from './profile.ts';

export interface CardioDay { date: string; minutes: number; kind: CardioKind; done: boolean }
/** A training day of the week, and whether it works the legs. */
export interface TrainingDay { date: string; legs: boolean }

/** Sessions a week, inside the book's 2–5; one fewer in a lighter week or with a sign of fatigue. */
export function cardioCount(p: Pick<Profile, 'goal' | 'job'>, light: boolean): number {
  const base = (p.goal === 'fatloss' ? 3 : 2) + (p.job === 'desk' ? 1 : p.job === 'physical' ? -1 : 0);
  return Math.max(1, base - (light ? 1 : 0));
}

/** Five minutes more each week, from 30 up to 60 when losing fat and to 45 otherwise. */
export const cardioMinutes = (goal: Goal, w: Pick<WeekPlan, 'week' | 'deload'>, light: boolean): number =>
  (light || w.deload ? 30 : Math.min(goal === 'fatloss' ? 60 : 45, 25 + 5 * w.week));

/** The minutes of one session through a block, week by week, with the lighter week at the end. */
export const cardioRise = (goal: Goal, weeks: number): number[] =>
  Array.from({ length: weeks }, (_, i) => cardioMinutes(goal, { week: i + 1, deload: i + 1 === weeks }, false));

export function planCardio(p: Pick<Profile, 'goal' | 'job' | 'cardio'>, training: TrainingDay[], monday: string, today: string, done: Record<string, number>, w: WeekPlan, light: boolean): CardioDay[] {
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const kinds: CardioKind[] = p.cardio.length ? p.cardio : ['bike', 'incline'];
  const minutes = cardioMinutes(p.goal, w, light);
  const made = week.filter((d) => (done[d] ?? 0) > 0);
  const legs = (d: string) => training.some((t) => t.date === d && t.legs), trains = (d: string) => training.some((t) => t.date === d);
  const chosen: string[] = [];
  const cost = (d: string): number => {
    const taken = [...made, ...chosen];
    const resting = week.filter((x) => !trains(x) && !taken.includes(x));
    return (legs(d) ? 2 : trains(d) ? 0.6 : 0) + (legs(addDays(d, 1)) ? 0.5 : 0) + (taken.some((x) => Math.abs(daysBetween(x, d)) === 1) ? 0.4 : 0)
      // one day of the week stays free of everything
      + (resting.length === 1 && resting[0] === d ? 1.5 : 0);
  };
  const open = week.filter((d) => d >= today && !made.includes(d));
  for (let n = cardioCount(p, light || w.deload) - made.length; n > 0; n--) {
    const next = open.filter((d) => !chosen.includes(d)).sort((a, b) => cost(a) - cost(b) || a.localeCompare(b))[0];
    if (!next) break;
    chosen.push(next);
  }
  const turn = daysBetween('2024-01-01', monday) / 7;
  return [...made, ...chosen].sort().map((date, i) => ({ date, minutes: done[date] || minutes, kind: kinds[(turn + i) % kinds.length] ?? 'bike', done: made.includes(date) }));
}
