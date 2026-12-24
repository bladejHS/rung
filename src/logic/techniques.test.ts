import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, exerciseById, type Exercise, type Technique } from '../data/exercises.ts';
import { DROP, dropText, stepsOf, TECHNIQUE_LIST, TECHNIQUES, whyNone } from '../data/techniques.ts';
import type { BookProgram, BookRow } from './book.ts';
import { fromBook } from './bookprogram.ts';
import { forWeek, generate, mainMuscle } from './generator.ts';
import { blankProfile, defaultWeekdays, type Level, type Profile } from './profile.ts';
import { parseState } from './store.ts';
import { chosenFor, dropTo, NONE, ownTechnique, withChosen } from './techniques.ts';

const ex = (id: string): Exercise => { const e = exerciseById(id); assert.ok(e, id); return e; };
const plan = (level: Level, days = 4, over: Partial<Profile> = {}) => generate({ ...blankProfile(), level, days, weekdays: defaultWeekdays(days), minutes: 90, ...over });

test('every technique has its steps on every exercise it suits, in that exercise\'s own words', () => {
  // what stepsOf falls back on when a table misses the movement
  const vague = ['nu mai iese o repetare completă.', 'din poziția întinsă', 'partenerul ajută', 'un balans mic', 'rămâi în poziția întinsă', 'mușchiul care a lucrat', 'Ridici normal.'];
  for (const e of EXERCISES) {
    assert.equal(new Set(e.techniques).size, e.techniques.length, e.id);
    for (const t of e.techniques) {
      const steps = stepsOf(t, e);
      assert.equal(steps.length, 3, `${e.id} ${t}`);
      if (t !== 'drop') for (const v of vague) assert.ok(!steps.some((s) => s.includes(v)), `${e.id} ${t}: ${v}`);
      assert.equal(steps.some((s) => s.includes(DROP)), t === 'drop', `${e.id} ${t}`);
    }
    if (!e.techniques.length) assert.ok(whyNone(e).length > 0);
  }
  assert.deepEqual([...TECHNIQUE_LIST].sort(), Object.keys(TECHNIQUES).sort());
  for (const t of TECHNIQUE_LIST) assert.ok(EXERCISES.some((e) => e.techniques.includes(t)), t);
});

test('chapter 12: past failure only on machines and isolation, never under a free weight that could pin the lifter', () => {
  for (const e of EXERCISES) {
    const free = e.equipment.some((q) => q === 'barbell' || q === 'db');
    if (free && (e.axial || e.pattern === 'hinge' || e.pattern === 'vPush')) assert.deepEqual(e.techniques, [], e.id);
    if (e.techniques.some((t) => t === 'drop' || t === 'myo')) assert.ok(e.tier === 'isolation' || !free, `${e.id} is a big free-weight lift`);
  }
  for (const id of ['bench', 'incline_bench', 'skull_crusher', 'back_squat', 'deadlift']) assert.deepEqual(ex(id).techniques, [], id);
});

test('the techniques printed next to an exercise in chapter 15 are on its list', () => {
  const printed: Partial<Record<Technique, string[]>> = {
    lengthened: ['chest_row', 'db_incline', 'db_lateral', 'db_row', 'leg_ext', 'pec_deck', 'pulldown', 'pullover', 'seated_curl'],
    drop: ['leg_press', 'machine_press', 'pec_deck'], myo: ['cable_fly', 'machine_press'], cheat: ['bb_shrug'],
  };
  for (const t of TECHNIQUE_LIST) for (const id of printed[t] ?? []) assert.ok(ex(id).techniques.includes(t), `${id} ${t}`);
});

test('what the app adds by itself follows the level', () => {
  assert.equal(ownTechnique(ex('leg_ext'), 'beginner'), null);
  assert.equal(ownTechnique(ex('leg_ext'), 'intermediate'), 'lengthened');
  assert.equal(ownTechnique(ex('bb_shrug'), 'intermediate'), 'myo', 'cheating is for the advanced');
  assert.equal(ownTechnique(ex('bb_shrug'), 'advanced'), 'cheat');
  assert.equal(ownTechnique(ex('deadlift'), 'advanced'), null);
  for (const level of ['beginner', 'intermediate', 'advanced'] as const) for (const e of EXERCISES) {
    const t = ownTechnique(e, level);
    assert.ok(t !== 'forced' && t !== 'between' && t !== 'slow', `${e.id}: a partner, or not on the last set`);
  }
});

test('a generated day gets two at most, each on the last isolation exercise for its muscle', () => {
  for (const level of ['intermediate', 'advanced'] as const) for (const days of [2, 3, 4, 5, 6]) {
    const prog = plan(level, days);
    assert.ok(prog.sessions.some((s) => s.exercises.some((x) => x.technique)));
    for (const s of prog.sessions) {
      const with_ = s.exercises.filter((x) => x.technique);
      assert.ok(with_.length <= 2, s.name);
      for (const x of with_) {
        assert.equal(x.role, 'isolation');
        assert.equal(s.exercises.filter((y) => mainMuscle(y) === mainMuscle(x)).at(-1), x, `${s.name}: ${x.exerciseId}`);
      }
    }
  }
  assert.ok(plan('beginner').sessions.every((s) => s.exercises.every((x) => x.technique === null)));
});

