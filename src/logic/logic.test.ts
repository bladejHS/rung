import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, exerciseById, MUSCLES, type Muscle } from '../data/exercises.ts';
import { forWeek, generate, pickSplit, prescribe, restOf, sessionMinutes, usable, volumeTargets, warmupSets, weekOf } from './generator.ts';
import { blankProfile, defaultWeekdays, type Level, type Profile } from './profile.ts';
import { addDays } from './dates.ts';
import { bestE1rm, correctSet, e1rm, easeOff, historyOf, lastDone, loadOf, maxTests, plateau, recordsIn, stallCause, suggestNext, weeksInUse, type StallFacts } from './progress.ts';
import { earlyDeload, falling, measuredSigns, nightsNow, SLEEPLESS, WEAKER } from './recovery.ts';
import { damagedSave, dropDamaged, emptyState, KEY, load, parseBackup, parseState, save, type SessionLog } from './store.ts';
import { many, noun, upTo } from './words.ts';

const big: Profile = {
  ...blankProfile(), weightKg: 120, level: 'beginner', goal: 'fatloss', days: 4, weekdays: defaultWeekdays(4),
  minutes: 75, dbMax: 30, kneeSensitive: true, noAxial: true, avoid: ['bench', 'skull_crusher'], job: 'desk',
};

test('every exercise has cues and a known pattern', () => {
  const ids = new Set<string>();
  for (const e of EXERCISES) {
    assert.ok(!ids.has(e.id), e.id);
    ids.add(e.id);
    assert.ok(e.cues.length >= 2, e.id);
    assert.ok(Object.keys(e.targets).length > 0, e.id);
  }
});

test('the split follows the days', () => {
  assert.equal(pickSplit(2, 'beginner').key, 'FB2');
  assert.equal(pickSplit(3, 'advanced').key, 'FB3');
  assert.equal(pickSplit(4, 'intermediate').key, 'UL4');
  assert.equal(pickSplit(5, 'intermediate').key, 'ULPPL');
  const six = pickSplit(6, 'advanced');
  assert.equal(six.templates[0], 'PULL1', 'pull goes first');
});

test('limits are respected: no bar on the back, sensitive knees, avoided exercises, missing equipment', () => {
  const prog = generate(big);
  const ids = prog.sessions.flatMap((s) => s.exercises.map((x) => x.exerciseId));
  for (const id of ids) {
    const e = exerciseById(id)!;
    assert.ok(!e.axial, `${id} loads the spine`);
    assert.ok(!e.kneeHeavy, `${id} is hard on the knees`);
    assert.ok(!big.avoid.includes(id));
  }
  assert.ok(ids.includes('leg_press'));
  assert.ok(ids.includes('chest_row'));
  const home = generate({ ...big, equipment: ['db', 'bench', 'bodyweight'] });
  for (const s of home.sessions) for (const x of s.exercises) assert.ok(usable(exerciseById(x.exerciseId)!, { ...big, equipment: ['db', 'bench', 'bodyweight'] }), x.exerciseId);
});

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];

test('every session fits the time and every exercise keeps 1–4 working sets', () => {
  for (const days of [2, 3, 4, 5, 6]) for (const minutes of [45, 60, 90]) for (const level of LEVELS) {
    const p = { ...blankProfile(), days, weekdays: defaultWeekdays(days), minutes, level };
    const prog = generate(p);
    for (const s of prog.sessions) {
      assert.ok(s.minutes <= minutes, `${days}d ${minutes}m ${level}: ${s.name} ${s.minutes} min`);
      assert.equal(s.minutes, sessionMinutes(s.exercises));
      for (const x of s.exercises) assert.ok(x.sets >= 1 && x.sets <= 4, `${x.exerciseId} ${x.sets}`);
    }
  }
});

test('every program holds the six basic movements (rung 2)', () => {
  for (const days of [2, 3, 4, 5, 6]) for (const minutes of [45, 60, 90]) for (const level of LEVELS) {
    const have = new Set(generate({ ...blankProfile(), days, weekdays: defaultWeekdays(days), minutes, level }).sessions.flatMap((s) => s.exercises.map((x) => exerciseById(x.exerciseId)?.pattern)));
    for (const m of ['squat', 'hinge', 'hPush', 'vPush', 'hPull', 'vPull'] as const) assert.ok(have.has(m), `${days} days, ${minutes} min, ${level}: no ${m}`);
  }
});

