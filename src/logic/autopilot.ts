/* The autopilot: what the book asks the lifter to do by hand, done by the app from the log. It picks the book program that
   suits the answers, answers the stall chart of chapter 8 for each big lift, starts a deload when two signs show at once
   (chapter 13), swaps the accessories that stopped gaining when a block starts (chapter 7), puts pull-ups on the machine or
   takes them off it (chapter 4), starts the block over after a long break, moves a beginner who stopped gaining from one
   session to the next up a level (chapter 1), takes a day off a program nobody keeps, and lets the goal follow the food in
   NUTRIX. Every change says why and can be undone. Pure: it only reads and writes the state. */
import { byMuscle, exerciseById, type Exercise } from '../data/exercises.ts';
import type { BookPack } from './book.ts';
import { bookWeekdays, programByNumber, recommend, show, splitName } from './bookprogram.ts';
import { cardioCount } from './cardio.ts';
import { addDays, dateRo, daysBetween, mondayOf, weekdayOf } from './dates.ts';
import { mainMuscle, ruledOut, weeklyVolume, whyNot, type PlannedExercise, type Program, type WeekPlan } from './generator.ts';
import { defaultWeekdays, GOAL_NAMES, LEVEL_NAMES, type Goal, type Level, type Profile } from './profile.ts';
import { bestE1rm, historyOf, plateau, ROTATE_AFTER, ROTATE_ANYWAY, STALL_WEEKS, stallCause, weeksInUse, type Done, type StallCause, type StallFacts } from './progress.ts';
import { DELOAD_SIGNS, earlyDeload, falling, measuredSigns, nightsNow } from './recovery.ts';
import type { SessionLog, State } from './store.ts';
import { many } from './words.ts';

export { many };

export const CHANGE_KINDS = ['program', 'sets', 'swap', 'deload', 'level', 'days', 'restart', 'goal'] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

/** One thing the app changed by itself: what, why, what was there before, to be able to go back, and what it put there. */
export interface Change { id: string; date: string; kind: ChangeKind; slot: string; text: string; why: string; before: string; after: string; undone: boolean }

/** Sets added to an exercise or taken from it; `until` is empty for a change that stays. */
export interface SetShift { by: number; until: string }

/** What the food is for, as NUTRIX has it: a deficit, or holding the weight and gaining. */
export type Food = 'cut' | 'hold';

/** How many sessions a week the plan has, from the day it has that many. */
export interface Ask { from: string; n: number }

export interface Auto {
  /** The app picks the program; false once the user picked one. */
  program: boolean;
  /** The food when NUTRIX was last read; empty without the link. */
  food: Food | '';
  /** By slot. */
  sets: Record<string, SetShift>;
  /** The first day of the last block looked over. */
  block: string;
  /** The day the program being followed started, or started over: the weeks before it say nothing about its volume. */
  since: string;
  /** Oldest first: a week behind is judged by the plan it had, not by the one of today. */
  asks: Ask[];
  changes: Change[];
}

export const freshAuto = (): Auto => ({ program: true, food: '', sets: {}, block: '', since: '', asks: [], changes: [] });

/** Everything a decision is made from. `program` already carries the set changes made before. */
export interface Situation {
  today: string;
  profile: Profile;
  program: Program;
  week: WeekPlan;
  /** The first day of today's block. */
  block: string;
  start: string;
  logs: SessionLog[];
  sleep: Record<string, number>;
  /** Deload signs ticked this week. */
  ticked: number[];
  auto: Auto;
}

interface Said { text: string; why: string }
export type Move =
  | { kind: 'block' }
  | ({ kind: 'program'; n: number; weekdays: number[] } & Said)
  | ({ kind: 'restart'; start: string } & Said)
  | ({ kind: 'deload' } & Said)
  | ({ kind: 'level'; level: Level } & Said)
  | ({ kind: 'days'; days: number; weekdays: number[] } & Said)
  | ({ kind: 'goal'; goal: Goal } & Said)
  | ({ kind: 'sets'; slot: string; by: number; until: string } & Said)
  | ({ kind: 'swap'; slot: string; to: string } & Said);

/** Days without a session after which the block starts over: up to 2–3 weeks off cost little (chapter 13). */
const BREAK_DAYS = 14;
/** Days in which a lift that already got a lighter fortnight does not get another one. */
const EASED_DAYS = 56;
/** Weeks in which a change the user undid is not made again. */
const REFUSED = { sets: 4, swap: 9, deload: 1, level: 12, days: 12 };

