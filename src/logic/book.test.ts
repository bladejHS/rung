import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checklistFor, cleanCode, keepWhole, openPack, parsePack, searchBook, type BookPack, type BookRow } from './book.ts';
import { EXERCISES, exerciseById, extraSubs } from '../data/exercises.ts';
import { bookWeekdays, choices, dayName, fromBook, pair, recommend, show } from './bookprogram.ts';
import { forWeek } from './generator.ts';
import { blankProfile, type Profile } from './profile.ts';
import { parseState } from './store.ts';

const row = (r: Partial<BookRow>): BookRow => ({
  ss: '', en: 'Leg Press', id: 'leg_press', tech: '', wu: '2-3', ws: 3, reps: '6-8', early: '~7', last: '~8', rest: '3-4 min', s1: 'Barbell Back Squat', s1id: 'back_squat', s2: 'Dumbbell Lunge', s2id: 'db_lunge', time: '15-20', ...r,
});

// made-up content: the real pack is never in the repository in the clear
const pack: BookPack = {
  v: 1, built: 'test',
  chapters: [{ n: 4, t: 'Pauze', en: 'Rest', pages: '1-2', sections: [{ i: 3, t: 'Cât stai', en: 'How long', page: '1', items: [
    { k: 'p', t: 'Între seriile grele, câteva minute.' }, { k: 't', t: 'Tabel', rows: [['A', 'B'], ['izolare', 'scurt']] },
    { k: 'x', t: 'Presă', en: 'Leg Press', page: '3', m: 'cvadricepși', steps: ['Cobori'], notes: [], ids: ['leg_press'] }] }] }],
  programs: [{
    n: 7, split: 'Upper/Lower Split 2x/Week', level: 'Beginner', goal: 'Build', time: '60-90', days: [
      { name: 'Lower #1 (Strength Focus)', time: '55-80', rest: '1-2', rows: [
        row({ en: 'Barbell Back Squat', id: 'back_squat', s1: 'Leg Press', s1id: 'leg_press', s2: 'Hack Squat', s2id: 'hack_squat' }), row({ early: '~7-8', last: '10', rest: '30-60 sec', tech: 'LP' }),
        row({ ss: '1', en: 'Plank', id: 'plank', reps: '30-60s', s1: 'Cable Crunch', s1id: 'cable_crunch', s2: 'Dip', s2id: 'dip' })] },
      { name: 'Upper #1', time: '60', rest: '2-3', rows: [row({ en: 'Dip', id: 'dip', s1: 'Push-Up', s1id: 'push_up', s2: 'Pec Deck', s2id: 'pec_deck' })] }],
  }],
};

async function sealed(code: string, iterations = 1000): Promise<ArrayBuffer> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(pack))));
  const out = new Uint8Array(36 + body.length);
  out.set(new TextEncoder().encode('RBK1'));
  new DataView(out.buffer).setUint32(4, iterations);
  out.set(salt, 8); out.set(iv, 24); out.set(body, 36);
  return out.buffer;
}

test('the pack opens with its code, however it is typed, and only with it', async () => {
  const file = await sealed('ABCDEFGH23456789');
  assert.deepEqual(await openPack(file, ' abcd-efgh 2345-6789'), pack);
  await assert.rejects(openPack(file, 'ABCD-EFGH-2345-6788'), /Codul nu se potrivește/);
  await assert.rejects(openPack(new ArrayBuffer(10), 'ABCD'), /lipsește/);
  assert.equal(cleanCode('ab-cd 12'), 'ABCD12');
});

test('a damaged pack is refused, unknown items are dropped', () => {
  assert.throws(() => parsePack({ v: 2 }));
  const p = parsePack({ v: 1, built: 'x', chapters: [{ n: 1, t: 'a', en: 'b', pages: '1', sections: [{ t: 's', en: 'e', page: '1', items: [{ k: 'zz', t: 'x' }, { k: 'p', t: 'y' }] }] }], programs: [] });
  assert.deepEqual(p.chapters[0]?.sections[0]?.items, [{ k: 'p', t: 'y' }]);
  assert.equal(p.chapters[0]?.sections[0]?.i, 0, 'a pack without indexes counts its sections');
});

test('search ignores diacritics and needs every word; checklists are found by library id', () => {
  assert.equal(searchBook(pack, 'cat stai').length, 1);
  assert.equal(searchBook(pack, 'cat stai')[0]?.section, 3, 'the place in the chapter, not in the pack');
  assert.equal(searchBook(pack, 'seriile minute')[0]?.text, 'Între seriile grele, câteva minute.');
  assert.equal(searchBook(pack, 'seriile zebra').length, 0);
  assert.equal(searchBook(pack, 'presa')[0]?.title, 'Leg Press', 'found by its Romanian name, shown by its English one');
  assert.equal(checklistFor(pack, 'leg_press')?.en, 'Leg Press');
  assert.equal(checklistFor(pack, 'dip'), null);
});