test('a swap holds only inside its own movement', () => {
  const p = blankProfile();
  const second = (swap: string) => generate(p, { 'UP2:1': swap }).sessions[2]?.exercises[1]?.exerciseId;
  assert.equal(second('db_press'), 'db_press');
  assert.equal(second('machine_press'), generate(p).sessions[2]?.exercises[1]?.exerciseId);
});

const MAIN: Muscle[] = ['chest', 'back', 'quads', 'hamstrings', 'sideDelts'];

test('weekly volume lands near Table 8.1 with time to spare', () => {
  const p: Profile = { ...blankProfile(), level: 'intermediate', days: 4, minutes: 90 };
  const prog = generate(p);
  for (const m of MAIN) {
    const v = prog.volume[m];
    assert.ok(v.sets >= v.target[0] - 1 && v.sets <= v.target[1] + 1, `${m}: ${v.sets} not in ${v.target}`);
  }
  for (const m of MUSCLES) assert.ok(prog.volume[m].sets >= 0);
});

test('short programs halve the volume, weak points get more', () => {
  const normal = volumeTargets({ level: 'intermediate', minutes: 60, weak: [] });
  assert.deepEqual(volumeTargets({ level: 'intermediate', minutes: 45, weak: [] }).quads, [5, 8]);
  assert.ok(volumeTargets({ level: 'intermediate', minutes: 60, weak: ['chest'] }).chest[1] > normal.chest[1]);
});

test('beginners get no intensity techniques; intermediates get some on isolation only', () => {
  assert.ok(generate(big).sessions.every((s) => s.exercises.every((x) => x.technique == null)));
  const mid = generate({ ...blankProfile(), level: 'intermediate' });
  const withT = mid.sessions.flatMap((s) => s.exercises).filter((x) => x.technique);
  assert.ok(withT.length > 0);
  assert.ok(withT.every((x) => x.role === 'isolation'));
});

test('prescriptions follow the roles (rungs 3, 7, 8)', () => {
  const lp = exerciseById('leg_press')!, lat = exerciseById('db_lateral')!;
  const p = prescribe(lp, 'primary', 'muscle', 'intermediate');
  assert.deepEqual([p.earlyRpe, p.lastRpe], [7, 8]);
  assert.deepEqual(p.rest, [3, 5]);
  const i = prescribe(lat, 'isolation', 'muscle', 'advanced');
  assert.deepEqual(i.reps, [12, 20]);
  assert.equal(i.lastRpe, 10);
  assert.deepEqual(prescribe(exerciseById('deadlift')!, 'primary', 'strength', 'advanced').reps, [3, 5]);
});

test('the block: first week eases in, the last one deloads', () => {
  assert.deepEqual(weekOf('2026-12-28', '2026-12-30', 6), { week: 1, block: 1, deload: false, label: 'Săptămâna de intrare' });
  const w6 = weekOf('2026-12-28', '2027-02-04', 6);
  assert.equal(w6.week, 6);
  assert.ok(w6.deload);
  assert.equal(weekOf('2026-12-28', '2027-02-08', 6).block, 2);
  const x = generate(big).sessions[0]!.exercises[0]!;
  const d = forWeek({ ...x, sets: 4 }, w6, 6);
  assert.equal(d.sets, 2);
  assert.equal(d.lastRpe, x.lastRpe - 2);
});

test('warm-up sets from the working weight', () => {
  assert.deepEqual(warmupSets(100, 3), [{ kg: 45, reps: '6–10' }, { kg: 65, reps: '4–6' }, { kg: 85, reps: '3–4' }]);
  assert.deepEqual(warmupSets(100, 0), []);
});

