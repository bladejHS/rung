/* The twenty programs of chapter 15, run as printed: sets, reps, RPE, rest and techniques come straight from the table.
   Only an exercise the answers rule out changes, first with the two substitutions printed next to it. Pure. */
import { byHandOnly, byMuscle, EXERCISES, exerciseById, MUSCLE_NAMES, MUSCLES, type Exercise, type Technique } from '../data/exercises.ts';
import type { BookDay, BookPack, BookProgram, BookRow } from './book.ts';
import { mainMuscle, tooHeavy, volumeTargets, weeklyVolume, whyNot, type PlannedExercise, type Program, type SessionPlan } from './generator.ts';
import type { Profile } from './profile.ts';
import { ownTechnique } from './techniques.ts';
import { many } from './words.ts';

/** Chapter 13: a lighter week every 4–12 weeks; the author takes his at about 8. */
export const BOOK_BLOCK = 8;

/** The codes of the "Last Set Intensity Technique" column. */
export const TECH: Record<string, Technique> = { LP: 'lengthened', DS: 'drop', MR: 'myo', CR: 'cheat' };

/** The printed technique; an exercise that took the printed one's place keeps it only if it suits it, else gets its own. */
function technique(r: BookRow, e: Exercise, p: Profile): Technique | null {
  const printed = TECH[r.tech];
  if (!printed) return null;
  return e.id === r.id || e.techniques.includes(printed) ? printed : ownTechnique(e, p.level);
}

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
/** The photos of each kind of day: the first for its first day in the week, the next for its second. */
const PHOTOS: Record<string, string[]> = { Upper: ['barbell', 'handstand', 'gloves'], Lower: ['road', 'turf'], Push: ['handstand', 'gloves'], Pull: ['plate', 'barbell'], Legs: ['road', 'turf'] };
const FULL = ['boxer', 'road', 'handstand', 'barbell', 'turf', 'gloves'];

export function dayName(d: BookDay): { name: string; focus: string; kind: string } {
  const m = /^(.+?) #(\d)(?: \((.+) Focus\))?$/.exec(d.name);
  if (!m) return { name: d.name, focus: '', kind: '' };
  const kind = m[1] ?? '';
  return { name: `${kind} ${m[2]}`, focus: FOCUS[m[3] ?? ''] ?? '', kind };
}

export function splitName(b: BookProgram): string {
  const n = b.days.length;
  const base = b.split.startsWith('Full') ? 'Full Body' : b.split.startsWith('Push') ? 'Push/Pull/Legs' : /push/i.test(b.split) ? 'Upper/Lower + Push/Pull/Legs' : 'Upper/Lower';
  return `${base}, ${n} zile`;
}

export const levelName = (b: BookProgram) => (b.level === 'Beginner' ? 'Începător' : b.level === 'Advanced' ? 'Avansat' : b.level === 'All levels' ? 'Toate nivelurile' : 'Intermediar și avansat');
export const goalName = (b: BookProgram) => (isShort(b) ? 'Mușchi și forță, în timp puțin' : 'Mușchi și forță');

interface Option { e: Exercise; from: 0 | 1 | 2 }

/** The printed exercise and its substitutions. The table leaves the help on pull-ups to the lifter ("optional assistance"):
 *  whoever is too heavy for free ones gets the machine. */
function options(r: BookRow, p: Profile): Option[] {
  const list: Option[] = [], help = exerciseById('assisted_pull');
  const add = (id: string, from: 0 | 1 | 2) => {
    const own = exerciseById(id), e = own && help && id === 'pull_up' && tooHeavy(own, p) && !whyNot(help, p) ? help : own;
    if (e && !list.some((o) => o.e.id === e.id)) list.push({ e, from });
  };
  add(r.id, 0); add(r.s1id, 1); add(r.s2id, 2);
  return list;
}

/** `skip`: nothing in the library suits the answers, so the row is left out. */
export interface Choice { e: Exercise; swapped: string; skip?: boolean }