const ro = (v: number) => v.toLocaleString('ro-RO', { maximumFractionDigits: 1 });
const nameOf = (x: PlannedExercise) => exerciseById(x.exerciseId)?.name ?? x.exerciseId;

const refused = (s: Situation, kind: keyof typeof REFUSED, slot = '') =>
  s.auto.changes.some((c) => c.undone && c.kind === kind && c.slot === slot && daysBetween(c.date, s.today) < REFUSED[kind] * 7);
const madeToday = (s: Situation, kind: ChangeKind) => s.auto.changes.filter((c) => c.kind === kind && c.date === s.today).length;

export const shiftOf = (sets: Auto['sets'], slot: string, today: string): number => {
  const v = sets[slot];
  return v && (!v.until || today <= v.until) ? v.by : 0;
};

/** The program with the sets the autopilot added or took. */
export function withShifts(prog: Program, sets: Auto['sets'], today: string): Program {
  if (!prog.sessions.some((ss) => ss.exercises.some((x) => shiftOf(sets, x.slotKey, today)))) return prog;
  const sessions = prog.sessions.map((ss) => ({ ...ss, exercises: ss.exercises.map((x) => {
    const by = shiftOf(sets, x.slotKey, today);
    return by ? { ...x, sets: Math.max(1, x.sets + by), shift: (x.shift ?? 0) + by } : x;
  }) }));
  const vol = weeklyVolume(sessions);
  return { ...prog, sessions, volume: byMuscle((m) => ({ sets: vol[m], target: prog.volume[m].target })) };
}

/* ── what the log says ── */

const doneDates = (logs: SessionLog[]) => logs.filter((l) => l.done).map((l) => l.date).sort();

/** Writes down how many sessions a week the plan has, when that number changes. */
export function noteAsk(auto: Auto, n: number, today: string): void {
  if (auto.asks.at(-1)?.n !== n) auto.asks = [...auto.asks.filter((a) => a.from < today), { from: today, n }].slice(-60);
}

/** Sessions asked in the seven days from `from`. In a week when the plan changed, the smaller number: neither had it whole. */
export function askedIn(auto: Auto, from: string, now: number): number {
  const to = addDays(from, 6), before = auto.asks.filter((a) => a.from <= from).at(-1) ?? auto.asks[0];
  return Math.min(before?.n ?? now, ...auto.asks.filter((a) => a.from > from && a.from <= to).map((a) => a.n));
}

/** Sessions done against planned over the last weeks, or since the first one. */
export function kept(logs: SessionLog[], auto: Auto, perWeek: number, today: string, most = 4): { done: number; planned: number; weeks: number } {
  const dates = doneDates(logs), first = dates[0];
  const weeks = Math.max(1, Math.min(most, first ? Math.floor(daysBetween(first, today) / 7) : 1));
  return { done: dates.filter((d) => d > addDays(today, -7 * weeks) && d <= today).length, planned: Array.from({ length: weeks }, (_, i) => askedIn(auto, addDays(today, -7 * i - 6), perWeek)).reduce((a, b) => a + b, 0), weeks };
}

/** The compound lifts of the program, each once. */
export function bigLifts(prog: Program): { x: PlannedExercise; e: Exercise }[] {
  const seen = new Set<string>();
  return prog.sessions.flatMap((ss) => ss.exercises).flatMap((x) => {
    const e = exerciseById(x.exerciseId);
    if (!e || x.role === 'isolation' || seen.has(e.id)) return [];
    seen.add(e.id);
    return [{ x, e }];
  });
}

/** The deload signs of this week: the ticked ones and the two the log shows by itself. Strength is read inside the block:
 *  after a deload the poor sessions before it no longer count. */
export function signsNow(s: Situation): number[] {
  const lifts = bigLifts(s.program).map(({ e }) => historyOf(e, s.logs, s.profile.weightKg, addDays(s.block || s.today, -1)));
  return [...new Set([...s.ticked, ...measuredSigns(lifts, s.sleep, s.today)])].sort((a, b) => a - b);
}

export interface Stall { x: PlannedExercise; cause: StallCause; facts: StallFacts; weeks: number; falling: boolean }

