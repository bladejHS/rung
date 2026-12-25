import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, applyMove, askedIn, canUndo, decide, follow, followFood, freshAuto, kept, noteAsk, pickProgram, signsNow, stalls, undoChange, withShifts, type Situation } from './autopilot.ts';
import type { BookPack } from './book.ts';
import { cardioCount, cardioMinutes, cardioRise, planCardio } from './cardio.ts';
import { addDays, mondayOf } from './dates.ts';
import { blockStart, generate, weekOf, type Program, type SessionPlan } from './generator.ts';
import { blankProfile, defaultWeekdays, type Profile } from './profile.ts';
import { emptyState, parseState, type SessionLog, type State } from './store.ts';
import { planWeek, sameMuscles } from './week.ts';

const START = '2027-01-04'; // a Monday
const user: Profile = { ...blankProfile(), level: 'intermediate', days: 4, weekdays: defaultWeekdays(4), minutes: 75, sleepH: 7.5 };

/** The state after the questionnaire, with the autopilot already over its first look. */
function fresh(profile: Partial<Profile> = {}): State {
  return { ...emptyState(), profile: { ...user, ...profile }, start: START, auto: { ...freshAuto(), block: START, since: START } };
}

const programOf = (st: State, today: string): Program => withShifts(generate(st.profile ?? user, st.swaps), st.auto.sets, today);

function situation(st: State, today: string): Situation {
  const program = programOf(st, today), profile = st.profile ?? user;
  const early = st.early && today >= st.early.from && today <= st.early.until;
  const week = weekOf(st.start, today, program.blockWeeks);
  return {
    today, profile, program, week: early ? { ...week, deload: true } : week, block: early ? st.auto.block : blockStart(st.start, today, program.blockWeeks),
    start: st.start, logs: Object.values(st.logs), sleep: st.sleep, ticked: st.signs[mondayOf(today)] ?? [], auto: st.auto,
  };
}

function step(st: State, today: string): string[] {
  const kinds: string[] = [];
  for (let i = 0; i < 12; i++) {
    const s = situation(st, today), m = decide(s);
    if (!m) return kinds;
    applyMove(st, m, today, s.block);
    if (m.kind !== 'block') kinds.push(m.kind);
  }
  assert.fail(`no end: ${kinds.join()}`);
}

/** Logs a whole session of the program on a day; `kg` by week, one weight for every exercise. */
function train(st: State, id: string, date: string, kg: number, rpe: number | null = 8, light = false): void {
  const s = programOf(st, date).sessions.find((x) => x.id === id);
  assert.ok(s, id);
  const log: SessionLog = { sessionId: id, date, week: 1, block: 1, done: true, light, note: '', entries: s.exercises.map((x) => ({ exerciseId: x.exerciseId, sets: Array.from({ length: x.sets }, () => ({ kg, reps: 8, rpe })) })) };
  st.logs[`${date}:${id}`] = log;
}

const DAYS: [string, number][] = [['UP1', 0], ['LO1', 1], ['UP2', 3], ['LO2', 4]];
const weekOfTraining = (st: State, n: number, kg: number, rpe: number | null = 8) => { for (const [id, d] of DAYS) train(st, id, addDays(START, n * 7 + d), kg, rpe); };
/** Six weeks at one weight, and the Saturday after: for a beginner four of them without progress are a plateau. */
const flat = (st: State, rpe: number | null = 8) => { for (let w = 0; w < 6; w++) weekOfTraining(st, w, 50, rpe); };
const SIX = addDays(START, 40);
const slotIn = (st: State, slot: string, d: string) => programOf(st, d).sessions.flatMap((s) => s.exercises).find((x) => x.slotKey === slot)!;

test('a week behind is judged by the plan it had, not by the one of today', () => {
  const st = fresh({ days: 2, weekdays: [0, 3] }), { auto } = st;
  noteAsk(auto, 2, START); noteAsk(auto, 2, addDays(START, 9)); noteAsk(auto, 6, addDays(START, 31));
  assert.equal(auto.asks.length, 2);
  // before the first note, under the old plan, in the week of the change, under the new plan
  assert.deepEqual([-14, 7, 28, 35].map((d) => askedIn(auto, addDays(START, d), 6)), [2, 2, 2, 6]);
  assert.equal(askedIn(freshAuto(), START, 4), 4, 'an older save has no notes');
  const logs = [0, 3, 7, 10, 14, 17, 21, 24].map((d): SessionLog => ({ sessionId: 'FB2_A', date: addDays(START, d), week: 1, block: 1, done: true, light: false, note: '', entries: [] }));
  assert.deepEqual(kept(logs, auto, 6, addDays(START, 27), 4), { done: 6, planned: 6, weeks: 3 });
  assert.deepEqual(parseState(JSON.parse(JSON.stringify(st))).auto.asks, auto.asks);
});

