import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exerciseById, type Exercise } from '../data/exercises.ts';
import { addDays } from '../logic/dates.ts';
import type { SetLog } from '../logic/progress.ts';
import type { SessionLog } from '../logic/store.ts';
import { AT, bounce, cameraAt, chargeAt, DRAWN, factsFrom, flash, NAME, openAt, REST, rungsAt, stageFor, worldAt, type Mark } from './film.ts';

const TODAY = '2027-03-01', BODY = 80;
const lifts = ['bench', 'pull_up', 'plank'].flatMap((id): Exercise[] => { const e = exerciseById(id); return e ? [e] : []; });
assert.equal(lifts.length, 3);

const of = (kg: number, reps: number, times = 1): SetLog[] => Array.from({ length: times }, () => ({ kg, reps, rpe: 10 }));
function session(daysAgo: number, entries: Record<string, SetLog[]>, light = false): SessionLog {
  return { sessionId: 'a', date: addDays(TODAY, -daysAgo), week: 1, block: 1, entries: Object.entries(entries).map(([exerciseId, sets]) => ({ exerciseId, sets })), done: true, light, note: '' };
}
const facts = (...logs: SessionLog[]) => factsFrom(logs, lifts, BODY, TODAY);
const steps = (from: number, to: number, by = 0.01) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);

test('with an empty log the callouts keep only their words, and the line is the one of the picture', () => {
  assert.deepEqual(facts(), { sets: null, reps: null, volume: null, max: null, line: DRAWN });
  assert.deepEqual(facts(session(2, { bench: of(50, 0, 3) })), facts());
});

test('the numbers are those of the last seven days', () => {
  const f = facts(session(7, { bench: of(200, 9, 9) }), session(6, { bench: of(60, 10, 3) }), session(0, { bench: of(70, 5, 2) }), session(-1, { bench: of(300, 9) }));
  assert.equal(f.sets, 5);
  assert.equal(f.reps, 40);
  assert.equal(f.volume, 3 * 600 + 2 * 350);
});

test('after a break they are those of the last week with training', () => {
  const f = facts(session(40, { bench: of(60, 10) }), session(30, { bench: of(60, 10, 2) }), session(25, { bench: of(60, 10, 3) }));
  assert.equal(f.sets, 5);
});

test('a pull-up counts with the body, a plank only as a set, and neither gives the maximum', () => {
  const body = exerciseById('pull_up')?.body ?? 0, f = facts(session(1, { pull_up: of(10, 5), plank: of(0, 60) }));
  assert.ok(body > 0);
  assert.equal(f.sets, 2);
  assert.equal(f.reps, 5);
  assert.equal(f.volume, 5 * (BODY * body + 10));
  assert.equal(f.max, null);
});

test('the maximum is the best ever, and the line never falls', () => {
  const days = [60, 64, 62, 70, 68, 72].map((kg, i) => session(60 - i * 7, { bench: of(kg, 6) }));
  const f = facts(...days, session(3, { bench: of(40, 6) }, true));
  assert.equal(f.max, 86.4);
  assert.equal(f.line.length, 6);
  f.line.forEach((p, i) => { const before = f.line[i - 1]; assert.ok(!before || (p.x > before.x && p.y <= before.y)); });
  const [first, last] = [f.line[0], f.line.at(-1)];
  assert.ok(first && last && first.x === 868 && last.x === 1296 && first.y - last.y > 300);
});

test('a small gain looks small, and too few sessions or no gain leave the line of the picture', () => {
  const small = facts(...[100, 100, 100, 101].map((kg, i) => session(30 - i * 7, { bench: of(kg, 1) }))).line, rise = (small[0]?.y ?? 0) - (small.at(-1)?.y ?? 0);
  assert.ok(rise > 0 && rise < 60, `${rise}`);
  assert.equal(facts(...[60, 65, 70].map((kg, i) => session(30 - i * 7, { bench: of(kg, 6) }))).line, DRAWN);
  assert.equal(facts(...[60, 60, 60, 60, 55].map((kg, i) => session(35 - i * 7, { bench: of(kg, 6) }))).line, DRAWN);
});