test('an exercise that took the printed one\'s place keeps the technique only if it suits it', () => {
  const row = (r: Partial<BookRow>): BookRow => ({ ss: '', en: '', id: '', tech: '', wu: '1', ws: 2, reps: '10-12', early: '~9', last: '10', rest: '1-2 min', s1: '', s1id: '', s2: '', s2id: '', time: '', ...r });
  const book = (r: Partial<BookRow>): BookProgram => ({ n: 7, split: 'Upper/Lower', level: 'Intermediate', goal: 'Build', time: '60', days: [{ name: 'Upper #1', time: '60', rest: '1-2', rows: [row(r)] }] });
  const got = (r: Partial<BookRow>, avoid: string[], level: Level = 'intermediate') => {
    const x = fromBook(book(r), { ...blankProfile(), level, avoid }, {}, [0]).sessions[0]?.exercises[0];
    return [x?.exerciseId, x?.technique];
  };
  assert.deepEqual(got({ id: 'pec_deck', tech: 'DS', s1id: 'db_fly', s2id: 'bench' }, []), ['pec_deck', 'drop']);
  assert.deepEqual(got({ id: 'pec_deck', tech: 'DS', s1id: 'db_fly', s2id: 'bench' }, ['pec_deck']), ['db_fly', 'drop'], 'the substitution can take it');
  assert.deepEqual(got({ id: 'pec_deck', tech: 'DS', s1id: 'push_up', s2id: 'bench' }, ['pec_deck']), ['push_up', 'lengthened'], 'no dropset on push-ups: its own one');
  assert.deepEqual(got({ id: 'pec_deck', tech: 'DS', s1id: 'push_up', s2id: 'bench' }, ['pec_deck'], 'beginner'), ['push_up', null]);
  assert.deepEqual(got({ id: 'pec_deck', tech: 'DS', s1id: 'bench', s2id: 'dip' }, ['pec_deck'], 'advanced'), ['bench', null], 'nothing past failure under a bar');
});

test('the lighter weight of a dropset: 20–30% less, on a weight the exercise has', () => {
  assert.equal(dropTo(ex('leg_ext'), 45, 80), 32.5);
  assert.equal(dropTo(ex('pec_deck'), 30, 80), 22.5);
  assert.equal(dropTo(ex('db_lateral'), 10, 80), 8, 'the next pair of dumbbells down');
  for (const e of EXERCISES.filter((x) => x.techniques.includes('drop') && !x.assisted)) for (const kg of [e.step, e.step * 2, 20, 40, 100]) {
    const to = dropTo(e, kg, 80);
    if (to == null) { assert.ok(kg <= e.step, `${e.id} ${kg}`); continue; }
    assert.ok(to > 0 && to < kg, `${e.id} ${kg}: ${to}`);
    assert.ok(Math.abs(to / e.step - Math.round(to / e.step)) < 1e-9, `${e.id} ${kg}: ${to} is not one of its weights`);
    if (kg >= e.step * 10) assert.ok(to >= kg * 0.7 && to <= kg * 0.8, `${e.id} ${kg}: ${to}`);
  }
  assert.equal(dropTo(ex('leg_ext'), 0, 80), null, 'no weight known yet');
});

test('the assisted machine helps more in a dropset', () => {
  assert.equal(dropTo(ex('assisted_pull'), 20, 80), 35, '60 kg lifted become 45');
  const to = dropTo(ex('assisted_pull'), 78, 80);
  assert.ok(to != null && to > 78);
  assert.equal(dropTo(ex('assisted_pull'), 80, 80), null, 'nothing left to take away');
});

test('the lighter weight as its step says it', () => {
  assert.equal(dropText(ex('leg_ext'), '32,5'), 'la 32,5 kg');
  assert.equal(dropText(ex('db_lateral'), '8'), 'de 8 kg');
  assert.equal(dropText(ex('leg_ext'), ''), 'cu 20–30%');
  assert.match(dropText(ex('db_oh_ext'), ''), /ușoară$/);
  assert.match(dropText(ex('assisted_pull'), ''), /mai sus$/);
});

test('a technique chosen by hand goes on every day with that exercise; "none" keeps the set plain', () => {
  const prog = plan('intermediate');
  assert.equal(withChosen(prog, {}), prog);
  const marked = prog.sessions.flatMap((s) => s.exercises).find((x) => x.technique);
  assert.ok(marked);
  const of = (id: string, chosen: Record<string, string>) => withChosen(prog, chosen).sessions.flatMap((s) => s.exercises).filter((x) => x.exerciseId === id).map((x) => x.technique);
  assert.ok(of(marked.exerciseId, { [marked.exerciseId]: NONE }).every((t) => t === null));
  const press = prog.sessions.flatMap((s) => s.exercises).find((x) => !x.technique && ex(x.exerciseId).techniques.includes('drop'));
  assert.ok(press);
  assert.ok(of(press.exerciseId, { [press.exerciseId]: 'drop' }).every((t) => t === 'drop'));
  assert.equal(chosenFor(ex('deadlift'), { deadlift: 'drop' }), undefined, 'one that does not suit it changes nothing');
  assert.equal(chosenFor(ex('leg_ext'), { leg_ext: 'slow' }), undefined, 'not a last-set technique');
  const x = withChosen(prog, { [press.exerciseId]: 'drop' }).sessions.flatMap((s) => s.exercises).find((y) => y.exerciseId === press.exerciseId);
  assert.ok(x);
  assert.equal(forWeek(x, { week: 6, block: 1, deload: true, label: '' }, 6).technique, null, 'the lighter week stays light');
});

test('the choices survive a backup, nonsense is dropped', () => {
  assert.deepEqual(parseState({ techniques: { leg_ext: 'drop', pec_deck: 'none', x: 4 } }).techniques, { leg_ext: 'drop', pec_deck: 'none' });
  assert.deepEqual(parseState({}).techniques, {});
});