test('double progression, RPE overshoot and the dumbbell ceiling', () => {
  const lp = exerciseById('leg_press')!;
  const rx = prescribe(lp, 'primary', 'muscle', 'beginner');
  const up = suggestNext(lp, rx, [{ kg: 100, reps: 10, rpe: 8 }, { kg: 100, reps: 10, rpe: 8 }, { kg: 100, reps: 10, rpe: 8 }], 30);
  assert.equal(up.kg, 105);
  const same = suggestNext(lp, rx, [{ kg: 100, reps: 10, rpe: 8 }, { kg: 100, reps: 8, rpe: 8 }], 30);
  assert.equal(same.kg, 100);
  assert.equal(same.reps, '9+');
  const down = suggestNext(lp, rx, [{ kg: 100, reps: 8, rpe: 10 }], 30);
  assert.equal(down.kg, 95);
  const db = exerciseById('db_bench')!;
  const capped = suggestNext(db, prescribe(db, 'secondary', 'muscle', 'beginner'), [{ kg: 30, reps: 12, rpe: 8 }, { kg: 30, reps: 12, rpe: 8 }], 30);
  assert.equal(capped.kg, 30);
  assert.match(capped.note, /30 kg/);
  assert.equal(suggestNext(lp, rx, undefined, 30).kg, null);
});

const span = (lo: number, hi: number): [number, number] => [lo, hi];

test('other reps than last time: the weight comes from the estimated 1RM', () => {
  const lp = exerciseById('leg_press')!, row = exerciseById('db_row')!;
  const rx = (lo: number, hi: number) => ({ ...prescribe(lp, 'primary', 'muscle', 'intermediate'), reps: span(lo, hi), lastRpe: 8 });
  const sets = (kg: number, reps: number, rpe: number | null = 8) => [1, 2, 3].map(() => ({ kg, reps, rpe }));
  const lighter = suggestNext(lp, rx(8, 10), sets(100, 4), 30), heavier = suggestNext(lp, rx(3, 5), sets(100, 10), 30);
  assert.deepEqual([lighter.kg, lighter.reps], [90, '8–10']);
  assert.match(lighter.note, /4 repetări.*90 kg/);
  assert.equal(heavier.kg, 115);
  assert.equal(suggestNext(lp, rx(8, 10), sets(100, 7), 30).kg, 100, 'one rep short is still the same weight');
  assert.equal(suggestNext(row, rx(3, 5), sets(30, 10), 30).kg, 30, 'there is no heavier dumbbell');
  assert.equal(easeOff(lp, rx(8, 10), sets(100, 4), { weightKg: 120, dbMax: 30 }, 'x').kg, 80);
});

test('the same lift on two days with different reps: each day goes on from its own', () => {
  const log = (sessionId: string, date: string, kg: number, reps: number) => ({ sessionId, date, week: 1, block: 1, done: true, light: false, note: '', entries: [{ exerciseId: 'leg_press', sets: [{ kg, reps, rpe: 8 }] }] });
  const day = (id: string, reps: [number, number]) => { const s = generate(big).sessions[0]!; return { ...s, id, exercises: [{ ...s.exercises[0]!, exerciseId: 'leg_press', reps }] }; };
  const sessions = [day('A', [6, 8]), day('B', [3, 5])], x = { exerciseId: 'leg_press', reps: span(6, 8) };
  const logs = [log('A', '2027-01-05', 90, 7), log('B', '2027-01-08', 110, 4)];
  assert.equal(lastDone(x, logs, sessions, '2027-01-12')?.date, '2027-01-05');
  assert.equal(lastDone({ ...x, reps: [3, 5] }, logs, sessions, '2027-01-12')?.date, '2027-01-08');
  assert.equal(lastDone({ ...x, reps: [10, 12] }, logs, sessions, '2027-01-12')?.date, '2027-01-08', 'never done with these reps: the latest');
  assert.equal(lastDone(x, [log('A', '2026-11-05', 90, 7), log('B', '2027-01-08', 110, 4)], sessions, '2027-01-12')?.date, '2027-01-08', 'too long ago to count');
  assert.equal(lastDone(x, logs, sessions, '2027-01-05'), undefined);
});

