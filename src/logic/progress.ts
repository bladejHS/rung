/* Progression from the log (rungs 4 and 7): double progression, RPE corrections of 5–10% from one session to the next
   and from one set to the next, the dumbbell ceiling, the estimated 1RM and its two tests, the plateau check (rung 5:
   +20% volume) and how long an exercise has been in the program. Pure. */
import { barOf, exerciseById, type Exercise } from '../data/exercises.ts';
import { addDays, daysBetween } from './dates.ts';
import type { PlannedExercise, Prescription, SessionPlan } from './generator.ts';
import type { Level, Profile } from './profile.ts';
import type { SessionLog } from './store.ts';
import { many } from './words.ts';

export interface SetLog { kg: number; reps: number; rpe: number | null }

/** What moved the weight, or kept it: every set at the top of the range, an effort off its target, reps out of the range. */
export type Why = 'first' | 'top' | 'easy' | 'over' | 'hard' | 'under' | 'same' | 'eased';
export interface Suggestion { kg: number | null; reps: string; note: string; why: Why }

/** Two decimals: the small plates give weights such as 11,25. */
const ro = (v: number) => v.toLocaleString('ro-RO', { maximumFractionDigits: 2 });
const roundTo = (v: number, step: number) => (step > 0 ? Math.round(v / step) * step : Math.round(v * 2) / 2);

/** What a set really lifts, kg: pull-ups and dips carry the body plus any plates, the assisted machine takes its own off. */
export const loadOf = (e: Exercise, kg: number, bodyKg: number) => (e.assisted ? Math.max(0, bodyKg - kg) : bodyKg * (e.body ?? 0) + kg);

/** One session of an exercise. */
export interface Done { date: string; sets: SetLog[] }

/** An exercise's sessions after a date, oldest first, with what each set really lifted. Those of a deload stay out: they
 *  are light on purpose. */
export function historyOf(e: Exercise, logs: SessionLog[], bodyKg: number, after = ''): Done[] {
  return logs.filter((l) => !l.light && l.date > after)
    .map((l) => ({ date: l.date, sets: (l.entries.find((x) => x.exerciseId === e.id)?.sets ?? []).filter((s) => s.reps > 0).map((s) => ({ ...s, kg: loadOf(e, s.kg, bodyKg) })) }))
    .filter((h) => h.sets.length).sort((a, b) => a.date.localeCompare(b.date));
}

/** An exercise's last working sets before a day, without those of a deload. When the program asks for it on two days with
 *  different reps, the day with the same reps counts: 50 kg × 4 says little about a set of 8. */
export function lastDone(x: Pick<PlannedExercise, 'exerciseId' | 'reps'>, logs: SessionLog[], sessions: SessionPlan[], before: string): Done | undefined {
  const asked = (id: string) => sessions.find((s) => s.id === id)?.exercises.find((y) => y.exerciseId === x.exerciseId)?.reps;
  const done = logs.filter((l) => !l.light && l.date < before).sort((a, b) => b.date.localeCompare(a.date)).flatMap((l) => {
    const sets = l.entries.find((y) => y.exerciseId === x.exerciseId)?.sets.filter((s) => s.reps > 0) ?? [];
    return sets.length ? [{ date: l.date, sets, reps: asked(l.sessionId) }] : [];
  });
  const latest = done[0], same = done.find((d) => d.reps?.[0] === x.reps[0] && d.reps[1] === x.reps[1]);
  return latest && same && daysBetween(same.date, latest.date) <= 21 ? same : latest;
}

/** The weight for these reps when last time's were far from them (another program, or a weight that was off), from the
 *  estimated 1RM. Null when they are close enough to go on from the same weight. */
function converted(e: Exercise, rx: Prescription, sets: SetLog[], dbMax: number): number | null {
  const [lo, hi] = rx.reps, kg = sets[0]?.kg ?? 0;
  if (e.body || e.assisted || e.timed || e.step <= 0 || kg <= 0) return null;
  if (!sets.every((s) => s.reps < lo - 1) && !sets.every((s) => s.reps > hi + 2)) return null;
  const goal = bestE1rm(sets) / (1 + (Math.min(lo + 1, hi) + 10 - rx.lastRpe) / 30);
  return Math.min(Math.max(e.step, Math.min(kg, barOf(e)), roundTo(goal, e.step)), e.equipment.includes('db') ? dbMax : Infinity);
}

/** The least a weight can go down to: one step, or the empty bar once it was reached. */
const least = (e: Exercise, kg: number) => Math.max(e.step, kg >= barOf(e) ? barOf(e) : 0);