test('a steady lifter who gains is left alone', () => {
  const st = fresh();
  for (let w = 0; w < 4; w++) { weekOfTraining(st, w, 50 + w * 2.5); assert.deepEqual(step(st, addDays(START, w * 7 + 5)), []); }
});

test('a stall with presence, sleep and effort in order adds a set; one change a week', () => {
  const st = fresh({ level: 'beginner' });
  flat(st);
  assert.deepEqual(step(st, SIX), ['sets']);
  const first = st.auto.changes[0]!;
  assert.match(first.text, /o serie în plus/);
  const before = generate(st.profile!).sessions.flatMap((s) => s.exercises).find((x) => x.slotKey === first.slot)!;
  const after = slotIn(st, first.slot, SIX);
  assert.deepEqual([after.sets, after.shift], [before.sets + 1, 1]);
  assert.deepEqual(step(st, addDays(SIX, 3)), [], 'nothing else in the same week');
});

test('a plateau takes weeks: a month standing still for a beginner, two for an intermediate, and a new program gets its time', () => {
  const st = fresh({ level: 'beginner' });
  for (let w = 0; w < 4; w++) weekOfTraining(st, w, 50);
  assert.deepEqual(step(st, addDays(START, 26)), []);
  const later = fresh();
  flat(later);
  assert.deepEqual(stalls(situation(later, SIX)), []);
  const moved = fresh({ level: 'beginner' });
  flat(moved);
  assert.ok(stalls(situation(moved, SIX)).length > 0);
  moved.auto.since = addDays(START, 35);
  assert.deepEqual(stalls(situation(moved, SIX)), [], 'what was lifted under the old program answers for the old one');
});

test('sets are added while there is room: under the top of the range of Table 8.1, two in a session', () => {
  const st = fresh({ level: 'beginner' });
  flat(st);
  const v = stalls(situation(st, SIX))[0]!, s = situation(st, SIX), muscle = Object.entries(s.program.volume).find(([m]) => m === 'chest')![1];
  assert.equal(v.x.slotKey, 'UP1:0');
  assert.equal(answer(s, v)?.kind, 'sets');
  const full = { ...s, program: { ...s.program, volume: { ...s.program.volume, chest: { sets: muscle.target[1], target: muscle.target } } } };
  assert.equal(answer(full, v)?.kind, 'swap');
  const busy = situation({ ...st, auto: { ...st.auto, sets: { 'UP1:1': { by: 1, until: '' }, 'UP1:2': { by: 1, until: '' } } } }, SIX);
  assert.equal(answer(busy, v)?.kind, 'swap');
});

test('a lift that stands still again after the extra set gets a variation, never an exercise already in the day', () => {
  const st = fresh({ level: 'beginner' });
  const slot = 'UP1:0', x = programOf(st, START).sessions[0]!.exercises[0]!;
  st.auto.changes.push({ id: 'a', date: addDays(START, -1), kind: 'sets', slot, text: '', why: '', before: '', after: '', undone: false });
  st.auto.sets[slot] = { by: 1, until: '' };
  // the other lifts move, this one does not
  for (let w = 0; w < 6; w++) { weekOfTraining(st, w, 50 + w * 5); for (const l of Object.values(st.logs)) for (const e of l.entries) if (e.exerciseId === x.exerciseId) e.sets.forEach((s) => { s.kg = 50; }); }
  assert.deepEqual(step(st, SIX), ['swap']);
  const now = programOf(st, SIX).sessions[0]!.exercises;
  assert.notEqual(now.find((y) => y.slotKey === slot)?.exerciseId, x.exerciseId);
  assert.equal(new Set(now.map((y) => y.exerciseId)).size, now.length);
  assert.equal(st.auto.sets[slot], undefined, 'the new lift starts at the printed sets');
});

