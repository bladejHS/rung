/* Progression from the log (rungs 4 and 7): double progression, RPE corrections of 5–10%, the dumbbell ceiling, the
   estimated 1RM and the plateau check (rung 5: +20% volume). Pure. */
import type { Exercise } from '../data/exercises.ts';
import type { Prescription } from './generator.ts';

export interface SetLog { kg: number; reps: number; rpe: number | null }

export interface Suggestion { kg: number | null; reps: string; note: string }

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
  const atCeiling = !!e.dbLoad && kg + step > dbMax;
  // overshoot: an RPE more than 1 above the target means 5–10% less (rung 7)
  if (lastSet.rpe != null && lastSet.rpe > rx.lastRpe + 1) {
    return { kg: roundTo(kg * 0.93, step), reps: range, note: `Ultima serie a ieșit la RPE ${lastSet.rpe}, peste ținta de ${rx.lastRpe}: scazi cam 7% și rămâi în interval.` };
  }
  const allTop = sets.every((x) => x.reps >= hi);
  const easy = lastSet.rpe != null && lastSet.rpe < rx.lastRpe - 1 && lastSet.reps >= lo;
  if ((allTop || easy) && step > 0) {
    if (atCeiling) {
      return { kg, reps: `${hi}+`, note: `Ai ajuns la ganterele de ${dbMax} kg. Progresezi altfel: repetări peste interval, coborâre de 3 secunde și o pauză de o secundă în întindere.` };
    }
    return { kg: roundTo(kg + step, step), reps: `${lo}–${hi}`, note: easy && !allTop ? `RPE ${lastSet.rpe} sub țintă: urci greutatea cu ${step} kg.` : `Toate seriile au atins ${hi} repetări: +${step} kg și revii la ${lo}.` };
  }
  if (allTop && step === 0) return { kg: null, reps: `${hi + 2}`, note: 'Cu greutatea corpului: adaugi repetări, o coborâre mai lentă sau o variantă mai grea.' };
  const weakest = sets.reduce((a, b) => (b.reps < a.reps ? b : a));
  return { kg, reps: `${Math.min(hi, weakest.reps + 1)}+`, note: `Aceeași greutate. Încearcă cel puțin o repetare în plus pe seria cu ${weakest.reps}.` };
}

/** Estimated 1RM (Epley), with the reps left in reserve added when the RPE is known. */
export function e1rm(kg: number, reps: number, rpe: number | null = null): number {
  if (kg <= 0 || reps <= 0) return 0;
  const rir = rpe != null ? Math.max(0, 10 - rpe) : 0;
  const total = reps + rir;
  return Math.round((total <= 1 ? kg : kg * (1 + total / 30)) * 10) / 10;
}

/** Table 10.1: the usual reps at a share of 1RM. */
export const PCT_TABLE: [number, string][] = [[100, '1'], [95, '1–2'], [90, '2–4'], [85, '4–7'], [80, '6–10'], [75, '8–12'], [70, '10–15']];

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
