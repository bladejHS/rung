import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foodNow, lastWeighIn, newCode, normalizeCode } from './cloud.ts';
import { addDays } from './dates.ts';
import { buildFeed, legDay, minutesIn, type FeedInput } from './feed.ts';
import { generate, weekOf } from './generator.ts';
import { blankProfile, defaultWeekdays, type Profile } from './profile.ts';
import type { SessionLog } from './store.ts';
import { planWeek } from './week.ts';

const START = '2027-01-04', MON = '2027-01-11', WED = '2027-01-13'; // the second week of the block
const profile: Profile = { ...blankProfile(), level: 'intermediate', days: 4, weekdays: defaultWeekdays(4), minutes: 75 };
const program = generate(profile);

function log(id: string, date: string, share = 1): SessionLog {
  const s = program.sessions.find((x) => x.id === id);
  assert.ok(s, id);
  let left = Math.round(s.exercises.reduce((n, x) => n + x.sets, 0) * share);
  const entries = s.exercises.map((x) => ({ exerciseId: x.exerciseId, sets: Array.from({ length: x.sets }, () => ({ kg: 40, reps: left-- > 0 ? 8 : 0, rpe: 8 })) }));
  return { sessionId: id, date, week: 1, block: 1, entries, done: true, light: false, note: '' };
}

function input(logs: SessionLog[] = [], patch: Partial<FeedInput> = {}): FeedInput {
  const done = Object.fromEntries(logs.filter((l) => l.done && l.date >= MON).map((l) => [l.sessionId, l.date]));
  return { today: WED, start: START, profile, program, plan: planWeek(program.sessions, MON, WED, done, null), weekAt: (d) => weekOf(START, d, program.blockWeeks), logs, cardio: {}, sleep: {}, tired: false, ...patch };
}

test('the feed covers four whole weeks, every day of them', () => {
  const f = buildFeed(input());
  assert.deepEqual(Object.keys(f.days), Array.from({ length: 28 }, (_, i) => addDays(START, i)));
  const next = Object.entries(f.days).filter(([d, x]) => d >= '2027-01-18' && d <= '2027-01-24' && x.sessions.some((s) => s.kind === 'workout')).map(([d]) => d);
  assert.deepEqual(next, ['2027-01-18', '2027-01-19', '2027-01-21', '2027-01-22']);
});

test('a missed day is not planned again in the past, and the moved session shows on its new day', () => {
  const f = buildFeed(input([log('UP1', MON)]));
  assert.equal(f.days['2027-01-12']?.sessions.some((s) => s.kind === 'workout'), false);
  assert.ok(f.days[WED]?.sessions.some((s) => s.id === 'wed-lower-LO1'));
});

test('done sessions carry the planned id, minutes by the sets done, and the effort', () => {
  const f = buildFeed(input([log('UP1', MON, 0.5)]));
  const plan = f.days[MON]?.sessions[0], done = f.log[MON]?.[0];
  assert.ok(plan && done);
  assert.equal(done.block, plan.id);
  assert.equal(done.rpe, 8);
  assert.ok(Math.abs(done.min / plan.min - 0.5) < 0.05);
});

test('an open session is not counted as done', () => {
  assert.deepEqual(buildFeed(input([{ ...log('UP1', WED), done: false }])).log, {});
});

test('a session of an earlier program still counts', () => {
  const f = buildFeed(input([{ ...log('UP1', '2027-01-05'), sessionId: 'OLD' }]));
  assert.ok((f.log['2027-01-05']?.[0]?.min ?? 0) > 20);
});

test('leg days are named for NUTRIX, upper days are not', () => {
  assert.deepEqual(program.sessions.map((s) => [s.id, legDay(s)]), [['UP1', false], ['LO1', true], ['UP2', false], ['LO2', true]]);
});

test('the lighter week is shorter', () => {
  const s = program.sessions[0];
  assert.ok(s);
  const at = (d: string) => minutesIn(s, weekOf(START, d, program.blockWeeks), program.blockWeeks);
  assert.equal(at(MON), s.minutes);
  assert.ok(at(addDays(START, (program.blockWeeks - 1) * 7)) < s.minutes * 0.8);
});

test('cardio done is logged with its own minutes', () => {
  const f = buildFeed(input([], { cardio: { '2027-01-06': 40 } }));
  assert.equal(f.log['2027-01-06']?.[0]?.min, 40);
  assert.equal(f.log['2027-01-06']?.[0]?.block, f.days['2027-01-06']?.sessions[0]?.id);
});

test('strength goes along once the big lifts have four weeks on each side', () => {
  const at = (week: number, kg: number) => ['UP1', 'LO1'].map((id, i) => { const l = log(id, addDays(MON, week * 7 + i - 56)); l.entries.forEach((e) => e.sets.forEach((s) => { s.kg = kg; })); return l; });
  const weeks = (kg: (w: number) => number) => buildFeed(input(Array.from({ length: 8 }, (_, w) => at(w, kg(w))).flat())).strength;
  assert.equal(buildFeed(input(at(7, 50))).strength, null, 'one week says nothing');
  assert.equal(weeks(() => 50), 0);
  const up = weeks((w) => 50 + w * 2.5), down = weeks((w) => 70 - w * 2.5);
  assert.ok(up != null && up > 10, String(up));
  assert.ok(down != null && down < -8, String(down));
  const typo = Array.from({ length: 8 }, (_, w) => at(w, 50)).flat(), sets = typo.at(-1)?.entries[0]?.sets ?? [];
  sets.forEach((s) => { s.kg = 500; });
  assert.equal(buildFeed(input(typo)).strength, 0, 'a weight typed wrong on one lift moves nothing');
});

test('the food in NUTRIX: a deficit, its rest at maintenance, or out of it', () => {
  const row = (plan: unknown) => ({ v: 1, state: { plan } });
  assert.equal(foodNow(row({ phase: 'cut' })), 'cut');
  assert.equal(foodNow(row({ phase: 'maintain', holdUntil: '2027-02-01' })), 'cut');
  assert.equal(foodNow(row({ phase: 'maintain' })), 'hold');
  assert.equal(foodNow(row({ phase: 'maintain', gain: 'lean' })), 'hold');
  for (const bad of [null, {}, row(null), row({ phase: 'x' })]) assert.equal(foodNow(bad), null);
});

test('link codes: made, typed loosely, refused when wrong', () => {
  const code = newCode();
  assert.equal(normalizeCode(code.toLowerCase().replaceAll('-', ' ')), code);
  assert.equal(normalizeCode('ABCD-EFGH'), null);
  assert.equal(normalizeCode('0000-0000-0000-0000'), null);
});

test('the last weigh-in from NUTRIX, nonsense left out', () => {
  assert.deepEqual(lastWeighIn({ state: { weights: { '2027-01-02': 101, '2027-01-09': 100.4, '2027-01-10': 'x', other: 90 } } }), { date: '2027-01-09', kg: 100.4 });
  assert.equal(lastWeighIn(null), null);
});