/** The day of a slot's last change, or the one before the program started: what was lifted until then answers for something else. */
const changedOn = (s: Situation, slot: string): string =>
  [s.auto.since && addDays(s.auto.since, -1), ...s.auto.changes.filter((c) => c.slot === slot).map((c) => c.date)].sort().at(-1) ?? '';
const sinceChange = (s: Situation, x: PlannedExercise, e: Exercise): Done[] => historyOf(e, s.logs, s.profile.weightKg, changedOn(s, x.slotKey));

/** The big lifts standing still, with the first question of the stall chart the log answers with no. */
export function stalls(s: Situation): Stall[] {
  const weeks = STALL_WEEKS[s.profile.level], k = kept(s.logs, s.auto, s.program.sessions.length, s.today, weeks);
  const signs = signsNow(s).length, sleep = nightsNow(s.sleep, s.today) ?? s.profile.sleepH;
  return bigLifts(s.program).flatMap(({ x, e }) => {
    const h = sinceChange(s, x, e);
    if (!plateau(h, s.today, weeks)) return [];
    const efforts = h.slice(-3).map((d) => d.sets.at(-1)?.rpe).filter((v) => v != null);
    const rpe = efforts.length ? efforts.reduce((a, b) => a + b, 0) / efforts.length : null;
    const facts: StallFacts = { done: k.done, planned: k.planned, sleep, signs, rpe, target: x.lastRpe };
    return [{ x, cause: stallCause(facts), facts, weeks: k.weeks, falling: falling(h) }];
  });
}

/** The stand-in for an exercise: a substitution that suits the answers, first one not in the program, then the one left alone longest. */
function variation(s: Situation, x: PlannedExercise): Exercise | null {
  const inProgram = s.program.sessions.flatMap((ss) => ss.exercises.map((y) => y.exerciseId));
  const day = s.program.sessions.find((ss) => ss.exercises.some((y) => y.slotKey === x.slotKey))?.exercises.map((y) => y.exerciseId) ?? [];
  const last = (id: string) => s.logs.filter((l) => l.entries.some((e) => e.exerciseId === id)).map((l) => l.date).sort().at(-1) ?? '';
  const order = (e: Exercise) => `${inProgram.includes(e.id) ? 1 : 0}${last(e.id)}`;
  return x.subs.map((id) => exerciseById(id)).filter((e) => e != null).filter((e) => !day.includes(e.id) && !whyNot(e, s.profile))
    .sort((a, b) => order(a).localeCompare(order(b)))[0] ?? null;
}

/* ── the decisions, in the order they are taken ── */

function restart(s: Situation): Move | null {
  const last = doneDates(s.logs).filter((d) => d <= s.today).at(-1), monday = mondayOf(s.today);
  // before the first session the weeks run on empty: the block waits for it
  const away = daysBetween(last ?? s.start, s.today);
  if (away < BREAK_DAYS || s.start >= monday) return null;
  return { kind: 'restart', start: monday, text: 'Blocul a pornit din nou, de la prima săptămână', why: last ? `Au trecut ${many(away, 'zi', 'zile')} de la ultimul antrenament. Până la 2–3 săptămâni de pauză nu se pierde mare lucru.` : 'Niciun antrenament până acum, așa că programul te așteaptă de la început.' };
}

function deload(s: Situation): Move | null {
  // one or two lighter weeks: when the signs are still there after that, another one is not the answer
  const lately = s.auto.changes.filter((c) => c.kind === 'deload' && !c.undone && daysBetween(c.date, s.today) < 28).length;
  if (s.week.deload || lately >= 2 || refused(s, 'deload')) return null;
  const signs = signsNow(s);
  if (signs.length < 2) return null;
  const until = dateRo(earlyDeload(s.today).until, { weekday: 'long', day: 'numeric', month: 'long' });
  const list = signs.map((i) => (DELOAD_SIGNS[i] ?? '').toLowerCase()).filter(Boolean);
  return { kind: 'deload', text: `Descărcare până ${until}`, why: `Semnele de acum: ${list.join('; ')}. La două deodată, cartea cere una-două săptămâni mai ușoare.` };
}