test('printed ranges become numbers, and are shown as printed', () => {
  assert.deepEqual(pair('~7-8'), [7, 8]);
  assert.deepEqual(pair('10'), [10, 10]);
  assert.equal(show('30-60 sec'), '30–60 s');
  assert.equal(show('30-60s'), '30–60 s');
  assert.deepEqual(dayName({ name: 'Lower #1 (Strength Focus)', time: '', rest: '', rows: [] }), { name: 'Lower 1', focus: 'accent pe forță', kind: 'Lower' });
  assert.deepEqual(bookWeekdays(pack.programs[0]!.days), [0, 2]);
});

const free: Profile = { ...blankProfile(), days: 2 };

test('a program without limits is run exactly as printed', () => {
  const prog = fromBook(pack.programs[0]!, free, {}, [1, 4]);
  assert.deepEqual(prog.sessions.map((s) => s.weekday), [1, 4]);
  const [squat, press, plank] = prog.sessions[0]!.exercises;
  assert.equal(squat?.exerciseId, 'back_squat');
  assert.deepEqual([squat?.sets, squat?.reps, squat?.earlyRpe, squat?.lastRpe, squat?.rest], [3, [6, 8], 7, 8, [3, 4]]);
  assert.deepEqual([press?.earlyRpe, press?.lastRpe, press?.rest, press?.technique], [7.5, 10, [0.5, 1], 'lengthened']);
  assert.deepEqual([plank?.reps, plank?.book?.reps, plank?.superset], [[30, 60], '30–60 s', '1']);
  assert.ok(prog.sessions.every((s) => s.exercises.every((x) => x.book?.swapped === '')));
  assert.deepEqual(prog.notes, []);
  assert.equal(prog.sessions[0]?.time, '55–80');
});

test('limits use the printed substitutions first and never double an exercise of the day', () => {
  const p: Profile = { ...free, noAxial: true, kneeSensitive: true, avoid: ['dip'] };
  const day = choices(pack.programs[0]!.days[0]!, p, () => undefined);
  // back squat is out; its first substitution, the leg press, is already in the day; the second loads the spine
  assert.notEqual(day[0]?.e.id, 'leg_press');
  assert.equal(day[1]?.e.id, 'leg_press');
  assert.equal(new Set(day.map((c) => c.e.id)).size, 3);
  assert.match(day[0]?.swapped ?? '', /fără greutate pe spate/);
  const upper = choices(pack.programs[0]!.days[1]!, p, () => undefined);
  assert.equal(upper[0]?.e.id, 'push_up');
  assert.match(upper[0]?.swapped ?? '', /înlocuirea 1 din carte/);
  const mine = fromBook(pack.programs[0]!, p, { 'B7:1:0': 'pec_deck' }, [0, 3]);
  assert.equal(mine.sessions[1]?.exercises[0]?.exerciseId, 'pec_deck');
  assert.equal(mine.notes.length, 1);
});

test('a pick by hand stays the only one of its kind in the day', () => {
  const day = pack.programs[0]!.days[0]!, ids = (rows: Record<number, string>) => choices(day, free, (j) => rows[j]).map((c) => c.e.id);
  const [first, second] = ids({});
  // the first row was swapped to what the second one prints, while the second was out because of a pain that has passed
  const after = ids({ 0: second! });
  assert.equal(after[0], second);
  assert.equal(new Set(after).size, after.length, after.join());
  assert.equal(new Set(ids({ 0: 'pec_deck', 1: 'pec_deck' })).size, 3, 'two rows sent to the same exercise');
  assert.notEqual(first, second);
});

test('a row nothing can stand in for is left out, and its superset partner is done alone', () => {
  const b = { ...pack.programs[0]!, days: [{ name: 'Upper #1', time: '60', rest: '2-3', rows: [row({ ss: '1', en: 'Dip', id: 'dip', s1id: 'pec_deck', s2id: 'bench' }), row({ ss: '1', en: 'Plank', id: 'plank' })] }] };
  assert.deepEqual(fromBook(b, free, {}, [0]).sessions[0]?.exercises.map((x) => x.superset), ['1', '1']);
  const bare: Profile = { ...free, equipment: ['bodyweight'], avoid: EXERCISES.filter((e) => e.pattern === 'hPush').map((e) => e.id) };
  assert.equal(choices(b.days[0]!, bare, () => undefined)[0]?.skip, true);
  const prog = fromBook(b, bare, {}, [0]);
  assert.deepEqual(prog.sessions[0]?.exercises.map((x) => [x.exerciseId, x.superset]), [['plank', null]]);
  assert.match(prog.notes.at(-1) ?? '', /1 exercițiu e scos/);
});