const phones: [width: number, height: number, top: number][] = [[320, 568, 20], [375, 667, 20], [390, 844, 47], [430, 932, 59]];
test('on every phone the last picture fills the screen from edge to edge, with the name between the clock and the statue', () => {
  for (const [width, height, top] of phones) {
    const s = stageFor(width, height, top), at = (y: number) => height / 2 + (y - s.rest.y) * s.unit, high = s.name.width * NAME.high * s.unit;
    assert.ok((width - 1449 * s.unit) / 2 < 5, `${width}`); // points at each side where its last column goes on
    assert.ok(s.name.width * s.unit < width);
    assert.ok(at(s.name.y) - high * (NAME.head - 0.5) > top, `${width}: ${at(s.name.y)}`);
    assert.ok(at(s.name.y) + high * (0.5 - NAME.foot) < at(672), `${width}`);
  }
});

test('the camera cuts once, behind the white of the strike, and stands still at the end', () => {
  const s = stageFor(390, 844, 47);
  let before = cameraAt(s, 0);
  for (const t of steps(0.01, REST)) {
    const c = cameraAt(s, t), moved = Math.hypot(c.x - before.x, c.y - before.y) * s.unit;
    if (Math.abs(t - AT.strike) > 0.02) assert.ok(moved < 22, `${t.toFixed(2)}: ${moved}`);
    before = c;
  }
  const rest = { x: s.rest.x, y: s.rest.y, zoom: 1, roll: 0, orbit: { x: 0, y: 0 } };
  assert.deepEqual(cameraAt(s, 5.5), rest);
  assert.deepEqual(cameraAt(s, AT.end), rest);
});

test('the charge only climbs, and is at each callout when that one lights up', () => {
  const up = steps(0, 4).map(chargeAt);
  assert.ok(up.every((v, i) => v >= (up[i - 1] ?? 0) && v <= 1));
  assert.equal(chargeAt(AT.climb), 0);
  assert.deepEqual([AT.reps, AT.sets, AT.volume].map(chargeAt), [0.44, 0.72, 0.935]);
  assert.equal(chargeAt(AT.eyes), 1);
});

test('the world slows down after the strike and never goes back', () => {
  const w = steps(0, 5).map(worldAt), speed = (t: number) => (worldAt(t + 0.01) - worldAt(t)) / 0.01;
  assert.ok(w.every((v, i) => v >= (w[i - 1] ?? 0)));
  assert.equal(worldAt(AT.strike), 0);
  assert.ok(speed(AT.strike + 0.3) < 0.25 && speed(AT.strike + 1) > 1);
});

test('what is thrown up comes down, jumps lower and lies still', () => {
  const ups = steps(0, 3).map((w) => bounce(w, 300));
  assert.ok(ups.every((b) => b.up >= 0 && b.up <= 300.001));
  assert.ok(Math.max(...ups.filter((b) => b.jump === 1).map((b) => b.up)) < 80);
  assert.deepEqual(bounce(3, 300), { up: 0, jump: 3, through: 1 });
});

test('a flash is there at once and gone', () => {
  assert.equal(flash(0.99, 1, 0.1), 0);
  assert.equal(flash(1.61, 1, 0.1), 0);
  assert.ok(flash(1.015, 1, 0.1) > 0.8);
  assert.ok(steps(0.9, 2).every((t) => { const v = flash(t, 1, 0.1); return v >= 0 && v <= 1; }));
});

test('at the end the ten rungs lie on those of the mark; without a mark they are gone', () => {
  const s = stageFor(390, 844, 47), mark: Mark = { left: 30, right: 50, rungs: Array.from({ length: 10 }, (_, i) => 100 - i * 4), thick: 1.8 };
  assert.deepEqual(rungsAt(s, 0, mark), []);
  const landed = rungsAt(s, AT.end - AT.leave, mark);
  assert.equal(landed.length, 10);
  landed.forEach((r, i) => {
    assert.ok(Math.hypot(r.x - 40, r.y - (mark.rungs[i] ?? 0), r.half - 10.9) < 0.05, `${i}`);
    assert.equal(r.seen, 1);
  });
  assert.ok(rungsAt(s, AT.end - AT.leave, null).every((r) => r.seen === 0));
  assert.ok(Array.from({ length: 10 }, (_, i) => i).every((i) => openAt(0.2, i) === 0 && openAt(AT.end - AT.leave, i) === 1));
});
