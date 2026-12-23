import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, exerciseById, MUSCLES, type Muscle } from '../data/exercises.ts';
import { forWeek, generate, pickSplit, prescribe, sessionMinutes, usable, volumeTargets, warmupSets, weekOf } from './generator.ts';
import { blankProfile, defaultWeekdays, type Level, type Profile } from './profile.ts';
import { bestE1rm, correctSet, e1rm, maxTests, plateau, suggestNext, weeksInUse } from './progress.ts';
import { earlyDeload, scenario, weeklyAverages, weeklyRate } from './body.ts';
import { fiber, maintenance, protein, targets } from './nutrition.ts';
import { parseState } from './store.ts';

const big: Profile = {
  ...blankProfile(), sex: 'm', age: 23, heightCm: 200, weightKg: 134, bf: 32, level: 'beginner', goal: 'fatloss', days: 4, weekdays: defaultWeekdays(4),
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
  assert.ok(plateau([h('2027-01-01', 100), h('2027-01-08', 100), h('2027-01-15', 100), h('2027-01-22', 99)]));
  assert.ok(!plateau([h('2027-01-01', 100), h('2027-01-08', 100), h('2027-01-15', 102), h('2027-01-22', 99)]));
});

test('weekly averages, rate and the scenarios of Table 3.4', () => {
  const w = weeklyAverages({ '2027-01-04': 134, '2027-01-06': 133.6, '2027-01-11': 133, '2027-01-13': 132.6, '2027-01-18': 132 });
  assert.equal(w.length, 2, 'a week with one weigh-in is left out');
  assert.equal(weeklyRate(w), -0.75);
  assert.equal(scenario(-0.7, 2, -2)?.n, 2);
  assert.equal(scenario(-1.4, -5, -1)?.n, 5);
  assert.equal(scenario(0.1, 4, -0.5)?.n, 3);
  assert.equal(scenario(0.8, 3, 2)?.n, 4);
  assert.equal(scenario(0.3, 3, null)?.n, 1);
  assert.equal(scenario(null, 3, null), null);
});

test('nutrition from chapter 14', () => {
  assert.equal(maintenance(big), Math.round((10 * 134 + 6.25 * 200 - 5 * 23 + 5) * 1.35));
  const pr = protein(big);
  assert.equal(pr.onKg, 107.2, 'high body fat: protein on the weight at 15% with the same lean mass');
  assert.equal(pr.g, 235);
  assert.equal(protein({ ...big, goalKg: 110 }).onKg, 110);
  const t = targets(big);
  assert.equal(t.kcal, Math.round(maintenance(big) * 0.8), 'a 1% rate at 134 kg asks for more than 20%: held at 20%');
  const slow = targets({ ...big, slow: true });
  assert.equal(slow.maintenance, 2976);
  assert.equal(slow.kcal, 2381, 'the same number NUTRIX gives');
  assert.ok(Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal) < 10);
  assert.deepEqual(fiber(250), [30, 40]);
});

test('a backup is parsed field by field', () => {
  const s = parseState({ profile: { ...big, sex: 'x', weak: ['chest', 'nope'] }, weights: { '2027-01-01': 134, bad: 'x' }, logs: { a: { sessionId: 'UP1', entries: [{ exerciseId: 'leg_press', sets: [{ kg: 100, reps: 8 }] }] } } });
  assert.equal(s.profile?.sex, 'm');
  assert.deepEqual(s.profile?.weak, []);
  assert.deepEqual(s.weights, { '2027-01-01': 134 });
  assert.equal(s.logs['a']?.entries[0]?.sets[0]?.rpe, null);
  assert.equal(s.profile?.why, '');
  assert.equal(s.early, null);
  assert.deepEqual(parseState({ early: { from: '2026-12-22', until: '2026-12-27', start: '2026-11-30' } }).early, { from: '2026-12-22', until: '2026-12-27', start: '2026-11-30' });
  assert.throws(() => parseState('x'));
});