/** Chapter 1 tells the levels apart by how often progress comes: a beginner gains from one session to the next. */
function nextLevel(s: Situation): Move | null {
  const first = doneDates(s.logs)[0], weeks = 16;
  if (s.profile.level !== 'beginner' || !first || daysBetween(first, s.today) < weeks * 7 || madeToday(s, 'level') || refused(s, 'level')) return null;
  const k = kept(s.logs, s.auto, s.program.sessions.length, s.today, weeks);
  if (k.done / k.planned < 0.75 || (nightsNow(s.sleep, s.today) ?? s.profile.sleepH) < 7 || signsNow(s).length) return null;
  let ups = 0, of = 0;
  for (const { e } of bigLifts(s.program)) {
    const best = historyOf(e, s.logs, s.profile.weightKg, addDays(s.today, -weeks * 7)).map((d: Done) => bestE1rm(d.sets));
    best.forEach((v, i) => { if (i) { of++; if (v > Math.max(...best.slice(0, i))) ups++; } });
  }
  if (of < 12 || ups / of >= 1 / 3) return null;
  return { kind: 'level', level: 'intermediate', text: `Nivelul tău: ${LEVEL_NAMES.intermediate.toLowerCase()}`, why: `În ultimele ${weeks} săptămâni, exercițiile mari au crescut în ${ups} din ${many(of, 'ședință', 'ședințe')}. Începător e cine progresează aproape de fiecare dată.` };
}

/** "The program you can keep": under 60% of the last block done, without a holiday in it, means a day less. */
function fewerDays(s: Situation): Move | null {
  const from = s.auto.block, weeks = Math.floor(daysBetween(from, s.block) / 7), { days } = s.profile;
  if (days <= 2 || !s.auto.program || weeks < 4 || madeToday(s, 'days') || refused(s, 'days')) return null;
  const dates = doneDates(s.logs).filter((d) => d >= from && d < s.block), planned = s.program.sessions.length * weeks;
  const away = [from, ...dates].some((d, i) => daysBetween(d, dates[i] ?? s.block) >= BREAK_DAYS);
  if (away || dates.length / planned >= 0.6) return null;
  const often = byDay(dates).slice(0, days - 1);
  return { kind: 'days', days: days - 1, weekdays: often.length === days - 1 ? often.sort((a, b) => a - b) : defaultWeekdays(days - 1), text: `${days - 1} zile pe săptămână în loc de ${days}`, why: `În blocul trecut ai făcut ${dates.length} din ${many(planned, 'antrenament', 'antrenamente')}. Programul bun e cel pe care îl poți ține.` };
}

/** Weekdays by how often they were trained on. */
function byDay(dates: string[]): number[] {
  const n = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dates) n[weekdayOf(d)] = (n[weekdayOf(d)] ?? 0) + 1;
  return n.map((count, day) => ({ count, day })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count || a.day - b.day).map((x) => x.day);
}

/** Chapter 7: at a new block, two accessories at most, the ones in longest; the main lifts stay. While an exercise still
 *  gains there is no reason to change it (chapter 5), so before six months only those standing still make room. */
function rotate(s: Situation): Move | null {
  if (madeToday(s, 'swap') >= 2) return null;
  const due = s.program.sessions.flatMap((ss) => ss.exercises).flatMap((x) => {
    const e = exerciseById(x.exerciseId);
    const settling = s.auto.changes.some((c) => c.slot === x.slotKey && !c.undone && daysBetween(c.date, s.today) < 28);
    if (!e || x.role === 'primary' || settling || refused(s, 'swap', x.slotKey)) return [];
    const weeks = weeksInUse(s.logs.filter((l) => l.entries.some((y) => y.exerciseId === e.id)).map((l) => l.date), s.today);
    const still = plateau(sinceChange(s, x, e), s.today, STALL_WEEKS[s.profile.level]);
    return weeks >= ROTATE_ANYWAY || (still && weeks >= ROTATE_AFTER[s.profile.level]) ? [{ x, weeks, still }] : [];
  }).sort((a, b) => b.weeks - a.weeks);
  for (const { x, weeks, still } of due) {
    const to = variation(s, x);
    if (to) return { kind: 'swap', slot: x.slotKey, to: to.id, text: `${nameOf(x)} devine ${to.name}`, why: `${many(weeks, 'săptămână', 'săptămâni')} în program${still ? ', iar progresul s-a oprit' : ''}. La un bloc nou se schimbă cel mult două exerciții ajutătoare; mișcările de bază rămân.` };
  }
  return null;
}