/** A share off a working weight, in steps the exercise has; the weight itself when one step would take off far more. */
function down(e: Exercise, kg: number, share: number): number {
  if (e.step <= 0 || kg <= 0) return kg;
  const near = roundTo(kg * (1 - share), e.step), next = near < kg ? near : e.step / kg <= 0.15 ? kg - e.step : kg;
  return next < least(e, kg) ? Math.min(kg, least(e, kg)) : next;
}

/** A tenth off what was lifted. */
const lighter = (e: Exercise, kg: number, bodyKg: number): number =>
  (e.assisted ? Math.ceil((bodyKg - loadOf(e, kg, bodyKg) * 0.9) / e.step) * e.step : down(e, kg, 0.1));

/** The deload's weight and the one after weeks away: 10% off what was lifted last time. `usual` is what an ordinary week
 *  asks for; the deload's own lower RPE would take its share twice. */
export function easeOff(e: Exercise, usual: Prescription, last: SetLog[], p: Pick<Profile, 'weightKg' | 'dbMax'>, why: string): Suggestion {
  const before = last[0]?.kg ?? 0, kg = converted(e, usual, last, p.dbMax) ?? before, next = lighter(e, kg, p.weightKg), reps = `${usual.reps[0]}–${usual.reps[1]}`;
  const estimate = `${ro(kg)} kg, cât iese din maximul tău estimat pentru ${reps}`;
  if (next === kg) return { kg: kg > 0 ? kg : null, reps, why: 'eased', note: `${why}: ${kg !== before ? estimate : kg > 0 ? 'aceeași greutate' : 'cu greutatea corpului'}, cu ${e.timed ? 'câteva secunde' : 'una-două repetări'} mai puțin decât data trecută.` };
  return { kg: next, reps, why: 'eased', note: `${why}: ${ro(next)} kg${e.assisted ? ' ajutor' : ''}, ${kg !== before ? `cu 10% sub cele ${estimate}` : 'adică un efort cu 10% mai mic decât data trecută'}.` };
}