test('the RPE of a set moves the weight of the next one', () => {
  const press = exerciseById('leg_press')!, curl = exerciseById('db_curl')!;
  assert.equal(correctSet(press, 100, 8, 7, 30), null, 'one point off is still on target');
  assert.equal(correctSet(press, 100, null, 7, 30), null);
  assert.equal(correctSet(press, 100, 9.5, 7.5, 30)?.kg, 90);
  assert.equal(correctSet(press, 100, 8.5, 7, 30)?.kg, 95);
  assert.equal(correctSet(press, 100, 6, 8, 30)?.kg, 110);
  const small = correctSet(curl, 10, 6, 9, 30);
  assert.equal(small?.kg, 10, 'the next dumbbell is 20% heavier: more reps instead');
  assert.match(small?.note ?? '', /repetări în plus/);
  assert.ok((correctSet(curl, 10, 10, 8, 30)?.kg ?? 0) < 10);
  assert.equal(correctSet(curl, 30, 6, 8, 30)?.kg, 30, 'the heaviest dumbbell at hand');
});

test('the assisted machine counts backwards: fewer kg of help is progress', () => {
  const pull = exerciseById('assisted_pull')!, free = exerciseById('pull_up')!, bench = exerciseById('bench')!;
  const rx = prescribe(pull, 'primary', 'muscle', 'beginner'), [lo, hi] = rx.reps;
  const sets = (kg: number, reps: number, rpe: number | null = null) => [1, 2, 3].map(() => ({ kg, reps, rpe }));
  assert.equal(suggestNext(pull, rx, sets(40, hi), 30).kg, 35);
  assert.equal(suggestNext(pull, rx, sets(40, lo, rx.lastRpe - 2), 30).kg, 35);
  assert.equal(suggestNext(pull, rx, sets(40, lo, 10), 30).kg, rx.lastRpe < 9 ? 45 : 40);
  assert.match(suggestNext(pull, rx, sets(5, hi), 30).note, /Pull-Up/);
  assert.equal(correctSet(pull, 40, 10, 8, 30)?.kg, 50, 'too hard: more help');
  assert.equal(correctSet(pull, 40, 6.5, 8, 30)?.kg, 35, 'too easy: less help');
  assert.equal(correctSet(free, 0, 10, 8, 30), null, 'nothing to take off the body');
  assert.equal(correctSet(free, 0, 6.5, 8, 30)?.kg, 2.5);
  assert.deepEqual([loadOf(pull, 40, 120), loadOf(free, 5, 100), loadOf(bench, 60, 120)], [80, 105, 60]);
  const log = [45, 40, 35, 30].map((kg) => ({ sets: sets(kg, 8) }));
  const lifted = log.map((h) => bestE1rm(h.sets.map((s) => ({ ...s, kg: loadOf(pull, s.kg, 120) }))));
  assert.deepEqual([...lifted].sort((a, b) => a - b), lifted, 'less help counts as more weight');
});

test('the two 1RM tests climb from the empty bar', () => {
  const t = maxTests(100);
  assert.deepEqual(t.amrap.map((s) => s.kg), [20, 50, 60, 75, 85, 90]);
  assert.deepEqual(t.single.map((s) => s.kg), [20, 50, 60, 75, 90, 97.5, 102.5]);
  assert.ok(maxTests(30).amrap.every((s) => s.kg >= 20));
});

test('weeks in use restart after a month away; an early deload runs to a Sunday', () => {
  assert.equal(weeksInUse(['2026-10-01', '2026-10-20', '2026-11-15', '2026-12-10'], '2026-12-24'), 12);
  assert.equal(weeksInUse(['2026-06-01', '2026-11-19', '2026-12-10'], '2026-12-24'), 5);
  assert.equal(weeksInUse(['2026-06-01'], '2026-12-24'), 0);
  assert.equal(weeksInUse([], '2026-12-24'), 0);
  assert.deepEqual(earlyDeload('2026-12-22'), { from: '2026-12-22', until: '2026-12-27' });
  assert.deepEqual(earlyDeload('2026-12-25'), { from: '2026-12-25', until: '2027-01-03' });
});

