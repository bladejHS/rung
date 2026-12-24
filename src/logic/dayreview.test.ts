import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exerciseById } from '../data/exercises.ts';
import { addDays } from './dates.ts';
import { reviewDay, type DayFacts, type DayReview, type Say } from './dayreview.ts';
import { forWeek, generate, weekOf } from './generator.ts';
import { nextTime } from './nexttime.ts';
import { blankProfile, defaultWeekdays, type Profile } from './profile.ts';
import { lastDone, type SetLog } from './progress.ts';
import type { SessionLog } from './store.ts';

const START = '2027-01-04'; // a Monday
const user: Profile = { ...blankProfile(), weightKg: 80, level: 'intermediate', days: 4, weekdays: defaultWeekdays(4), minutes: 75 };
const prog = generate(user);
const [upper, lower] = prog.sessions;
assert.ok(upper && lower);

type Edit = (id: string, sets: SetLog[]) => SetLog[];
/** A session of the program on a day of the block, each set at the bottom of its range and at the effort asked for. */
function log(s: typeof upper, date: string, kg: number, extra = 0, edit: Edit = (_, sets) => sets, light = false): SessionLog {
  const w = weekOf(START, date, prog.blockWeeks);
  const entries = s.exercises.map((usual) => {
    const x = forWeek(usual, { ...w, deload: light }, prog.blockWeeks);
    const sets = Array.from({ length: x.sets }, (_, i): SetLog => ({ kg, reps: x.reps[0] + extra, rpe: i === x.sets - 1 ? x.lastRpe : x.earlyRpe }));
    return { exerciseId: x.exerciseId, sets: edit(x.exerciseId, sets) };
  });
  return { sessionId: s.id, date, week: w.week, block: w.block, entries, done: true, light, note: '' };
}

const MONDAY = addDays(START, 14), BEFORE = addDays(START, 7), AGAIN = addDays(START, 21);
function facts(logs: SessionLog[], more: Partial<DayFacts> = {}): DayFacts {
  const date = more.date ?? MONDAY, w = weekOf(START, AGAIN, prog.blockWeeks);
  const worked = logs.filter((l) => l.date === date).map((l) => {
    const own = prog.sessions.find((s) => s.id === l.sessionId);
    return { name: own?.name ?? 'antrenament', plan: own?.exercises ?? [], log: l, moved: false, again: { date: AGAIN, week: w.week, deload: false } };
  });
  return { date, over: false, profile: user, sessions: prog.sessions, blockWeeks: prog.blockWeeks, logs, worked, missed: null, ahead: { name: lower.name, date: addDays(date, 1) }, week: { done: 1, planned: 4 }, cardio: null, rides: { times: 2, minutes: 30 }, sleep: 8, signs: [], easing: false, ...more };
}
const ids = (list: Say[]) => list.map((s) => s.id);
const find = (r: DayReview, id: string): Say => { const s = [...r.held, ...r.gave, ...r.next].find((x) => x.id === id); assert.ok(s, `${id} in ${[...ids(r.held), ...ids(r.gave), ...ids(r.next)].join()}`); return s; };

test('more reps everywhere is a good day: records, gains and sets at the effort asked for, nothing to repair', () => {
  const r = reviewDay(facts([log(upper, BEFORE, 50), log(upper, MONDAY, 50, 1)]));
  assert.equal(r.title, 'O zi bună la Upper 1');
  assert.deepEqual(ids(r.held), ['record', 'gains', 'sets']);
  assert.deepEqual(r.gave, []);
  assert.match(find(r, 'gains').fact, /^Ai urcat la toate cele 7 exerciții: Bench Press cu 3 repetări/);
  assert.match(find(r, 'sets').fact, /^Toate cele 21 de serii, la efortul cerut$/);
  assert.deepEqual(ids(r.next), ['numbers', 'ahead']);
  assert.equal(find(r, 'ahead').fact, 'Mâine: Lower 1');
});