/** What to aim for next time, from the last session's working sets. */
export function suggestNext(e: Exercise, rx: Prescription, last: SetLog[] | undefined, dbMax: number): Suggestion {
  const [lo, hi] = rx.reps;
  const range = `${lo}–${hi}`;
  const sets = (last ?? []).filter((x) => x.reps > 0);
  if (!sets.length) {
    if (e.timed) return { kg: null, reps: range, why: 'first', note: 'Prima dată: ține poziția cât o poți ține corect și oprește-te când nu mai e curată.' };
    if (e.body || e.step === 0) return { kg: null, reps: range, why: 'first', note: `Prima dată: doar cu greutatea corpului. Dacă nu ies ${many(lo, 'repetare', 'repetări')} curate, ${e.pattern === 'vPull' ? 'ajută-te cu o bandă elastică trecută peste bară' : 'ia o variantă mai ușoară'}.` };
    return { kg: null, reps: range, why: 'first', note: e.assisted
      ? 'Prima dată: alege un ajutor cu care ești sigur că faci repetările curat. Kilogramele aparatului te ajută, deci progresul înseamnă mai puține.'
      : 'Prima dată: alege o greutate cu care ești sigur că faci repetările curat. Dacă la ultima serie îți mai rămân 2–3 repetări, urci data viitoare.' };
  }
  const fit = converted(e, rx, sets, dbMax);
  if (fit != null) {
    const done = sets.map((x) => x.reps), few = Math.min(...done), most = Math.max(...done), was = sets[0]?.kg ?? 0;
    return { kg: fit, reps: range, why: fit < was ? 'under' : fit > was ? 'over' : 'same', note: `Data trecută ai făcut ${few === most ? '' : `${few}–`}${many(most, 'repetare', 'repetări')}. ${fit === was ? `După maximul tău estimat, aceeași greutate merge și pentru ${range}.` : `Pentru ${range}, din maximul tău estimat ies ${ro(fit)} kg.`}` };
  }
  const kg = sets[0]!.kg;
  const lastSet = sets[sets.length - 1]!;
  const step = e.step;
  const atCeiling = e.equipment.includes('db') && kg + step > dbMax;
  // overshoot: an RPE more than 1 above the target means 5–10% less (rung 7)
  if (lastSet.rpe != null && lastSet.rpe > rx.lastRpe + 1) {
    const over = `Ultima serie a ieșit la RPE ${ro(lastSet.rpe)}, peste ținta de ${ro(rx.lastRpe)}`;
    if (e.assisted) return { kg: kg + step, reps: range, why: 'hard', note: `${over}: cu ${ro(step)} kg mai mult ajutor.` };
    if (kg <= 0) return { kg, reps: range, why: 'hard', note: `${over}: oprește-te cu ${e.timed ? 'câteva secunde' : 'o repetare'} mai devreme sau ia o variantă mai ușoară.` };
    // the body is most of the load there, so the plates move by a whole step
    const next = e.body ? Math.max(0, kg - step) : down(e, kg, 0.07);
    return { kg: next, reps: range, why: 'hard', note: next === kg ? `${over}: rămâi la ${ro(kg)} kg și oprește-te cu o repetare mai devreme.` : `${over}: ${next > 0 ? `cobori la ${ro(next)} kg` : 'renunți la greutatea în plus'} și rămâi în interval.` };
  }
  const allTop = sets.every((x) => x.reps >= hi);
  const easy = lastSet.rpe != null && lastSet.rpe < rx.lastRpe - 1 && lastSet.reps >= lo;
  const why = allTop ? 'top' : 'easy';
  if ((allTop || easy) && step > 0) {
    if (e.assisted) {
      if (kg <= step) return { kg: 0, reps: range, why, note: 'Aproape fără ajutor: încearcă Pull-Up liber.' };
      return { kg: kg - step, reps: range, why, note: `${allTop ? `Toate seriile au atins ${many(hi, 'repetare', 'repetări')}` : `RPE ${ro(lastSet.rpe ?? 0)}, sub țintă`}: cu ${ro(step)} kg mai puțin ajutor.` };
    }
    if (atCeiling) {
      return { kg, reps: `${hi}+`, why, note: `Ai ajuns la ganterele de ${dbMax} kg. Progresezi altfel: repetări peste interval, coborâre de 3 secunde și o pauză de o secundă în întindere.` };
    }
    // a weight typed between two steps goes to the next one there is
    const next = roundTo(kg + step, step), more = ro(next - kg);
    return { kg: next, reps: range, why, note: easy && !allTop ? `RPE ${ro(lastSet.rpe ?? 0)}, sub țintă: urci greutatea cu ${more} kg.` : `Toate seriile au atins ${many(hi, 'repetare', 'repetări')}: +${more} kg și revii la ${lo}.` };
  }
  const kept = e.assisted ? 'Același ajutor' : kg > 0 ? 'Aceeași greutate' : e.timed ? 'Aceeași poziție' : 'Tot cu greutatea corpului';
  if (allTop && step === 0) {
    const own = kg > 0 ? kg : null;
    return e.timed ? { kg: own, reps: range, why, note: `Toate seriile au ajuns la ${many(hi, 'secundă', 'secunde')}: de aici ajută o variantă mai grea, nu mai mult timp.` }
      : { kg: own, reps: `${hi + 2}`, why, note: `${kept}: adaugi repetări, o coborâre mai lentă sau o variantă mai grea.` };
  }
  const weakest = sets.reduce((a, b) => (b.reps < a.reps ? b : a));
  if (e.timed) return { kg, reps: `${Math.min(hi, weakest.reps + 5)}+`, why: 'same', note: `${kept}. Încearcă cel puțin câteva secunde în plus pe seria de ${many(weakest.reps, 'secundă', 'secunde')}.` };
  return { kg, reps: `${Math.min(hi, weakest.reps + 1)}+`, why: 'same', note: `${kept}. Încearcă cel puțin o repetare în plus pe seria cu ${weakest.reps}.` };
}