test('the dragon flag stands in for lower abs only when picked by hand, with its own reps', () => {
  const b = { ...pack.programs[0]!, days: [{ name: 'Lower #1', time: '60', rest: '2-3', rows: [row({ en: 'Roman Chair Leg Raise', id: 'chair_leg_raise', s1id: 'hanging_leg_raise', s2id: 'leg_raise', reps: '10-20' })] }] };
  assert.deepEqual(extraSubs(exerciseById('chair_leg_raise')!), ['dragon_flag']);
  assert.deepEqual(extraSubs(exerciseById('cable_crunch')!), []);
  const own = fromBook(b, free, {}, [0]).sessions[0]!.exercises[0]!;
  assert.deepEqual([own.exerciseId, own.subs, own.reps], ['chair_leg_raise', ['hanging_leg_raise', 'leg_raise'], [10, 20]]);
  const bare: Profile = { ...free, avoid: EXERCISES.filter((e) => e.pattern === 'abs' && e.id !== 'dragon_flag').map((e) => e.id) };
  assert.equal(choices(b.days[0]!, bare, () => undefined)[0]?.skip, true, 'left out rather than turned into a dragon flag');
  const mine = fromBook(b, { ...free, weightKg: 120 }, { [own.slotKey]: 'dragon_flag' }, [0]).sessions[0]!.exercises[0]!;
  assert.deepEqual([mine.exerciseId, mine.reps, mine.book?.reps, mine.subs[0]], ['dragon_flag', [5, 10], '5–10', 'chair_leg_raise']);
});

test('weak points get a set more on isolation work, up to a fifth of the group, from the intermediate level', () => {
  const b = { ...pack.programs[0]!, days: [{ name: 'Upper #1', time: '60', rest: '2-3', rows: [row({ en: 'Pec Deck', id: 'pec_deck' }), row({ en: 'Dip', id: 'dip' })] }] };
  const sets = (level: Profile['level']) => fromBook(b, { ...free, level, weak: ['chest'] }, {}, [0]).sessions[0]!.exercises.map((x) => [x.sets, x.shift]);
  assert.deepEqual(sets('beginner'), [[3, undefined], [3, undefined]]);
  assert.deepEqual(sets('intermediate'), [[4, 1], [3, undefined]]);
});

test('book weeks stay as printed; only the lighter week changes', () => {
  const x = fromBook(pack.programs[0]!, free, {}, [0, 3]).sessions[0]!.exercises[1]!;
  assert.equal(forWeek(x, { week: 1, block: 1, deload: false, label: '' }, 8), x);
  const light = forWeek(x, { week: 8, block: 1, deload: true, label: '' }, 8);
  assert.deepEqual([light.sets, light.technique, light.book?.early, light.book?.last], [2, null, '~5–6', '8']);
});

test('the suggestion follows days, level and time', () => {
  assert.deepEqual(recommend({ days: 4, level: 'beginner', minutes: 75 }), [6, 9]);
  assert.deepEqual(recommend({ days: 4, level: 'intermediate', minutes: 90 }), [7, 10]);
  assert.deepEqual(recommend({ days: 4, level: 'advanced', minutes: 60 }), [8, 11]);
  assert.deepEqual(recommend({ days: 6, level: 'beginner', minutes: 90 }), [18]);
});

test('the followed program survives a backup; the book content is not part of it', () => {
  assert.deepEqual(parseState({ book: { n: 6, weekdays: [0, 1, 3, 9] } }).book, { n: 6, weekdays: [0, 1, 3] });
  assert.equal(parseState({ book: { n: 44 } }).book, null);
  assert.equal(parseState({}).book, null);
});

test('ranges and sets × reps stay on one line in a cell; thousands may break', () => {
  assert.equal(keepWhole('Lat Pulldown 4 × 10–12, 3 × 8'), 'Lat Pulldown <span class="nb">4 × 10–12</span>, <span class="nb">3 × 8</span>');
  assert.equal(keepWhole('0,5–1%'), '<span class="nb">0,5–1%</span>');
  assert.equal(keepWhole('+5–10% pe lună'), '+<span class="nb">5–10%</span> pe lună');
  assert.equal(keepWhole('3.150–3.300'), '3.150–3.300');
  assert.equal(keepWhole('1.000 m'), '1.000 m');
});