test('a first session has nothing to be compared with', () => {
  const r = reviewDay(facts([log(upper, MONDAY, 50)]));
  assert.equal(r.title, 'Primul Upper 1 e în jurnal');
  assert.deepEqual(ids(r.held), ['sets', 'slept']);
  const full = reviewDay(facts([log(upper, MONDAY, 50, 0, (id, sets) => (id === 'bench' ? sets.map((s) => ({ ...s, reps: 8 })) : sets))]));
  assert.equal(find(full, 'top').fact, 'Ai prins tot intervalul la Bench Press');
});

test('as many exercises up as down is neither a good day nor a poor one', () => {
  const mixed: Edit = (id, sets) => sets.map((s) => ({ ...s, reps: s.reps + (['bench', 'barbell_row', 'cable_lateral'].includes(id) ? 1 : ['pulldown', 'cable_fly', 'pressdown'].includes(id) ? -1 : 0) }));
  const r = reviewDay(facts([log(upper, BEFORE, 50, 1), log(upper, MONDAY, 50, 1, mixed)]));
  assert.equal(r.title, 'Upper 1, cu un pas în sus');
  assert.ok(ids(r.held).includes('gains') && !ids(r.gave).includes('less'));
});

test('the numbers promised are the ones the session shows when it comes back', () => {
  const logs = [log(upper, BEFORE, 50), log(upper, MONDAY, 50, 1, (id, sets) => (id === 'bench' ? sets.map((s) => ({ ...s, reps: 8 })) : sets))];
  const rows = find(reviewDay(facts(logs)), 'numbers').rows;
  assert.ok(rows && rows.length === 3);
  const w = weekOf(START, AGAIN, prog.blockWeeks);
  for (const [name, value] of rows) {
    const usual = upper.exercises.find((x) => exerciseById(x.exerciseId)?.name === name), e = exerciseById(usual?.exerciseId ?? '');
    assert.ok(usual && e, name);
    const x = forWeek(usual, w, prog.blockWeeks), s = nextTime(e, x, usual, lastDone(x, logs, prog.sessions, AGAIN), AGAIN, w.deload, user);
    assert.equal(value, `${String(s.kg).replace('.', ',')} kg × ${s.reps}`);
  }
  assert.deepEqual(rows[0], ['Bench Press', '52,5 kg × 6–8'], 'the weight that changes comes first');
});

test('a last set far over its target is too hard: said, and the weight comes down', () => {
  const heavy: Edit = (id, sets) => (id === 'barbell_row' ? sets.map((s, i) => ({ ...s, rpe: i === sets.length - 1 ? 10 : s.rpe })) : sets);
  const plan = upper.exercises.map((x) => (x.exerciseId === 'barbell_row' ? { ...x, lastRpe: 8 } : x));
  const f = facts([log(upper, BEFORE, 50), log(upper, MONDAY, 50, 0, heavy)]);
  const r = reviewDay({ ...f, worked: f.worked.map((w) => ({ ...w, plan })) });
  assert.match(find(r, 'hard').fact, /^Prea greu la /);
  assert.match(find(r, 'hard').rule, /RPE 10, cu ținta 8/);
  assert.match(find(r, 'numbers').rule, /prea greu, cobori puțin/);
  assert.ok(find(r, 'numbers').rows?.some(([, v]) => v.startsWith('47,5 kg') || v.startsWith('46')));
});

test('sets that stay under the range are too heavy as well, whatever their effort', () => {
  const short: Edit = (id, sets) => (id === 'barbell_row' ? sets.map((s) => ({ ...s, reps: 5 })) : sets);
  const r = reviewDay(facts([log(upper, BEFORE, 50), log(upper, MONDAY, 50, 0, short)]));
  assert.equal(find(r, 'hard').fact, 'Prea greu la Barbell Row');
  assert.match(find(r, 'hard').rule, /^Au ieșit 5 repetări, cu ținta 8–10\./);
  assert.equal(find(r, 'numbers').rows?.[0]?.[0], 'Barbell Row');
});