/** "If you can't do pull-ups with your body weight, start with assisted ones" (chapter 4), and the way back when the machine
 *  helps with one step at most. */
function pullUp(s: Situation): Move | null {
  const logs = s.logs.filter((l) => !l.light).sort((a, b) => a.date.localeCompare(b.date));
  for (const ss of s.program.sessions) for (const x of ss.exercises) {
    const e = exerciseById(x.exerciseId);
    if (!e || (!e.assisted && !(e.pattern === 'vPull' && e.body)) || refused(s, 'swap', x.slotKey)) continue;
    const sets = logs.filter((l) => l.date > changedOn(s, x.slotKey)).flatMap((l) => l.entries.filter((y) => y.exerciseId === e.id).map((y) => y.sets.filter((z) => z.reps > 0))).filter((y) => y.length).at(-1);
    const to = exerciseById(e.assisted ? 'pull_up' : 'assisted_pull'), low = x.reps[0];
    if (!sets || !to || ruledOut(to, s.profile) || ss.exercises.some((y) => y.exerciseId === to.id)) continue;
    const best = Math.max(...sets.map((z) => z.reps));
    if (e.assisted && sets.every((z) => z.kg <= e.step && z.reps >= low)) return { kind: 'swap', slot: x.slotKey, to: to.id, text: `${e.name} devine ${to.name}`, why: `Ultima dată ți-au ajuns cel mult ${ro(e.step)} kg de ajutor pentru ${low} repetări.` };
    if (!e.assisted && sets.every((z) => z.kg <= 0) && best < low - 2) return { kind: 'swap', slot: x.slotKey, to: to.id, text: `${e.name} devine ${to.name}`, why: `Au ieșit cel mult ${many(best, 'repetare', 'repetări')}, iar programul cere cel puțin ${low}. Cartea te trimite întâi la aparatul cu ajutor.` };
  }
  return null;
}

function review(s: Situation): Move | null {
  if (s.auto.block === s.block) return null;
  return (s.auto.block ? nextLevel(s) ?? fewerDays(s) ?? rotate(s) : null) ?? { kind: 'block' };
}

/** Room for one more set: four at most on an exercise, two extra sets at most in a session, and the muscle under the top of
 *  its range in Table 8.1. */
function roomFor(s: Situation, x: PlannedExercise): boolean {
  const day = s.program.sessions.find((ss) => ss.exercises.some((y) => y.slotKey === x.slotKey));
  const muscle = mainMuscle(x), v = muscle && s.program.volume[muscle];
  return x.sets < 4 && (day?.exercises.filter((y) => (y.shift ?? 0) > 0).length ?? 0) < 2 && (!v || v.sets + 1 <= v.target[1]);
}

/** What a stalled lift asks for; null when the answer is not in the program: showing up, sleeping, going closer to failure. */
export function answer(s: Situation, v: Stall): (Move & Said) | null {
  const slot = v.x.slotKey, name = nameOf(v.x), f = v.facts, by = shiftOf(s.auto.sets, slot, s.today), before = s.auto.sets[slot];
  const free = !refused(s, 'sets', slot);
  // the book asks for one to two lighter weeks and then another look, not for less and less
  const eased = before?.by === -1 && daysBetween(before.until, s.today) < EASED_DAYS;
  if ((v.cause === 'recovery' || (v.cause === 'volume' && v.falling)) && v.x.sets >= 3 && free && !eased) {
    const why = v.cause === 'volume' ? 'Forța scade, deși vii la antrenamente și dormi destul: volumul e peste cât poți recupera.' : `Stagnează, iar ${f.signs >= 2 ? `ai ${f.signs} semne de oboseală` : `dormi ${ro(f.sleep ?? 0)} h în medie`}.`;
    return { kind: 'sets', slot, by: -1, until: addDays(s.today, 14), text: `${name}: o serie mai puțin, două săptămâni`, why: `${why} Cartea cere întâi recuperare și cam 20% mai puțin volum, apoi reevaluare.` };
  }
  if (v.cause !== 'volume') return null;
  if (!v.falling && by <= 0 && free && roomFor(s, v.x)) {
    return { kind: 'sets', slot, by: 1, until: '', text: `${name}: o serie în plus`, why: `${many(STALL_WEEKS[s.profile.level], 'săptămână', 'săptămâni')} fără progres, cu prezența, recuperarea și efortul în regulă. Atunci cartea cere mai mult volum: de la 2 la 3 sau de la 3 la 4 serii.` };
  }
  const to = refused(s, 'swap', slot) ? null : variation(s, v.x);
  const why = v.falling ? (eased ? 'Forța scade și după două săptămâni cu mai puțin volum.' : 'Forța scade, iar de aici nu mai e ce serie să scot.') : by > 0 ? 'A stagnat și cu o serie în plus.' : 'Stagnează, iar volumul e deja la limită.';
  return to && { kind: 'swap', slot, to: to.id, text: `${name} devine ${to.name}`, why: `${why} Schimbi varianta pentru același mușchi, nu programul.` };
}

