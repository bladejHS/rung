/* The nutrition numbers of chapter 14, the same engine NUTRIX runs on: Mifflin-St Jeor × Table 14.1, the goal's change
   from Table 14.2, protein from Table 14.4, fat 20–35%, carbs the rest, fibre from Table 14.6, and the amounts around
   training. Pure. */
import type { Goal, Job, Profile } from './profile.ts';

export const bmr = (p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age'>) =>
  Math.round(10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'm' ? 5 : -161));

/** Table 14.1, middle of each range; the multipliers already include the lifting. */
export const JOB_FACTOR: Record<Job, number> = { desk: 1.35, light: 1.65, standing: 1.9, physical: 2.1 };

/** The low end of each range, for a slow metabolism. */
export const JOB_FACTOR_LOW: Record<Job, number> = { desk: 1.2, light: 1.5, standing: 1.8, physical: 2.0 };

export const maintenance = (p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age' | 'job' | 'slow'>) =>
  Math.round(bmr(p) * (p.slow ? JOB_FACTOR_LOW : JOB_FACTOR)[p.job]);

/** Weekly loss, % of body weight: 1% with a lot of fat to lose, 0.75% in between, 0.5% when lean (chapter 3). */
export function cutRate(p: Pick<Profile, 'sex' | 'bf'>): number {
  if (p.bf == null) return 0.75;
  const [mid, high] = p.sex === 'm' ? [15, 25] : [23, 32];
  return p.bf >= high ? 1 : p.bf >= mid ? 0.75 : 0.5;
}

/** The deficit the rate asks for at 1100 kcal a day per kg a week, held between 10 and 20% (Table 14.2). The same rule
 *  NUTRIX uses, so both apps give the same number. */
export function cutDeficit(p: Pick<Profile, 'sex' | 'bf' | 'weightKg'>, maint: number): number {
  const asked = ((p.weightKg * cutRate(p)) / 100) * 1100;
  return Math.round(Math.min(maint * 0.2, Math.max(maint * 0.1, asked)));
}

/** Table 14.2: change from maintenance. Muscle gain: lean bulk for the experienced, a standard one for beginners. */
export function goalChange(goal: Goal, beginner: boolean): { pct: number; label: string } {
  if (goal === 'fatloss') return { pct: -0.15, label: 'Slăbire: 10–20% sub menținere' };
  if (goal === 'recomp') return { pct: -0.05, label: 'Recompoziție: în jurul menținerii, ușor sub' };
  if (goal === 'muscle') return beginner ? { pct: 0.1, label: 'Masă: surplus de 10%' } : { pct: 0.075, label: 'Masă curată: surplus de 5–10%' };
  return { pct: 0.05, label: 'Forță: ușor peste menținere' };
}

const highFat = (p: Pick<Profile, 'sex' | 'bf'>) => p.bf != null && p.bf >= (p.sex === 'm' ? 25 : 32);

/** Table 14.4: a cut 1.8–2.7 g/kg, otherwise 1.6–2.2; on the goal weight when body fat is high. */
export function protein(p: Pick<Profile, 'sex' | 'bf' | 'weightKg' | 'goalKg' | 'goal'>): { g: number; perKg: number; onKg: number } {
  const perKg = p.goal === 'fatloss' ? 2.2 : 1.9;
  let onKg = p.weightKg;
  if (highFat(p)) {
    const lean = p.weightKg * (1 - (p.bf ?? 0) / 100);
    const atTarget = lean / (1 - (p.sex === 'm' ? 0.15 : 0.25));
    onKg = p.goalKg && p.goalKg < p.weightKg ? p.goalKg : Math.round(atTarget * 10) / 10;
  }
  return { g: Math.round((perKg * onKg) / 5) * 5, perKg, onKg };
}

export function fiber(carbs: number): [number, number] {
  if (carbs < 100) return [20, 20];
  if (carbs < 200) return [20, 30];
  if (carbs < 300) return [30, 40];
  if (carbs < 400) return [40, 50];
  if (carbs < 500) return [50, 60];
  return [60, 70];
}

export interface Targets { maintenance: number; kcal: number; p: number; c: number; f: number; fiber: [number, number]; label: string; proteinNote: string }

export function targets(p: Profile): Targets {
  const m = maintenance(p);
  const ch = goalChange(p.goal, p.level === 'beginner');
  const kcal = p.goal === 'fatloss' ? m - cutDeficit(p, m) : Math.round(m * (1 + ch.pct) / 10) * 10;
  const pr = protein(p);
  const f = Math.round((kcal * 0.25) / 9);
  const c = Math.max(0, Math.round((kcal - pr.g * 4 - f * 9) / 4));
  const proteinNote = pr.onKg !== p.weightKg ? `${String(pr.perKg).replace('.', ',')} g/kg pe ${String(pr.onKg).replace('.', ',')} kg (greutatea țintă, cu grăsime corporală mare)` : `${String(pr.perKg).replace('.', ',')} g/kg`;
  return { maintenance: m, kcal, p: pr.g, c, f, fiber: fiber(c), label: ch.label, proteinNote };
}

/** Around training: carbs 0.5–1 g/kg 1–3 h before (at least 15 g), protein 0.3 g/kg before and 0.3–0.4 g/kg after. */
export function periWorkout(kg: number): { preCarbs: [number, number]; preProtein: number; postProtein: [number, number] } {
  return {
    preCarbs: [Math.max(15, Math.round(kg * 0.5)), Math.round(kg * 1)],
    preProtein: Math.round(kg * 0.3),
    postProtein: [Math.round(kg * 0.3), Math.round(kg * 0.4)],
  };
}