test('the first question of the stall chart answered with no is the one that counts', () => {
  const absent = fresh({ level: 'beginner' });
  for (let w = 0; w < 6; w++) { train(absent, 'UP1', addDays(START, w * 7), 50); train(absent, 'LO1', addDays(START, w * 7 + 1), 50); }
  assert.equal(stalls(situation(absent, SIX))[0]?.cause, 'consistency');
  assert.deepEqual(step(absent, SIX), [], 'half of the sessions: nothing to change in the program');
  const lazy = fresh({ level: 'beginner' });
  flat(lazy, 5);
  assert.deepEqual(step(lazy, SIX), [], 'far from failure: more sets are not the answer');
  const tired = fresh({ level: 'beginner', sleepH: 6 }), day = SIX;
  flat(tired);
  assert.deepEqual(step(tired, day), ['sets']);
  const c = tired.auto.changes[0]!;
  assert.match(c.text, /mai puțin/);
  assert.equal(tired.auto.sets[c.slot]?.by, -1);
  assert.equal(slotIn(tired, c.slot, addDays(day, 14)).sets + 1, slotIn(tired, c.slot, addDays(day, 15)).sets, 'the set comes back by itself after two weeks');
  const v = stalls(situation(fresh({ level: 'beginner', sleepH: 6 }), day))[0];
  assert.equal(v, undefined, 'nothing logged, nothing stalled');
  const again = situation(tired, addDays(day, 30)), still = { x: slotIn(tired, c.slot, addDays(day, 30)), cause: 'recovery' as const, falling: false, weeks: 4, facts: { done: 16, planned: 16, sleep: 6, signs: 0, rpe: 8, target: 8 } };
  assert.equal(answer(again, still), null, 'a lift gets its lighter fortnight once in a block: after that, sleep is the answer');
});

test('pull-ups: on the machine until the free ones come out, then back', () => {
  const st = fresh({ weightKg: 85 }), upper = 'UP2';
  const reps = (id: string, d: string, kg: number, n: number) => { st.logs[`${d}:${upper}`] = { sessionId: upper, date: d, week: 1, block: 1, done: true, light: false, note: '', entries: [{ exerciseId: id, sets: [1, 2, 3].map(() => ({ kg, reps: n, rpe: 9 })) }] }; };
  assert.equal(slotIn(st, 'UP2:0', START).exerciseId, 'pull_up');
  const low = slotIn(st, 'UP2:0', START).reps[0];
  reps('pull_up', addDays(START, 3), 0, low - 2);
  assert.deepEqual(step(st, addDays(START, 4)), [], 'close enough: a few weeks bring the rest');
  reps('pull_up', addDays(START, 3), 0, 3);
  assert.deepEqual(step(st, addDays(START, 4)), ['swap']);
  assert.equal(slotIn(st, 'UP2:0', START).exerciseId, 'assisted_pull');
  const need = slotIn(st, 'UP2:0', START).reps[0];
  reps('assisted_pull', addDays(START, 10), 25, need);
  assert.deepEqual(step(st, addDays(START, 11)), []);
  reps('assisted_pull', addDays(START, 17), 5, need);
  assert.deepEqual(step(st, addDays(START, 18)), ['swap']);
  assert.equal(slotIn(st, 'UP2:0', START).exerciseId, 'pull_up');
  assert.deepEqual(step(st, addDays(START, 19)), [], 'settled');
});

test('a heavy lifter starts without the lifts that move the whole body; with nothing lighter at hand they stay', () => {
  const heavy = programOf(fresh({ weightKg: 120 }), START).sessions.flatMap((s) => s.exercises.flatMap((x) => [x.exerciseId, ...x.subs]));
  for (const id of ['pull_up', 'chin_up', 'dip', 'nordic', 'ghr']) assert.ok(!heavy.includes(id), id);
  const home = programOf(fresh({ weightKg: 120, equipment: ['pullup', 'db', 'bench'] }), START).sessions.flatMap((s) => s.exercises.map((x) => x.exerciseId));
  assert.ok(home.includes('pull_up'));
});

test('two signs start a deload, one does not; undone, it stays away for a week', () => {
  const st = fresh(), day = '2027-01-12'; // Tuesday
  weekOfTraining(st, 0, 50);
  st.signs[mondayOf(day)] = [0];
  assert.deepEqual(step(st, day), []);
  st.signs[mondayOf(day)] = [0, 4];
  assert.deepEqual(step(st, day), ['deload']);
  assert.deepEqual(st.early, { from: day, until: '2027-01-17', start: START });
  assert.equal(st.start, '2027-01-18');
  assert.ok(situation(st, '2027-01-15').week.deload);
  assert.deepEqual(step(st, '2027-01-15'), [], 'already light');
  const c = st.auto.changes[0]!;
  assert.ok(canUndo(st, c, day));
  undoChange(st, c.id, day);
  assert.deepEqual([st.start, st.early, st.auto.changes[0]?.undone], [START, null, true]);
  assert.deepEqual(step(st, addDays(day, 1)), []);
});