/** Rung 7 inside the session: a set more than one RPE point off its target moves the next set's weight by 5–10%. */
export function correctSet(e: Exercise, kg: number, rpe: number | null, target: number, dbMax: number): { kg: number; note: string } | null {
  if (rpe == null || (kg <= 0 && !e.body) || e.step <= 0) return null;
  const off = rpe - target;
  if (Math.abs(off) <= 1) return null;
  const share = Math.abs(off) >= 2 ? 0.1 : 0.05;
  const goal = ro(target);
  // here the body is most of the load, so a percentage of the plates means nothing: they move by whole steps
  if (e.assisted || e.body) {
    const next = Math.max(0, kg + e.step * (share > 0.05 ? 2 : 1) * (off > 0 === !!e.assisted ? 1 : -1));
    return next === kg ? null : { kg: next, note: `Mai ${off > 0 ? 'greu' : 'ușor'} decât ținta (RPE ${goal}): seria următoare cu ${ro(next)} kg ${e.assisted ? 'ajutor' : 'în plus'}.` };
  }
  if (off > 0) {
    const next = Math.max(least(e, kg), Math.min(kg - e.step, roundTo(kg * (1 - share), e.step)));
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

/** Weeks an exercise keeps its place before it may be rotated (rung 4): beginners 3–6 months, others 2–6. */
export const ROTATE_AFTER: Record<Level, number> = { beginner: 13, intermediate: 9, advanced: 9 };
/** The six months after which it is rotated even while it still gains. */
export const ROTATE_ANYWAY = 26;

/** Whole weeks since an exercise was first logged; 0 when it was dropped for over a month or never logged. */
export function weeksInUse(dates: string[], today: string): number {
  const sorted = [...dates].filter((d) => d <= today).sort();
  let first = '';
  for (const [i, d] of sorted.entries()) {
    const before = sorted[i - 1];
    if (!before || daysBetween(before, d) > 31) first = d;
  }
  const last = sorted.at(-1);
  return first && last && daysBetween(last, today) <= 31 ? Math.floor(daysBetween(first, today) / 7) : 0;
}

export function bestE1rm(sets: SetLog[]): number {
  return sets.reduce((m, x) => Math.max(m, e1rm(x.kg, x.reps, x.rpe)), 0);
}

/** The exercises whose estimated maximum went up in this session, against everything logged before it. */
export function recordsIn(log: SessionLog, logs: SessionLog[], bodyKg: number): { e: Exercise; max: number }[] {
  return log.entries.flatMap((x) => {
    const e = exerciseById(x.exerciseId);
    if (!e || e.timed) return [];
    const all = historyOf(e, logs, bodyKg), before = all.filter((d) => d.date < log.date), now = all.find((d) => d.date === log.date);
    const max = now ? bestE1rm(now.sets) : 0;
    return before.length && max > Math.max(...before.map((d) => bestE1rm(d.sets))) ? [{ e, max }] : [];
  });
}

/** Weeks without progress that make a plateau. Chapter 1 tells the levels apart by how often progress comes: from one
 *  session to the next, by the week or the month, over months. Chapter 8 acts only on "weeks or months" standing still. */
export const STALL_WEEKS: Record<Level, number> = { beginner: 4, intermediate: 8, advanced: 12 };

/** The average of the two best sessions: one exceptional day is not the new normal (chapter 7). */
function usualBest(h: Done[]): number {
  const best = h.map((d) => bestE1rm(d.sets)).sort((a, b) => b - a).slice(0, 2);
  return best.reduce((a, b) => a + b, 0) / Math.max(1, best.length);
}

/** A plateau: the last `weeks` weeks brought nothing over the same stretch before them. */
export function plateau(history: Done[], today: string, weeks: number): boolean {
  const from = addDays(today, -7 * weeks), before = addDays(from, -7 * weeks);
  const now = history.filter((h) => h.date > from), then = history.filter((h) => h.date > before && h.date <= from);
  return now.length >= 3 && then.length >= 2 && usualBest(now) <= usualBest(then);
}

/** What the log knows about a lift that stands still: sessions done and planned lately, sleep, the deload signs ticked,
 *  and the effort of its last sets against the target. */
export interface StallFacts { done: number; planned: number; sleep: number | null; signs: number; rpe: number | null; target: number }
export type StallCause = 'consistency' | 'recovery' | 'effort' | 'volume';

/** The stall chart of rung 5, in its order: the first question the log answers with no is what gets fixed first. Only
 *  after consistency, recovery and effort does volume go up. Technique is not in the log: the user judges it. */
export function stallCause(f: StallFacts): StallCause {
  if (f.planned > 0 && f.done / f.planned < 0.75) return 'consistency';
  if ((f.sleep != null && f.sleep < 7) || f.signs >= 2) return 'recovery';
  if (f.rpe != null && f.rpe < f.target - 1) return 'effort';
  return 'volume';
}

/** Where strength is going, for NUTRIX: each lift's last four weeks against the four before, %, and of all these the one in
 *  the middle, so a weight typed wrong moves nothing. Null until two lifts were trained in both stretches. */
export function strengthChange(lifts: Done[][], today: string): number | null {
  const from = addDays(today, -28), before = addDays(from, -28);
  const moved = lifts.flatMap((h) => {
    const now = h.filter((d) => d.date > from && d.date <= today), then = h.filter((d) => d.date > before && d.date <= from);
    const base = usualBest(then);
    return now.length >= 2 && then.length >= 2 && base > 0 ? [(usualBest(now) / base - 1) * 100] : [];
  }).sort((a, b) => a - b);
  const low = moved[Math.floor((moved.length - 1) / 2)], high = moved[Math.floor(moved.length / 2)];
  return moved.length >= 2 && low != null && high != null ? Math.round((low + high) * 5) / 10 : null;
}

/** Strength change, %, between the first and the last two sessions of a list. */
export function strengthTrend(history: Done[]): number | null {
  if (history.length < 3) return null;
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const first = bestE1rm(sorted[0]!.sets);
  const last = Math.max(...sorted.slice(-2).map((h) => bestE1rm(h.sets)));
  return first > 0 ? Math.round(((last - first) / first) * 1000) / 10 : null;
}
