/* The twenty programs of chapter 15, run as printed: sets, reps, RPE, rest and techniques come straight from the table.
   Only an exercise the answers rule out changes, first with the two substitutions printed next to it. Pure. */
import { byMuscle, EXERCISES, exerciseById, MUSCLE_NAMES, MUSCLES, type Exercise, type Technique } from '../data/exercises.ts';
import type { BookDay, BookPack, BookProgram, BookRow } from './book.ts';
import { volumeTargets, weeklyVolume, whyNot, type PlannedExercise, type Program, type SessionPlan } from './generator.ts';
import type { Profile } from './profile.ts';

/** Chapter 13: a lighter week every 4–12 weeks; the author takes his at about 8. */
export const BOOK_BLOCK = 8;

const TECH: Record<string, Technique> = { LP: 'lengthened', DS: 'drop', MR: 'myo', CR: 'cheat' };

export const isShort = (b: BookProgram) => b.goal.startsWith('Time-limited');

/** The programs that suit the answers, the best one first. */
export function recommend(p: Pick<Profile, 'days' | 'level' | 'minutes'>): number[] {
  const short = p.minutes <= 60, beginner = p.level === 'beginner', advanced = p.level === 'advanced';
  if (p.days <= 2) return beginner && !short ? [1, 2] : [2];
  if (p.days === 3) return short ? [5] : beginner ? [3] : [4];
  if (p.days === 4) return short ? [8, 11] : beginner ? [6, 9] : [7, 10];
  if (p.days === 5) return short || beginner ? (advanced ? [15, 13] : [15]) : advanced ? [14, 12] : [14];
  return short ? [20, 17] : beginner ? [18] : [19, 16];
}

/** "6-8", "~7-8", "3-4 min", "30-60 sec", "30-60s" as a pair of numbers. */
export function pair(text: string): [number, number] {
  const n = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const lo = n[0] ?? 0;
  return [lo, n[1] ?? lo];
}
const middle = (text: string) => { const [a, b] = pair(text); return (a + b) / 2; };
const restMinutes = (text: string): [number, number] => { const [a, b] = pair(text); return /sec/.test(text) ? [a / 60, b / 60] : [a, b]; };

/** En dashes and Romanian units, for the screen. */
export const show = (text: string) => text.replace(/(\d)-(\d)/g, '$1–$2').replace(/\s*sec$/, ' s').replace(/(\d)s$/, '$1 s');

/** The weekdays the table suggests: its rest days after each session, from Monday. */
export function bookWeekdays(days: BookDay[]): number[] {
  let at = 0;
  return days.map((d) => { const now = at; at += 1 + pair(d.rest)[0]; return Math.min(6, now); });
}

const FOCUS: Record<string, string> = { Strength: 'accent pe forță', Hypertrophy: 'accent pe mușchi', 'Muscle Endurance': 'accent pe rezistență musculară' };
const DAY: Record<string, string> = { 'Full Body': 'Tot corpul', Upper: 'Sus', Lower: 'Jos', Push: 'Împins', Pull: 'Tras', Legs: 'Picioare' };
const PHOTO: Record<string, string> = { Upper: 'cable', Lower: 'hero', Push: 'dumbbell', Pull: 'machine', Legs: 'hero' };

export function dayName(d: BookDay): { name: string; focus: string; kind: string } {
  const m = /^(.+?) #(\d)(?: \((.+) Focus\))?$/.exec(d.name);
  if (!m) return { name: d.name, focus: '', kind: '' };
  const kind = m[1] ?? '';
  return { name: `${DAY[kind] ?? kind} ${m[2]}`, focus: FOCUS[m[3] ?? ''] ?? '', kind };
}

export function splitName(b: BookProgram): string {
  const n = b.days.length;
  const base = b.split.startsWith('Full') ? 'Tot corpul' : b.split.startsWith('Push') ? 'Împins / tras / picioare' : /push/i.test(b.split) ? 'Sus / jos + împins / tras / picioare' : 'Sus / jos';
  return `${base}, ${n} zile`;
}

export const levelName = (b: BookProgram) => (b.level === 'Beginner' ? 'Începător' : b.level === 'Advanced' ? 'Avansat' : b.level === 'All levels' ? 'Toate nivelurile' : 'Intermediar și avansat');
export const goalName = (b: BookProgram) => (isShort(b) ? 'Mușchi și forță, în timp puțin' : 'Mușchi și forță');

interface Option { e: Exercise; en: string; from: 0 | 1 | 2 }

function options(r: BookRow): Option[] {
  const list: Option[] = [];
  const add = (id: string, en: string, from: 0 | 1 | 2) => { const e = exerciseById(id); if (e && !list.some((o) => o.e.id === id)) list.push({ e, en, from }); };
  add(r.id, r.en, 0); add(r.s1id, r.s1, 1); add(r.s2id, r.s2, 2);
  return list;
}

export interface Choice { e: Exercise; en: string; swapped: string }