test('a last set far under its target is too easy, except in a deload', () => {
  const lazy: Edit = (id, sets) => (id === 'pulldown' ? sets.map((s) => ({ ...s, rpe: 6 })) : sets);
  assert.match(find(reviewDay(facts([log(upper, BEFORE, 50), log(upper, MONDAY, 50, 0, lazy)])), 'easy').fact, /^Prea ușor la Lat Pulldown$/);
  assert.ok(!ids(reviewDay(facts([log(upper, BEFORE, 50), log(upper, MONDAY, 45, 0, lazy, true)])).gave).includes('easy'));
});

test('fewer reps on most exercises is a poor day, not a step back', () => {
  const r = reviewDay(facts([log(upper, BEFORE, 50, 2), log(upper, MONDAY, 50)]));
  assert.equal(r.title, 'O zi mai slabă la Upper 1');
  assert.equal(find(r, 'less').fact, 'Sub data trecută la toate cele 7 exerciții');
  assert.equal(find(r, 'less').from[0], 7);
  const night = reviewDay(facts([log(upper, BEFORE, 50, 2), log(upper, MONDAY, 50)], { sleep: 5 }));
  assert.match(find(night, 'less').rule, /^Ai dormit 5 ore/);
  assert.ok(!ids(night.gave).includes('short'), 'the short night is told once, as the reason');
});

test('a weight the app itself had lowered is no step back', () => {
  const over: Edit = (_, sets) => sets.map((s) => ({ ...s, rpe: 10 })), plan = upper.exercises.map((x) => ({ ...x, lastRpe: 8 }));
  const f = facts([log(upper, BEFORE, 60, 0, over), log(upper, MONDAY, 55)]);
  const r = reviewDay({ ...f, worked: f.worked.map((w) => ({ ...w, plan })) });
  assert.ok(!ids(r.gave).includes('less'), r.gave.map((s) => s.fact).join());
});

test('a deload is kept light, and its weights are compared with nothing', () => {
  const r = reviewDay(facts([log(upper, BEFORE, 50), log(upper, MONDAY, 45, 0, undefined, true)]));
  assert.equal(r.title, 'Upper 1, în descărcare');
  assert.ok(ids(r.held).includes('light'));
  assert.deepEqual(r.gave, []);
  assert.match(find(r, 'numbers').rule, /^Descărcarea nu se pune la socoteală/);
  const heavy = reviewDay(facts([log(upper, MONDAY, 45, 0, (_, sets) => sets.map((s) => ({ ...s, rpe: 10 })), true)]));
  assert.match(find(heavy, 'hard').fact, /^Prea greu pentru o descărcare/);
  assert.ok(!ids(heavy.held).includes('light'));
});

test('sets left undone, and sets nobody rated', () => {
  const short = log(upper, MONDAY, 50);
  short.entries = short.entries.slice(0, 2);
  const r = reviewDay(facts([short]));
  assert.equal(r.title, 'Upper 1, neterminat');
  assert.equal(find(r, 'undone').fact, 'Au rămas 15 din 21 de serii');
  assert.equal(find(r, 'some').fact, '6 serii făcute', 'what was done still counts');
  const silent = reviewDay(facts([log(upper, MONDAY, 50, 0, (_, sets) => sets.map((s) => ({ ...s, rpe: null })))]));
  assert.equal(find(silent, 'unrated').fact, '21 din 21 de serii fără RPE');
  assert.ok(ids(silent.next).includes('rate'));
  assert.equal(find(silent, 'sets').from[0], 3, 'the effort is not praised when it is not known');
});

test('a session not done moves by itself, in words that fit the hour', () => {
  const missed = { name: upper.name, to: addDays(MONDAY, 1) };
  const evening = reviewDay(facts([], { missed, ahead: { name: upper.name, date: missed.to } }));
  assert.equal(evening.title, 'Upper 1 încă așteaptă');
  assert.equal(find(evening, 'sofar').fact, 'Un antrenament din 4 făcut săptămâna asta');
  assert.equal(find(evening, 'move').fact, 'Dacă nu mai ajungi azi, Upper 1 se mută singur pe mâine');
  assert.ok(!ids(evening.next).includes('ahead'), 'the same session is not announced twice');
  assert.ok(!ids(evening.held).includes('rest'), 'a missed session is no day off');
  const after = reviewDay(facts([], { missed, over: true }));
  assert.equal(find(after, 'missed').fact, 'Upper 1 a rămas nefăcut');
  assert.equal(find(after, 'move').fact, 'Upper 1 s-a mutat pe marți');
  assert.equal(find(reviewDay(facts([], { missed: { ...missed, to: '' }, over: true })), 'move').fact, 'Upper 1 nu mai încape săptămâna asta');
});