/** The exercise done for each row of a day: the printed one, a printed substitution, or the nearest one in the library. */
export function choices(day: BookDay, p: Profile, picked: (row: number) => string | undefined): Choice[] {
  const lists = day.rows.map((r) => options(r, p));
  // the log keeps one line per exercise and day: the user's picks stand, each of them once, and the other rows go around them
  const hands = new Set<string>();
  const byHand = day.rows.map((_, j) => {
    const e = exerciseById(picked(j) ?? '');
    if (!e || hands.has(e.id)) return undefined;
    hands.add(e.id);
    return e;
  });
  const taken = new Set([...hands, ...lists.flatMap((opts, j) => opts.filter((o) => o.from === 0 && !byHand[j] && !whyNot(o.e, p)).map((o) => o.e.id))]);
  return day.rows.map((r, j) => {
    const opts = lists[j] ?? [], own = opts.find((o) => o.from === 0)?.e;
    const hand = byHand[j];
    if (hand) return { e: hand, swapped: hand.id === r.id || hand.id === own?.id ? '' : 'în locul celui din tabel' };
    const why = own ? whyNot(own, p) || (hands.has(own.id) ? 'îl ai deja în antrenament, ales de tine' : '') : 'nu e în bibliotecă';
    if (own && !why) return { e: own, swapped: '' };
    const printed = opts.find((o) => o.from > 0 && !whyNot(o.e, p) && !taken.has(o.e.id));
    if (printed) { taken.add(printed.e.id); return { e: printed.e, swapped: `${why}; înlocuirea ${printed.from} din carte` }; }
    const near = own ? EXERCISES.find((e) => e.pattern === own.pattern && !byHandOnly(e) && !whyNot(e, p) && !taken.has(e.id)) : undefined;
    if (near) { taken.add(near.id); return { e: near, swapped: `${why}; nici înlocuirile din carte nu se potrivesc, așa că aplicația a ales același tipar` }; }
    const last = own ?? opts[0]?.e ?? EXERCISES[0]!;
    return { e: last, swapped: `scos: ${why}, iar biblioteca nu are o variantă potrivită`, skip: true };
  });
}

function planned(r: BookRow, c: Choice, slotKey: string, first: boolean, p: Profile): PlannedExercise {
  const wu = pair(r.wu), timedRow = /s$/.test(r.reps);
  const reps: [number, number] = c.e.reps ?? (c.e.timed && !timedRow ? [15, 60] : timedRow && !c.e.timed ? [10, 15] : pair(r.reps));
  const repsText = c.e.reps ? c.e.reps.join('–') : c.e.timed && !timedRow ? '15–60 s' : timedRow && !c.e.timed ? '10–15' : show(r.reps);
  return {
    slotKey, exerciseId: c.e.id, role: c.e.tier, sets: r.ws, reps, earlyRpe: middle(r.early), lastRpe: middle(r.last), rest: restMinutes(r.rest),
    warmups: first ? wu[1] : wu[0], technique: technique(r, c.e, p), superset: r.ss || null,
    subs: options(r, p).map((o) => o.e.id).filter((id) => id !== c.e.id).slice(0, 2),
    book: { warmups: show(r.wu), reps: repsText, early: show(r.early), last: show(r.last), rest: show(r.rest), time: show(r.time), swapped: c.swapped },
  };
}

function muscles(list: PlannedExercise[]): string {
  const v = byMuscle((m) => list.reduce((n, x) => n + x.sets * (exerciseById(x.exerciseId)?.targets[m] ?? 0), 0));
  return [...MUSCLES].sort((a, b) => v[b] - v[a]).slice(0, 3).map((m, i) => (i ? MUSCLE_NAMES[m].toLowerCase() : MUSCLE_NAMES[m])).join(', ');
}

export const slotOf = (n: number, day: number, row: number) => `B${n}:${day}:${row}`;

/** Weak points from the intermediate level up: about 20% more sets for the group, one more on each of its isolation
 *  exercises until that is reached (chapter 8, specialization). */