/** The exercise done for each row of a day: the printed one, a printed substitution, or the nearest one in the library. */
export function choices(day: BookDay, p: Profile, picked: (row: number) => string | undefined): Choice[] {
  const taken = new Set(day.rows.filter((r, j) => { const e = exerciseById(r.id); return !picked(j) && e && !whyNot(e, p); }).map((r) => r.id));
  return day.rows.map((r, j) => {
    const opts = options(r), own = exerciseById(r.id);
    const chosen = picked(j);
    const byHand = chosen ? exerciseById(chosen) : undefined;
    if (byHand) return { e: byHand, en: opts.find((o) => o.e.id === byHand.id)?.en ?? '', swapped: byHand.id === r.id ? '' : 'ales de tine' };
    const why = own ? whyNot(own, p) : 'nu e în bibliotecă';
    if (own && !why) return { e: own, en: r.en, swapped: '' };
    const printed = opts.find((o) => o.from > 0 && !whyNot(o.e, p) && !taken.has(o.e.id));
    if (printed) { taken.add(printed.e.id); return { e: printed.e, en: printed.en, swapped: `${why}; înlocuirea ${printed.from} din carte` }; }
    const near = own ? EXERCISES.find((e) => e.pattern === own.pattern && !whyNot(e, p) && !taken.has(e.id)) : undefined;
    if (near) { taken.add(near.id); return { e: near, en: '', swapped: `${why}; nici înlocuirile din carte nu se potrivesc, așa că aplicația a ales același tipar` }; }
    const last = own ?? opts[0]?.e ?? EXERCISES[0]!;
    return { e: last, en: r.en, swapped: '' };
  });
}

function planned(r: BookRow, c: Choice, slotKey: string, first: boolean): PlannedExercise {
  const wu = pair(r.wu), timedRow = /s$/.test(r.reps);
  const reps: [number, number] = c.e.timed && !timedRow ? [15, 60] : timedRow && !c.e.timed ? [10, 15] : pair(r.reps);
  const repsText = c.e.timed && !timedRow ? '15–60 s' : timedRow && !c.e.timed ? '10–15' : show(r.reps);
  return {
    slotKey, exerciseId: c.e.id, role: c.e.tier, sets: r.ws, reps, earlyRpe: middle(r.early), lastRpe: middle(r.last), rest: restMinutes(r.rest),
    warmups: first ? wu[1] : wu[0], technique: TECH[r.tech] ?? null, superset: r.ss || null,
    subs: options(r).map((o) => o.e.id).filter((id) => id !== c.e.id).slice(0, 2),
    book: { en: c.en, warmups: show(r.wu), reps: repsText, early: show(r.early), last: show(r.last), rest: show(r.rest), time: show(r.time), swapped: c.swapped },
  };
}

function muscles(list: PlannedExercise[]): string {
  const v = byMuscle((m) => list.reduce((n, x) => n + x.sets * (exerciseById(x.exerciseId)?.targets[m] ?? 0), 0));
  return [...MUSCLES].sort((a, b) => v[b] - v[a]).slice(0, 3).map((m, i) => (i ? MUSCLE_NAMES[m].toLowerCase() : MUSCLE_NAMES[m])).join(', ');
}

export const slotOf = (n: number, day: number, row: number) => `B${n}:${day}:${row}`;

/** A book program in the shape the screens already use. */
export function fromBook(b: BookProgram, p: Profile, swaps: Record<string, string>, weekdays: number[]): Program {
  const days = weekdays.length === b.days.length ? [...weekdays].sort((x, y) => x - y) : bookWeekdays(b.days);
  const photos = ['hero', 'dumbbell', 'machine', 'cable', 'hero'];
  const sessions: SessionPlan[] = b.days.map((d, i) => {
    const picks = choices(d, p, (j) => swaps[slotOf(b.n, i, j)]);
    const exercises = d.rows.map((r, j) => planned(r, picks[j]!, slotOf(b.n, i, j), j === 0));
    const { name, focus, kind } = dayName(d);
    const top = muscles(exercises);
    return { id: `B${b.n}-${i + 1}`, name, focus: focus ? `${top}, ${focus}` : top, photo: PHOTO[kind] ?? photos[i] ?? 'hero', weekday: days[i] ?? i, exercises, minutes: Math.round(middle(d.time)), time: show(d.time) };
  });
  const vol = weeklyVolume(sessions), target = volumeTargets({ level: p.level, minutes: isShort(b) ? 45 : 90, weak: [] });
  const changed = sessions.flatMap((s) => s.exercises).filter((x) => x.book?.swapped).length;
  const notes = changed ? [`${changed} ${changed === 1 ? 'exercițiu e schimbat' : 'exerciții sunt schimbate'} față de tabel, după limitările din chestionar sau după alegerea ta. Le vezi marcate; poți reveni oricând la cele din carte.`] : [];
  return {
    split: { key: `B${b.n}`, name: splitName(b), why: `${levelName(b)} · ${goalName(b).toLowerCase()} · ${show(b.time)} de minute pe antrenament. Seriile, repetările, RPE-ul și pauzele sunt cele din tabelul din carte.`, templates: [] },
    sessions, blockWeeks: BOOK_BLOCK, volume: byMuscle((m) => ({ sets: vol[m], target: target[m] })), notes, book: { n: b.n, days: b.days.length },
  };
}

export const programByNumber = (pack: BookPack, n: number) => pack.programs.find((b) => b.n === n) ?? null;
