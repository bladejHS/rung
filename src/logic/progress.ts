/* Progression from the log (rungs 4 and 7): double progression, RPE corrections of 5–10% from one session to the next
   and from one set to the next, the dumbbell ceiling, the estimated 1RM and its two tests, the plateau check (rung 5:
   +20% volume) and which exercises are due for a rotation. Pure. */
import type { Exercise } from '../data/exercises.ts';
import type { Prescription } from './generator.ts';
import type { Level } from './profile.ts';

export interface SetLog { kg: number; reps: number; rpe: number | null }

export interface Suggestion { kg: number | null; reps: string; note: string }

const ro = (v: number) => v.toLocaleString('ro-RO', { maximumFractionDigits: 1 });
const roundTo = (v: number, step: number) => (step > 0 ? Math.round(v / step) * step : Math.round(v * 2) / 2);

/** What to aim for next time, from the last session's working sets. */
export function suggestNext(e: Exercise, rx: Prescription, last: SetLog[] | undefined, dbMax: number): Suggestion {
  const [lo, hi] = rx.reps;
  const range = `${lo}–${hi}`;
  const sets = (last ?? []).filter((x) => x.reps > 0);
  if (!sets.length) {
    return { kg: null, reps: range, note: 'Prima dată: alege o greutate cu care ești sigur că faci repetările curat. Dacă la ultima serie îți mai rămân 2–3 repetări, urci data viitoare.' };
  }
  const kg = sets[0]!.kg;
  const lastSet = sets[sets.length - 1]!;
  const step = e.step;
  const atCeiling = e.equipment.includes('db') && kg + step > dbMax;
  // overshoot: an RPE more than 1 above the target means 5–10% less (rung 7)
  if (lastSet.rpe != null && lastSet.rpe > rx.lastRpe + 1) {
    return { kg: roundTo(kg * 0.93, step), reps: range, note: `Ultima serie a ieșit la RPE ${ro(lastSet.rpe)}, peste ținta de ${ro(rx.lastRpe)}: scazi cam 7% și rămâi în interval.` };
  }
  const allTop = sets.every((x) => x.reps >= hi);
  const easy = lastSet.rpe != null && lastSet.rpe < rx.lastRpe - 1 && lastSet.reps >= lo;
  if ((allTop || easy) && step > 0) {
    if (atCeiling) {
      return { kg, reps: `${hi}+`, note: `Ai ajuns la ganterele de ${dbMax} kg. Progresezi altfel: repetări peste interval, coborâre de 3 secunde și o pauză de o secundă în întindere.` };
    }
    return { kg: roundTo(kg + step, step), reps: `${lo}–${hi}`, note: easy && !allTop ? `RPE ${ro(lastSet.rpe ?? 0)}, sub țintă: urci greutatea cu ${ro(step)} kg.` : `Toate seriile au atins ${hi} repetări: +${ro(step)} kg și revii la ${lo}.` };
  }
  if (allTop && step === 0) return { kg: null, reps: `${hi + 2}`, note: 'Cu greutatea corpului: adaugi repetări, o coborâre mai lentă sau o variantă mai grea.' };
  const weakest = sets.reduce((a, b) => (b.reps < a.reps ? b : a));
  return { kg, reps: `${Math.min(hi, weakest.reps + 1)}+`, note: `Aceeași greutate. Încearcă cel puțin o repetare în plus pe seria cu ${weakest.reps}.` };
}

/** Rung 7 inside the session: a set more than one RPE point off its target moves the next set's weight by 5–10%. */
export function correctSet(e: Exercise, kg: number, rpe: number | null, target: number, dbMax: number): { kg: number; note: string } | null {
  if (rpe == null || kg <= 0 || e.step <= 0) return null;
  const off = rpe - target;
  if (Math.abs(off) <= 1) return null;
  const share = Math.abs(off) >= 2 ? 0.1 : 0.05;
  const goal = ro(target);
  if (off > 0) {
    const next = Math.max(e.step, Math.min(kg - e.step, roundTo(kg * (1 - share), e.step)));
    return next < kg ? { kg: next, note: `Mai greu decât ținta (RPE ${goal}): seria următoare cu ${ro(next)} kg.` } : null;
  }
  const next = Math.max(kg + e.step, roundTo(kg * (1 + share), e.step));
  if ((e.equipment.includes('db') && next > dbMax) || next > kg * 1.15) return { kg, note: `Mai ușor decât ținta (RPE ${goal}), dar saltul de greutate e prea mare: aceeași greutate, 1–3 repetări în plus.` };
  return { kg: next, note: `Mai ușor decât ținta (RPE ${goal}): seria următoare cu ${ro(next)} kg.` };
}