test('estimated 1RM and plateau', () => {
  assert.equal(e1rm(100, 5), 116.7);
  assert.equal(e1rm(100, 5, 8), 123.3);
  assert.equal(bestE1rm([{ kg: 100, reps: 5, rpe: null }, { kg: 90, reps: 10, rpe: null }]), 120);
  const h = (d: string, kg: number) => ({ date: d, sets: [{ kg, reps: 8, rpe: 8 }] });
  // one session a week, the last one on the 47th day
  const weeks = (list: number[]) => list.map((kg, i) => h(addDays('2027-01-01', i * 7), kg)), day = addDays('2027-01-01', 47);
  assert.ok(plateau(weeks([100, 100, 100, 100, 99, 100, 100]), day, 4));
  assert.ok(!plateau(weeks([100, 100, 100, 100, 101, 102, 103]), day, 4));
  assert.ok(!plateau(weeks([100, 100, 100, 100, 99, 100, 100]), day, 8), 'for the higher levels it is too early to tell');
  assert.ok(!plateau(weeks([100, 108, 100, 102, 104, 105, 106]), day, 4), 'one exceptional day is not the new normal');
  assert.ok(!plateau(weeks([100, 100, 100, 100]), day, 4), 'two sessions in four weeks say nothing');
});

test('a stalled lift: volume goes up only after consistency, recovery and effort', () => {
  const fine: StallFacts = { done: 15, planned: 16, sleep: 7.6, signs: 0, rpe: 8, target: 8 };
  assert.equal(stallCause(fine), 'volume');
  assert.equal(stallCause({ ...fine, done: 9, sleep: 5, rpe: 5 }), 'consistency');
  assert.equal(stallCause({ ...fine, sleep: 6.4, rpe: 5 }), 'recovery');
  assert.equal(stallCause({ ...fine, signs: 2 }), 'recovery');
  assert.equal(stallCause({ ...fine, rpe: 6.5 }), 'effort');
  assert.equal(stallCause({ ...fine, rpe: 7 }), 'volume', 'one point off is still on target');
  assert.equal(stallCause({ ...fine, sleep: null, rpe: null }), 'volume', 'nothing logged is not a no');
});

const log = (date: string, kg: number, reps = 8, more: Partial<SessionLog> = {}): SessionLog => ({
  sessionId: 'UP1', date, week: 1, block: 1, done: true, light: false, note: '', entries: [{ exerciseId: 'leg_press', sets: [1, 2, 3].map(() => ({ kg, reps, rpe: 8 })) }], ...more,
});

test('a deload is light on purpose: it stays out of the history, and the weight goes back to the last normal session', () => {
  const lp = exerciseById('leg_press')!, rx = prescribe(lp, 'primary', 'muscle', 'beginner');
  const logs = [log('2027-01-04', 100), log('2027-01-11', 105), log('2027-01-18', 95, 8, { light: true })];
  const h = historyOf(lp, logs, 120);
  assert.deepEqual(h.map((d) => d.date), ['2027-01-04', '2027-01-11']);
  assert.equal(historyOf(lp, logs, 120, '2027-01-04').length, 1);
  const me = { weightKg: 120, dbMax: 30 };
  assert.equal(easeOff(lp, rx, h[1]!.sets, me, 'Descărcare').kg, 95);
  const curl = exerciseById('db_curl')!, light = easeOff(curl, rx, [{ kg: 8, reps: 12, rpe: 8 }], me, 'x');
  assert.equal(light.kg, 8, 'one dumbbell less would take off a quarter: fewer reps instead');
  assert.match(light.note, /mai puțin/);
  assert.equal(easeOff(exerciseById('assisted_pull')!, rx, [{ kg: 40, reps: 8, rpe: 8 }], me, 'x').kg, 50, 'a deload on the assisted machine is more help');
  assert.equal(easeOff(exerciseById('pull_up')!, rx, [{ kg: 0, reps: 8, rpe: 8 }], me, 'x').kg, null);
  const fours = easeOff(lp, { ...rx, reps: [10, 12] }, [{ kg: 100, reps: 4, rpe: 8 }], me, 'Descărcare');
  assert.match(fours.note, /10% sub cele 85 kg/, 'far from these reps: a tenth off the estimate, not off last time');
  assert.equal(fours.kg, 75);
});

test('a record is a best against an earlier day, never the first time and never in a deload', () => {
  const first = log('2027-01-04', 100), better = log('2027-01-11', 105), same = log('2027-01-18', 105), light = log('2027-01-25', 140, 8, { light: true });
  const all = [first, better, same, light], found = (l: SessionLog) => recordsIn(l, all, 120).map((r) => [r.e.id, r.max]);
  assert.deepEqual(found(first), []);
  assert.deepEqual(found(better), [['leg_press', e1rm(105, 8, 8)]]);
  assert.deepEqual(found(same), []);
  assert.deepEqual(found(light), []);
});