/** One change a week at most: with two at once nobody can tell which one helped. */
function stall(s: Situation): Move | null {
  const lately = s.auto.changes.some((c) => !c.undone && (c.kind === 'sets' || c.kind === 'swap') && daysBetween(c.date, s.today) < 7);
  if (lately || s.week.deload) return null;
  for (const v of stalls(s)) { const move = answer(s, v); if (move) return move; }
  return null;
}

/** The next thing to change, or null when all is as it should be. */
export const decide = (s: Situation): Move | null => restart(s) ?? deload(s) ?? review(s) ?? pullUp(s) ?? stall(s);

/** The book program for the answers, when the app is the one choosing and another one, or none, is running. */
export function pickProgram(st: State, pack: BookPack | null): Move | null {
  if (!pack || !st.profile || !st.auto.program) return null;
  const p = st.profile, b = programByNumber(pack, recommend(p)[0] ?? 0);
  if (!b || st.book?.n === b.n) return null;
  return {
    kind: 'program', n: b.n, weekdays: p.weekdays.length === b.days.length ? p.weekdays : bookWeekdays(b.days), text: `Programul ${b.n} din carte: ${splitName(b)}`,
    why: `Potrivit cu răspunsurile tale: ${p.days} zile pe săptămână, nivel ${LEVEL_NAMES[p.level].toLowerCase()}, până la ${p.minutes} de minute. Durata din carte: ${show(b.time)} de minute.`,
  };
}

/** When NUTRIX goes into a deficit or out of it, the goal here goes along, and the easy cardio with it (chapter 14). Only at
 *  that moment: a goal the user picks afterwards stays, and strength is never touched. Returns what changed. */
export function followFood(st: State, food: Food, today: string): Change | null {
  const p = st.profile;
  if (!p || st.auto.food === food) return null;
  st.auto.food = food;
  const goal: Goal = food === 'cut' ? 'fatloss' : 'muscle';
  if (p.goal === goal || p.goal === 'strength') return null;
  const n = cardioCount({ goal, job: p.job }, false), rides = `${many(n, 'ședință', 'ședințe')} pe săptămână`;
  applyMove(st, {
    kind: 'goal', goal, text: `Obiectivul tău: ${GOAL_NAMES[goal].toLowerCase()}`,
    why: food === 'cut' ? `În NUTRIX ești în deficit, iar atunci ajută mai mult cardio ușor: ${rides}.` : `În NUTRIX ai ieșit din deficit, așa că ajunge mai puțin cardio ușor: ${rides}.`,
  }, today, st.auto.block);
  return st.auto.changes.at(-1) ?? null;
}

/* ── doing and undoing ── */

/** Starts a book program this Monday, or goes back to the app's own with null. */
export function follow(st: State, book: State['book'], today: string): void {
  st.book = book;
  st.start = mondayOf(today);
  st.early = null;
  st.auto.block = st.start;
  st.auto.since = today;
}

const daysText = (p: Profile) => `${p.days}|${p.weekdays.join(',')}`;
const shiftText = (v: SetShift | undefined) => (v ? `${v.by}|${v.until}` : '');