test('a day off is told by what it is for: rest, cardio, sleep', () => {
  const r = reviewDay(facts([], { cardio: { minutes: 30, done: true }, sleep: 5.5 }));
  assert.equal(r.title, 'Zi liberă, cu cardio');
  assert.deepEqual(ids(r.held), ['cardio', 'rest']);
  assert.deepEqual(ids(r.gave), ['short']);
  assert.equal(find(r, 'bed').fact, 'În pat cu o oră și jumătate mai devreme');
  assert.equal(find(reviewDay(facts([], { cardio: { minutes: 30, done: false } })), 'ride').fact, 'Mai ai 30 de minute de cardio azi');
  assert.ok(ids(reviewDay(facts([], { cardio: { minutes: 30, done: false }, over: true })).gave).includes('cardio'));
});

test('one sign of fatigue is watched, two are answered by the lighter week already set', () => {
  const watch = (rides: DayFacts['rides']) => find(reviewDay(facts([], { signs: [2], rides })), 'ease').fact;
  assert.equal(watch({ times: 0, minutes: 0 }), 'Fără alt cardio până duminică');
  assert.equal(watch({ times: 1, minutes: 30 }), 'O singură ședință de cardio până duminică, de 30 de minute');
  assert.equal(watch({ times: 2, minutes: 30 }), 'Două ședințe de cardio până duminică, de câte 30 de minute');
  const two = reviewDay(facts([], { signs: [2, 5], easing: true, sleep: 5 }));
  assert.ok(!ids(two.gave).includes('short'), 'the sign already says it');
  assert.match(find(two, 'bed').rule, /^Ai dormit 5 ore\./);
  assert.match(find(two, 'signs').fact, /^Două semne de oboseală/);
  assert.equal(find(two, 'ease').fact, 'Urmează zile mai ușoare');
});

test('at most three things in each part, in plain words, and food stays in NUTRIX', () => {
  const messy: Edit = (id, sets) => (id === 'bench' ? sets.map((s) => ({ ...s, rpe: 10 })) : id === 'pulldown' ? sets.map((s) => ({ ...s, rpe: 5 })) : sets.slice(0, 1).map((s) => ({ ...s, reps: s.reps - 1, rpe: null })));
  const days = [
    facts([log(upper, BEFORE, 50), log(upper, MONDAY, 50, 1)], { cardio: { minutes: 45, done: true }, week: { done: 4, planned: 4 } }),
    facts([log(upper, BEFORE, 50), log(upper, MONDAY, 50, 0, messy)], { sleep: 5, signs: [0, 4], cardio: { minutes: 45, done: false } }),
    facts([], { missed: { name: 'Lower 2', to: '' }, sleep: null, over: true, cardio: { minutes: 45, done: false } }),
    facts([], { sleep: null }),
  ];
  for (const f of days) {
    const r = reviewDay(f);
    for (const part of [r.held, r.gave, r.next]) {
      assert.ok(part.length <= 3);
      assert.equal(new Set(ids(part)).size, part.length);
      for (const s of part) {
        assert.doesNotMatch(`${r.title} ${s.fact} ${s.rule}`, /[·→!]|undefined|NaN|calori|protein|mânc|aliment|carbohidr/i);
        assert.match(s.rule, /\.$/);
        assert.doesNotMatch(s.fact, /\.$/);
        assert.match(s.from[2], /^\d+-\d+$/);
      }
    }
    assert.ok(r.next.length > 0, r.title);
  }
});