test('the log shows two deload signs by itself', () => {
  const h = (list: number[]) => list.map((kg, i) => ({ date: `2027-01-0${i + 1}`, sets: [{ kg, reps: 8, rpe: 8 }] }));
  assert.ok(falling(h([100, 100, 94, 92])));
  assert.ok(!falling(h([100, 100, 94, 98])), 'one poor day is not a trend');
  assert.ok(!falling(h([100, 94, 92])));
  const nights = (v: number, from = 4) => Object.fromEntries([0, 1, 2].map((i) => [`2027-01-0${from + i}`, v]));
  assert.equal(nightsNow(nights(5), '2027-01-07'), 5);
  assert.equal(nightsNow(nights(5), '2027-01-20'), null, 'old nights say nothing about today');
  const weak = h([100, 100, 94, 92]), fine = h([100, 100, 102, 104]);
  assert.deepEqual(measuredSigns([weak, weak], nights(5), '2027-01-07'), [WEAKER, SLEEPLESS]);
  assert.deepEqual(measuredSigns([weak, fine], nights(6.5), '2027-01-07'), []);
});

test('a backup is parsed field by field, and what the app no longer keeps is dropped', () => {
  const s = parseState({ profile: { ...big, goal: 'recomp', heightCm: 185, weak: ['chest', 'nope'] }, weights: { '2027-01-08': 117.4, '2027-01-01': 120 }, cardio: { '2027-01-01': 40, bad: 'x' }, logs: { a: { sessionId: 'UP1', entries: [{ exerciseId: 'leg_press', sets: [{ kg: 100, reps: 8 }] }] } } });
  assert.equal(s.profile?.goal, 'muscle');
  assert.ok(!('heightCm' in (s.profile ?? {})) && !('weights' in s));
  assert.equal(s.profile?.weightKg, 117.4, 'the last weigh-in of an older save');
  assert.deepEqual(s.profile?.weak, []);
  assert.deepEqual(s.cardio, { '2027-01-01': 40 });
  assert.equal(s.logs['a']?.entries[0]?.sets[0]?.rpe, null);
  assert.equal(s.logs['a']?.light, false);
  assert.deepEqual(s.auto, { program: true, food: '', sets: {}, block: '', since: '', asks: [], changes: [] });
  assert.deepEqual([parseState({ auto: { food: 'cut' } }).auto.food, parseState({ auto: { food: 'x' } }).auto.food], ['cut', '']);
  assert.equal(parseState({ book: { n: 7 } }).auto.program, false, 'an older save that follows a program picked it by hand');
  assert.deepEqual(parseState({ auto: { program: true, sets: { a: { by: 1, until: '' }, b: { by: 'x' } }, asks: [{ from: '2027-01-04', n: 3 }, { from: '2027-01-11', n: 90 }, 4], changes: [{ id: '1', date: '2027-01-01', kind: 'sets' }, { id: '2', date: '2027-01-01', kind: 'zz' }] } }).auto,
    { program: true, food: '', sets: { a: { by: 1, until: '' } }, block: '', since: '', asks: [{ from: '2027-01-04', n: 3 }], changes: [{ id: '1', date: '2027-01-01', kind: 'sets', slot: '', text: '', why: '', before: '', after: '', undone: false }] });
  assert.equal(parseState({ auto: { changes: [{ id: '1', date: '2026-12-23', kind: 'program', text: 'Programul 15 din carte: sus / jos + împins / tras / picioare, 5 zile' }] } }).auto.changes[0]?.text, 'Programul 15 din carte: Upper/Lower + Push/Pull/Legs, 5 zile');
  assert.equal(s.profile?.why, '');
  assert.equal(s.early, null);
  assert.deepEqual(parseState({ early: { from: '2026-12-22', until: '2026-12-27', start: '2026-11-30' } }).early, { from: '2026-12-22', until: '2026-12-27', start: '2026-11-30' });
  assert.throws(() => parseState('x'));
});