/** Carries out a move and writes it down. `block` is the first day of today's block. */
export function applyMove(st: State, m: Move, today: string, block: string): void {
  if (m.kind === 'block') { st.auto.block = block; return; }
  const p = st.profile;
  let before = '', after = '';
  switch (m.kind) {
    case 'program':
      follow(st, { n: m.n, weekdays: m.weekdays }, today);
      break;
    case 'restart': {
      st.start = m.start; st.early = null; st.auto.block = m.start; st.auto.since = today;
      // still away: the last restart takes the place of the ones before it
      const last = doneDates(Object.values(st.logs)).at(-1) ?? '';
      st.auto.changes = st.auto.changes.filter((c) => c.kind !== 'restart' || c.date <= last);
      break;
    }
    case 'deload': {
      const { from, until } = earlyDeload(today);
      st.early = { from, until, start: st.start };
      st.start = addDays(until, 1);
      break;
    }
    case 'level':
      if (!p) return;
      before = p.level; after = m.level;
      p.level = m.level;
      break;
    case 'days':
      if (!p) return;
      before = daysText(p);
      p.days = m.days; p.weekdays = m.weekdays;
      after = daysText(p);
      break;
    case 'goal':
      if (!p) return;
      before = p.goal; after = m.goal;
      p.goal = m.goal;
      break;
    case 'sets':
      before = shiftText(st.auto.sets[m.slot]);
      st.auto.sets[m.slot] = { by: m.by, until: m.until };
      after = shiftText(st.auto.sets[m.slot]);
      break;
    case 'swap': {
      // the set added to the old exercise goes away with it, and comes back with it
      const shift = shiftText(st.auto.sets[m.slot]);
      before = `${st.swaps[m.slot] ?? ''}${shift && `|${shift}`}`; after = m.to;
      st.swaps[m.slot] = m.to;
      delete st.auto.sets[m.slot];
      break;
    }
  }
  // a new level or number of days is a new program: its first block starts now
  if (m.kind === 'level' || m.kind === 'days') { st.start = block; st.auto.block = block; st.auto.since = today; }
  const slot = 'slot' in m ? m.slot : '';
  const id = `${today}-${st.auto.changes.filter((c) => c.date === today).length + 1}`;
  st.auto.changes = [...st.auto.changes, { id, date: today, kind: m.kind, slot, text: m.text, why: m.why, before, after, undone: false }].slice(-60);
}

/** Can this change still be taken back? Only the last one of its kind, and only while what it put there still stands: what
 *  the user picked since is not the app's to undo. */
export function canUndo(st: State, c: Change, today: string): boolean {
  const p = st.profile;
  if (!p || c.undone || st.auto.changes.filter((x) => x.kind === c.kind && x.slot === c.slot).at(-1)?.id !== c.id) return false;
  // a change saved before 2026-12-26 does not say what it put there
  const stands = (now: string) => (c.after ? now === c.after : now !== c.before);
  switch (c.kind) {
    case 'deload': return st.early != null && today <= st.early.until;
    case 'sets': return shiftOf(st.auto.sets, c.slot, today) !== 0 && stands(shiftText(st.auto.sets[c.slot]));
    case 'swap': return stands(st.swaps[c.slot] ?? '');
    case 'level': return stands(p.level);
    case 'days': return stands(daysText(p));
    case 'goal': return stands(p.goal);
    default: return false;
  }
}

/** Takes a change back; the autopilot leaves that thing alone for a while. */
export function undoChange(st: State, id: string, today: string): void {
  const c = st.auto.changes.find((x) => x.id === id), p = st.profile;
  if (!c || !p || !canUndo(st, c, today)) return;
  const [a = '', b = '', until = ''] = c.before.split('|');
  if (c.kind === 'deload' && st.early) { st.start = st.early.start; st.early = null; }
  if (c.kind === 'level') p.level = a === 'beginner' || a === 'advanced' ? a : 'intermediate';
  if (c.kind === 'days') { p.days = Number(a); p.weekdays = b.split(',').map(Number); }
  if (c.kind === 'goal') p.goal = a === 'fatloss' || a === 'strength' ? a : 'muscle';
  if (c.kind === 'sets') { if (a) st.auto.sets[c.slot] = { by: Number(a), until: b }; else delete st.auto.sets[c.slot]; }
  if (c.kind === 'swap') {
    if (a) st.swaps[c.slot] = a; else delete st.swaps[c.slot];
    if (b) st.auto.sets[c.slot] = { by: Number(b), until };
  }
  // the refusal counts from the day it was undone
  st.auto.changes = st.auto.changes.map((x) => (x.id === id ? { ...x, undone: true, date: today } : x));
}