test('strength going down on two lifts and short nights are signs nobody has to tick', () => {
  const st = fresh();
  weekOfTraining(st, 0, 60); weekOfTraining(st, 1, 60); weekOfTraining(st, 2, 55); weekOfTraining(st, 3, 54);
  const day = addDays(START, 26);
  for (const i of [1, 2, 3]) st.sleep[addDays(day, -i)] = 5;
  assert.deepEqual(signsNow(situation(st, day)), [1, 5]);
  assert.deepEqual(step(st, day), ['deload']);
});

test('two weeks away start the block over, once for each break', () => {
  const st = fresh();
  weekOfTraining(st, 0, 50); weekOfTraining(st, 1, 52);
  const back = addDays(START, 35);
  assert.deepEqual(step(st, back), ['restart']);
  assert.equal(st.start, mondayOf(back));
  assert.deepEqual(step(st, back), []);
  assert.deepEqual(step(st, addDays(back, 7)), ['restart']);
  assert.equal(st.auto.changes.length, 1, 'still away: one line, not one a week');
});

test('a program never started waits: weeks with no session at all begin the block again', () => {
  const st = fresh(), late = addDays(START, 23);
  assert.deepEqual(step(st, addDays(START, 9)), []);
  assert.deepEqual(step(st, late), ['restart']);
  assert.equal(st.start, mondayOf(late));
  assert.match(st.auto.changes[0]?.why ?? '', /Niciun antrenament până acum/);
});

test('what the user picked since is not taken back', () => {
  const st = fresh({ level: 'beginner' }), p = st.profile;
  assert.ok(p);
  applyMove(st, { kind: 'level', level: 'intermediate', text: '', why: '' }, START, START);
  applyMove(st, { kind: 'days', days: 3, weekdays: [0, 2, 4], text: '', why: '' }, START, START);
  applyMove(st, { kind: 'goal', goal: 'fatloss', text: '', why: '' }, START, START);
  applyMove(st, { kind: 'swap', slot: 'UP1:1', to: 'pulldown', text: '', why: '' }, START, START);
  const [level, days, goal, swap] = st.auto.changes;
  assert.ok(level && days && goal && swap);
  for (const c of [level, days, goal, swap]) assert.ok(canUndo(st, c, START), c.kind);
  p.level = 'advanced'; p.weekdays = [1, 3, 5]; p.goal = 'strength'; st.swaps['UP1:1'] = 'chest_row';
  for (const c of [level, days, goal, swap]) {
    assert.ok(!canUndo(st, c, START), c.kind);
    undoChange(st, c.id, START);
  }
  assert.deepEqual([p.level, p.weekdays, p.goal, st.swaps['UP1:1']], ['advanced', [1, 3, 5], 'strength', 'chest_row']);
});

test('an exercise put back brings back the set added to it', () => {
  const st = fresh(), slot = 'UP1:1';
  st.auto.sets[slot] = { by: -1, until: addDays(START, 14) };
  applyMove(st, { kind: 'swap', slot, to: 'pulldown', text: '', why: '' }, START, START);
  assert.deepEqual([st.swaps[slot], st.auto.sets[slot]], ['pulldown', undefined]);
  undoChange(st, st.auto.changes[0]?.id ?? '', START);
  assert.deepEqual([st.swaps[slot], st.auto.sets[slot]], [undefined, { by: -1, until: addDays(START, 14) }]);
});

test('at a new block two accessories at most make room for a variation; the main lifts and what still gains stay', () => {
  const gains = fresh();
  for (let w = 0; w < 12; w++) weekOfTraining(gains, w, 50 + w * 2.5);
  gains.auto.block = addDays(START, 42);
  assert.deepEqual(step(gains, addDays(START, 84)), [], 'no reason to change what works');
  const st = fresh();
  for (let w = 0; w < 12; w++) weekOfTraining(st, w, 50);
  const main = programOf(st, START).sessions.map((s) => s.exercises[0]?.exerciseId);
  st.auto.block = addDays(START, 42);
  assert.deepEqual(step(st, addDays(START, 84)), ['swap', 'swap']);
  assert.deepEqual(programOf(st, addDays(START, 84)).sessions.map((s) => s.exercises[0]?.exerciseId), main);
  assert.equal(new Set(st.auto.changes.map((c) => c.slot)).size, 2);
  const c = st.auto.changes[1]!;
  undoChange(st, c.id, addDays(START, 84));
  assert.equal(st.swaps[c.slot], undefined);
  assert.deepEqual(step(st, addDays(START, 85)), [], 'the same exercise is not rotated again in this block');
});