const lift = (id: string) => { const e = exerciseById(id); assert.ok(e, id); return e; };
const threeSets = (kg: number, reps: number, rpe: number | null = 8) => [1, 2, 3].map(() => ({ kg, reps, rpe }));
const eightToTen = { sets: 3, reps: [8, 10] as [number, number], earlyRpe: 8, lastRpe: 8, rest: [2, 3] as [number, number], warmups: 2 };

test('a weight that was too much comes down by steps that exist, never under the empty bar', () => {
  const after = (id: string, kg: number, reps = 8) => suggestNext(lift(id), eightToTen, threeSets(kg, reps, 10), 30);
  assert.equal(after('bench', 60).kg, 55);
  assert.match(after('bench', 60).note, /cobori la 55 kg/);
  assert.equal(after('bench', 20).kg, 20, 'the empty bar is the least there is');
  assert.match(after('bench', 20).note, /rămâi la 20 kg și oprește-te cu o repetare mai devreme/);
  assert.equal(after('cable_lateral', 5).kg, 5, 'one step would take off a quarter');
  assert.equal(after('pull_up', 5).kg, 2.5);
  assert.deepEqual([after('pull_up', 2.5).kg, /renunți la greutatea în plus/.test(after('pull_up', 2.5).note)], [0, true]);
  for (const e of EXERCISES) for (const kg of [0, 1.25, 2.5, 5, 7.5, 10, 20, 22.5, 60, 100]) {
    const s = suggestNext(e, eightToTen, threeSets(kg, 8, 10), 30);
    assert.ok(s.kg == null || s.kg >= 0, `${e.id} ${kg}: ${s.kg}`);
    if (!e.assisted) assert.ok((s.kg ?? 0) <= kg, `${e.id} ${kg}: ${s.kg}`);
  }
});

test('what the note adds is what the bar gets', () => {
  const up = suggestNext(lift('bench'), eightToTen, threeSets(61, 10), 30);
  assert.equal(up.kg, 62.5);
  assert.match(up.note, /\+1,5 kg/);
  assert.match(suggestNext(lift('cable_lateral'), eightToTen, threeSets(10, 10), 30).note, /\+1,25 kg/);
});

test('a held position is counted in seconds', () => {
  const plank = lift('plank'), rx = { ...eightToTen, reps: [30, 60] as [number, number] };
  assert.match(suggestNext(plank, rx, undefined, 30).note, /ține poziția/);
  assert.match(suggestNext(plank, rx, threeSets(0, 60), 30).note, /60 de secunde/);
  assert.match(suggestNext(plank, rx, threeSets(0, 40), 30).note, /40 de secunde/);
  assert.match(suggestNext(plank, rx, threeSets(0, 40, 10), 30).note, /câteva secunde mai devreme/);
});

test('warm-ups climb: no step under the bar, none twice, none as heavy as the work', () => {
  const kg = (work: number, count: number, step?: number, least?: number) => warmupSets(work, count, step, least).map((x) => x.kg);
  assert.deepEqual(kg(40, 3, 2.5, 20), [20, 25, 35]);
  assert.deepEqual(kg(25, 4, 2.5, 20), [20, 22.5]);
  assert.deepEqual(kg(20, 3, 2.5, 20), []);
  assert.deepEqual(kg(5, 3, 1.25), [2.5, 3.75]);
  assert.deepEqual(kg(0, 3), []);
  for (let work = 1.25; work <= 200; work += 1.25) for (const count of [1, 2, 3, 4]) for (const least of [0, 20]) {
    const ramp = kg(work, count, 1.25, least);
    assert.ok(ramp.every((x, i) => x > 0 && x < work && (i === 0 || x > (ramp[i - 1] ?? 0))), `${work} ${count} ${least}: ${ramp.join()}`);
  }
});

test('the halves of a superset stay together, with seconds between them', () => {
  let pairs = 0;
  for (const level of LEVELS) for (const days of [2, 3, 4, 5, 6]) for (const minutes of [30, 45, 60]) {
    for (const s of generate({ ...blankProfile(), days, weekdays: defaultWeekdays(days), minutes, level }).sessions) {
      const by = new Map<string, number>();
      for (const x of s.exercises) if (x.superset) { by.set(x.superset, (by.get(x.superset) ?? 0) + 1); assert.deepEqual(restOf(x), { value: '30–60', unit: 's' }); }
      for (const [name, n] of by) assert.equal(n, 2, `${s.name} ${name}`);
      pairs += by.size;
    }
  }
  assert.ok(pairs > 0);
});