/** Estimated 1RM (Epley), with the reps left in reserve added when the RPE is known. */
export function e1rm(kg: number, reps: number, rpe: number | null = null): number {
  if (kg <= 0 || reps <= 0) return 0;
  const rir = rpe != null ? Math.max(0, 10 - rpe) : 0;
  const total = reps + rir;
  return Math.round((total <= 1 ? kg : kg * (1 + total / 30)) * 10) / 10;
}

/** Table 10.1: the most reps possible at a share of 1RM, and the reps to train with there (RPE 7–9). */
export const PCT_TABLE: [number, string, string][] = [[100, '1', '—'], [95, '1–2', '—'], [90, '2–4', '1–2'], [85, '4–7', '2–5'], [80, '6–10', '4–8'], [75, '8–12', '6–10'], [70, '10–15', '8–12']];

export interface TestStep { kg: number; reps: string }

/** The two ways to test a barbell lift (rung 7): as many reps as possible at 90%, or a true single, with their warm-ups. */
export function maxTests(max: number, bar = 20): { amrap: TestStep[]; single: TestStep[] } {
  const at = (pct: number, reps: string): TestStep => ({ kg: Math.max(bar, roundTo((max * pct) / 100, 2.5)), reps });
  const empty: TestStep = { kg: bar, reps: '10' };
  return {
    amrap: [empty, at(50, '6'), at(60, '4'), at(75, '3'), at(85, '1'), at(90, 'cât poți')],
    single: [empty, at(50, '6'), at(60, '4'), at(75, '2'), at(90, '1'), at(97.5, '1'), at(102.5, '1')],
  };
}

/** Weeks an exercise keeps its place before a rotation is worth offering (rung 4): beginners 3–6 months, others 2–6. */
export const ROTATE_AFTER: Record<Level, number> = { beginner: 13, intermediate: 9, advanced: 9 };

/** Whole weeks since an exercise was first logged; 0 when it was dropped for over a month or never logged. */
export function weeksInUse(dates: string[], today: string): number {
  const sorted = [...dates].filter((d) => d <= today).sort();
  const day = (d: string) => Date.parse(`${d}T12:00:00Z`) / 864e5;
  let first = '';
  for (const [i, d] of sorted.entries()) {
    const before = sorted[i - 1];
    if (!before || day(d) - day(before) > 31) first = d;
  }
  const last = sorted[sorted.length - 1];
  return first && last && day(today) - day(last) <= 31 ? Math.floor((day(today) - day(first)) / 7) : 0;
}

export function bestE1rm(sets: SetLog[]): number {
  return sets.reduce((m, x) => Math.max(m, e1rm(x.kg, x.reps, x.rpe)), 0);
}

/** A plateau: the best estimated 1RM of the last three sessions is not above the one before them. */
export function plateau(history: { date: string; sets: SetLog[] }[]): boolean {
  if (history.length < 4) return false;
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const before = bestE1rm(sorted[sorted.length - 4]!.sets);
  const recent = Math.max(...sorted.slice(-3).map((h) => bestE1rm(h.sets)));
  return before > 0 && recent <= before;
}

/** Strength change, %, between the first and the last two sessions of a list. */
export function strengthTrend(history: { date: string; sets: SetLog[] }[]): number | null {
  if (history.length < 3) return null;
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const first = bestE1rm(sorted[0]!.sets);
  const last = Math.max(...sorted.slice(-2).map((h) => bestE1rm(h.sets)));
  return first > 0 ? Math.round(((last - first) / first) * 1000) / 10 : null;
}