test('a program kept under 60% loses a day; a holiday does not count against it', () => {
  const st = fresh();
  for (let w = 0; w < 6; w++) { train(st, 'UP1', addDays(START, w * 7 + 1), 50 + w * 5); train(st, 'LO1', addDays(START, w * 7 + 4), 50 + w * 5); }
  assert.deepEqual(step(st, addDays(START, 42)), ['days']);
  assert.equal(st.profile?.days, 3);
  assert.equal(st.profile?.weekdays.length, 3);
  const c = st.auto.changes[0]!;
  undoChange(st, c.id, addDays(START, 43));
  assert.deepEqual([st.profile?.days, st.profile?.weekdays], [4, [0, 1, 3, 4]]);
  const away = fresh();
  for (const w of [0, 1, 5]) weekOfTraining(away, w, 50 + w * 5);
  assert.deepEqual(step(away, addDays(START, 42)), []);
});

test('a beginner who stopped gaining from one session to the next becomes intermediate', () => {
  const st = fresh({ level: 'beginner' });
  // a new best only every fourth week
  for (let w = 0; w < 16; w++) weekOfTraining(st, w, 50 + Math.floor(w / 4) * 2.5);
  st.auto.block = addDays(START, 56);
  const kinds = step(st, addDays(START, 112));
  assert.equal(kinds[0], 'level');
  assert.equal(st.profile?.level, 'intermediate');
  const steady = fresh({ level: 'beginner' });
  for (let w = 0; w < 16; w++) weekOfTraining(steady, w, 50 + w * 2.5);
  steady.auto.block = addDays(START, 56);
  assert.ok(!step(steady, addDays(START, 112)).includes('level'), 'still gaining every week');
});

const day = (name: string) => ({ name, time: '60', rest: '1', rows: [] });
const pack: BookPack = { v: 1, built: 't', chapters: [], programs: [6, 7, 5].map((n) => ({ n, split: n === 5 ? 'Full Body' : 'Upper/Lower', level: n === 6 ? 'Beginner' : 'Intermediate-Advanced', goal: 'Build', time: '60-90', days: Array.from({ length: n === 5 ? 3 : 4 }, (_, i) => day(`Upper #${i + 1}`)) })) };

test('the app follows the program that suits the answers, until the user picks one', () => {
  const st = fresh(), now = '2027-02-03';
  assert.equal(pickProgram(st, null), null);
  const m = pickProgram(st, pack);
  assert.ok(m?.kind === 'program' && m.n === 7);
  applyMove(st, m, now, START);
  assert.deepEqual([st.book, st.start], [{ n: 7, weekdays: [0, 1, 3, 4] }, '2027-02-01']);
  assert.equal(pickProgram(st, pack), null, 'already on it');
  st.profile = { ...user, days: 3, weekdays: [0, 2, 4], minutes: 60 };
  const other = pickProgram(st, pack);
  assert.ok(other?.kind === 'program' && other.n === 5);
  follow(st, { n: 6, weekdays: [0, 1, 3, 4] }, now);
  st.auto.program = false;
  assert.equal(pickProgram(st, pack), null);
});

test('the goal follows the food in NUTRIX, only when it changes there, and never over strength', () => {
  const st = fresh({ goal: 'fatloss', job: 'desk' });
  assert.equal(followFood(st, 'cut', START), null, 'already the goal: nothing to say');
  const out = followFood(st, 'hold', addDays(START, 7));
  assert.equal(st.profile?.goal, 'muscle');
  assert.match(out?.why ?? '', /3 ședințe/);
  assert.equal(followFood(st, 'hold', addDays(START, 8)), null);
  if (st.profile) st.profile.goal = 'fatloss';
  assert.equal(followFood(st, 'hold', addDays(START, 9)), null, 'picked by the user meanwhile: it stays');
  const back = followFood(fresh({ goal: 'muscle' }), 'cut', START);
  assert.deepEqual([back?.kind, back?.before], ['goal', 'muscle']);
  const strong = fresh({ goal: 'strength' });
  assert.equal(followFood(strong, 'cut', START), null);
  assert.equal(strong.profile?.goal, 'strength');
});