function strengthenWeak(sessions: SessionPlan[], p: Profile): number {
  if (p.level === 'beginner') return 0;
  let added = 0;
  for (const m of p.weak) {
    let room = Math.ceil(weeklyVolume(sessions)[m] * 0.2);
    for (const x of sessions.flatMap((s) => s.exercises).filter((y) => y.role === 'isolation' && y.sets < 4 && !y.shift && mainMuscle(y) === m)) {
      if (room <= 0) break;
      x.sets++; x.shift = 1; room--; added++;
    }
  }
  return added;
}

/** A book program in the shape the screens already use. */
export function fromBook(b: BookProgram, p: Profile, swaps: Record<string, string>, weekdays: number[]): Program {
  const days = weekdays.length === b.days.length ? [...weekdays].sort((x, y) => x - y) : bookWeekdays(b.days);
  const sessions: SessionPlan[] = b.days.map((d, i) => {
    const picks = choices(d, p, (j) => swaps[slotOf(b.n, i, j)]);
    const exercises = d.rows.flatMap((r, j) => { const c = picks[j]; return c && !c.skip ? [planned(r, c, slotOf(b.n, i, j), j === 0, p)] : []; });
    // a partner left out: the other half is done on its own
    for (const x of exercises) if (d.rows.filter((r) => r.ss && r.ss === x.superset).length > 1 && !exercises.some((y) => y !== x && y.superset === x.superset)) x.superset = null;
    const { name, focus, kind } = dayName(d);
    const top = muscles(exercises), photos = PHOTOS[kind] ?? FULL;
    const before = PHOTOS[kind] ? b.days.slice(0, i).filter((x) => dayName(x).kind === kind).length : i;
    return { id: `B${b.n}-${i + 1}`, name, focus: focus ? `${top}, ${focus}` : top, photo: photos[before % photos.length] ?? 'boxer', weekday: days[i] ?? i, exercises, minutes: Math.round(middle(d.time)), time: show(d.time) };
  }).filter((s) => s.exercises.length > 0);
  const extra = strengthenWeak(sessions, p);
  const vol = weeklyVolume(sessions), target = volumeTargets({ level: p.level, minutes: isShort(b) ? 45 : 90, weak: [] });
  const changed = sessions.flatMap((s) => s.exercises).filter((x) => x.book?.swapped).length;
  const out = b.days.reduce((n, d) => n + d.rows.length, 0) - sessions.reduce((n, s) => n + s.exercises.length, 0);
  const notes = [
    ...(changed ? [`${many(changed, 'exercițiu e schimbat', 'exerciții sunt schimbate')} față de tabel, după limitările din chestionar, la rotire sau după alegerea ta. Le vezi marcate; poți reveni oricând la cele din carte.`] : []),
    ...(out ? [`${many(out, 'exercițiu e scos', 'exerciții sunt scoase')}: nici tabelul, nici biblioteca nu au o variantă care să se potrivească limitărilor tale.`] : []),
    ...(extra ? [`Punctele slabe (${p.weak.map((m) => MUSCLE_NAMES[m].toLowerCase()).join(', ')}) primesc câte o serie în plus la ${extra === 1 ? 'un exercițiu de izolare' : many(extra, '', 'exerciții de izolare')}. Restul e ca în tabel.`] : []),
  ];
  return {
    split: { key: `B${b.n}`, name: splitName(b), why: `${levelName(b)}, ${goalName(b).toLowerCase()}, ${show(b.time)} de minute pe antrenament. Seriile, repetările, RPE-ul și pauzele sunt cele din tabelul din carte.`, templates: [] },
    sessions, blockWeeks: BOOK_BLOCK, volume: byMuscle((m) => ({ sets: vol[m], target: target[m] })), notes, book: { n: b.n, days: b.days.length },
  };
}

export const programByNumber = (pack: BookPack, n: number) => pack.programs.find((b) => b.n === n) ?? null;