test('no session has the same exercise twice, whatever was swapped before the answers changed', () => {
  const p = { ...blankProfile(), days: 6, weekdays: defaultWeekdays(6), minutes: 90 };
  const legs = (q: Profile, swaps: Record<string, string>) => generate(q, swaps).sessions.find((s) => s.id === 'LEGS2')?.exercises ?? [];
  const [hinge, , glute] = legs(p, {});
  assert.ok(hinge && glute);
  // the glute slot was swapped to the dumbbell deadlift; then the bar went away and the hinge slot would take the same one
  const swaps = { [glute.slotKey]: 'db_rdl' }, home: Profile = { ...p, equipment: ['db', 'bench'] };
  assert.equal(legs(home, {})[0]?.exerciseId, 'db_rdl');
  const now = legs(home, swaps), ids = now.map((x) => x.exerciseId);
  assert.equal(new Set(ids).size, ids.length, ids.join());
  assert.equal(now.find((x) => x.slotKey === glute.slotKey)?.exerciseId, 'db_rdl', 'the choice of the user stands');
  for (const s of generate(home, swaps).sessions) for (const x of s.exercises) assert.ok(!x.subs.some((id) => s.exercises.some((y) => y.exerciseId === id)), `${s.id} ${x.exerciseId}: ${x.subs.join()}`);
});

test('a day nothing can be done for is left out, and the program says what is missing', () => {
  const bare = generate({ ...blankProfile(), days: 6, weekdays: defaultWeekdays(6), equipment: ['bench'] });
  assert.ok(bare.sessions.length > 0 && bare.sessions.every((s) => s.exercises.length > 0));
  assert.match(bare.notes[0] ?? '', /nu are exerciții pentru: spate/);
  assert.ok(!generate(blankProfile()).notes.some((n) => n.includes('nu are exerciții')));
});

test('Romanian counts: 19 serii, 20 de serii, 101 serii', () => {
  assert.deepEqual([0, 1, 2, 19, 20, 21, 100, 101, 119, 120].map((n) => many(n, 'serie', 'serii')), ['0 serii', '1 serie', '2 serii', '19 serii', '20 de serii', '21 de serii', '100 de serii', '101 serii', '119 serii', '120 de serii']);
  assert.deepEqual([1, 7, 40].map((n) => noun(n, 'minut', 'minute')), ['minut', 'minute', 'de minute']);
  assert.deepEqual(['8–10', '45–82', '12+', '30+', '20'].map((t) => upTo(t, 'repetări')), ['8–10 repetări', '45–82 de repetări', '12+ repetări', '30+ de repetări', '20 de repetări']);
});

test('only a RUNG backup is taken: another file would wipe the log', () => {
  const mine = { ...emptyState(), profile: blankProfile(), start: '2027-01-04', sleep: { '2027-01-05': 7 } };
  assert.deepEqual(parseBackup(JSON.stringify(mine)).sleep, { '2027-01-05': 7 });
  for (const other of ['', '{', 'null', '[]', '{}', JSON.stringify({ v: 2, profile: {}, days: {}, weights: { '2027-01-05': 80 } })]) assert.throws(() => parseBackup(other), /copie de rezervă RUNG/, other);
});

test('a save that cannot be read is put aside, and a full phone is told apart from a saved one', () => {
  const box = new Map<string, string>();
  let room = true;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => box.get(k) ?? null, removeItem: (k: string) => { box.delete(k); },
      setItem: (k: string, v: string) => { if (!room) throw new Error('QuotaExceededError'); box.set(k, v); },
    },
  });
  assert.deepEqual([load(), damagedSave()], [emptyState(), '']);
  box.set(KEY, '{"v":1,"logs":');
  assert.deepEqual([load(), damagedSave()], [emptyState(), '{"v":1,"logs":']);
  assert.equal(save(emptyState()), true);
  assert.deepEqual([load(), damagedSave()], [emptyState(), '{"v":1,"logs":'], 'the next save does not touch what was put aside');
  dropDamaged();
  assert.equal(damagedSave(), '');
  room = false;
  assert.equal(save(emptyState()), false);
});