test('the goal goes back with one tap and waits for the next change of the food', () => {
  const st = fresh({ goal: 'fatloss' });
  followFood(st, 'cut', START);
  const c = followFood(st, 'hold', addDays(START, 7));
  assert.ok(c && canUndo(st, c, addDays(START, 7)));
  undoChange(st, c.id, addDays(START, 7));
  assert.equal(st.profile?.goal, 'fatloss');
  assert.equal(followFood(st, 'hold', addDays(START, 8)), null);
  assert.deepEqual(step(st, addDays(START, 8)), [], 'nothing else moves with it: the program and its block stay');
});

/* ── the week ── */

const sessions: SessionPlan[] = generate(user).sessions; // Upper Mon, Lower Tue, Upper Thu, Lower Fri
const plan = (today: string, done: Record<string, string> = {}, last: { id: string; date: string } | null = null) => planWeek(sessions, START, today, done, last).map((d) => d.date.slice(8));

test('missed sessions move by themselves, in order, with room between the same muscles', () => {
  assert.ok(sameMuscles(sessions[0]!, sessions[2]!) && !sameMuscles(sessions[0]!, sessions[1]!));
  assert.deepEqual(plan('2027-01-04'), ['04', '05', '07', '08'], 'the days of the program');
  assert.deepEqual(plan('2027-01-05'), ['05', '06', '07', '08'], 'Monday missed: one day later, then back on schedule');
  assert.deepEqual(plan('2027-01-06', { UP1: '2027-01-04' }, { id: 'UP1', date: '2027-01-04' }), ['04', '06', '07', '08']);
  assert.deepEqual(plan('2027-01-07'), ['07', '08', '09', '10']);
  assert.deepEqual(plan('2027-01-09'), ['09', '10', '', ''], 'the week is over before the program');
  assert.deepEqual(plan('2027-01-04', { UP1: '2027-01-04' }, { id: 'UP1', date: '2027-01-04' }), ['04', '05', '07', '08'], 'one session a day');
});

test('a session done ahead of its day pulls nothing else forward', () => {
  assert.deepEqual(plan('2027-01-05', { UP1: '2027-01-04', UP2: '2027-01-05' }, { id: 'UP2', date: '2027-01-05' }), ['04', '06', '05', '08']);
});

/* ── cardio ── */

test('cardio goes on free days first, never the day of or before the legs when there is a choice, and drops with fatigue', () => {
  const p = { goal: 'fatloss' as const, job: 'desk' as const, cardio: ['bike' as const, 'incline' as const] };
  assert.deepEqual([cardioCount(p, false), cardioCount(p, true), cardioCount({ goal: 'muscle', job: 'physical' }, true)], [4, 3, 1]);
  const w = weekOf(START, START, 8);
  assert.equal(cardioMinutes('fatloss', { week: 3, deload: false }, false), 40);
  assert.equal(cardioMinutes('fatloss', { week: 12, deload: false }, false), 60);
  assert.equal(cardioMinutes('muscle', { week: 7, deload: false }, false), 45);
  assert.equal(cardioMinutes('muscle', { week: 7, deload: true }, false), 30);
  assert.deepEqual(cardioRise('muscle', 6), [30, 35, 40, 45, 45, 30], 'a rung a week up to 45, then down for the deload');
  assert.deepEqual(cardioRise('fatloss', 8), [30, 35, 40, 45, 50, 55, 60, 30]);
  const training = [{ date: '2027-01-04', legs: false }, { date: '2027-01-05', legs: true }, { date: '2027-01-07', legs: false }, { date: '2027-01-08', legs: true }];
  const list = planCardio({ ...p, goal: 'muscle' }, training, START, START, {}, w, false);
  assert.equal(list.length, 3);
  assert.ok(list.every((c) => !training.some((t) => t.legs && t.date === c.date)));
  assert.equal(new Set(list.map((c) => c.date)).size, 3);
  assert.ok(list.some((c) => c.kind === 'bike') && list.some((c) => c.kind === 'incline'));
  const later = planCardio({ ...p, goal: 'muscle' }, training, START, '2027-01-09', { '2027-01-06': 35 }, w, false);
  assert.deepEqual(later.map((c) => [c.date.slice(8), c.done]), [['06', true], ['09', false], ['10', false]]);
  assert.equal(later[0]?.minutes, 35, 'what was done, not what was planned');
});
