/* The day told back in the evening, after The Muscle Ladder: what went well, what did not and what to do next. Each line is a
   fact from the log, the book's rule for it in the app's own words, and the section it comes from. A day is judged on what
   was done, never on its result: the book reads progress over weeks (chapter 3). Pure. */
import { exerciseById, type Exercise } from '../data/exercises.ts';
import { addDays, dateRo, weekdayOf } from './dates.ts';
import { forWeek, type PlannedExercise, type SessionPlan } from './generator.ts';
import { nextTime } from './nexttime.ts';
import type { Profile } from './profile.ts';
import { bestE1rm, lastDone, loadOf, recordsIn, suggestNext, type SetLog, type Why } from './progress.ts';
import { DELOAD_SIGNS } from './recovery.ts';
import type { SessionLog } from './store.ts';
import { many, upTo } from './words.ts';

/** Where the book says it: chapter, section, pages. */
export type Source = readonly [chapter: number, section: number, pages: string];
export const BOOK = {
  short: [2, 3, '24-26'], signs: [2, 8, '32-34'], ready: [2, 9, '34-36'], sleep: [2, 10, '36-40'], rest: [2, 12, '41-42'],
  process: [3, 5, '64-66'], strength: [3, 6, '66-67'], trend: [3, 11, '84-85'], flexible: [3, 17, '91-94'], skipped: [3, 19, '97-99'],
  failure: [6, 3, '314-317'], poorDay: [7, 4, '333-334'], double: [7, 6, '335-338'], volume: [8, 3, '355-356'], keep: [9, 9, '398-399'],
  byRpe: [10, 7, '414-417'], logbook: [10, 10, '422-423'], deload: [13, 4, '480-484'], cardio: [14, 22, '527-529'],
} satisfies Record<string, Source>;

export interface Say { id: string; fact: string; rule: string; from: Source; rows?: [string, string][] }
export interface DayReview { title: string; held: Say[]; gave: Say[]; next: Say[] }

/** A session logged on the day. `plan` is empty when it belongs to a program no longer followed. */
export interface Worked { name: string; plan: PlannedExercise[]; log: SessionLog; moved: boolean; again: { date: string; week: number; deload: boolean } | null }

export interface DayFacts {
  date: string;
  /** Behind us. In the evening, what is not done yet can still be done. */
  over: boolean;
  profile: Profile;
  sessions: SessionPlan[];
  blockWeeks: number;
  logs: SessionLog[];
  worked: Worked[];
  /** The session that was due and has nothing logged, and the day it moves to; empty when it no longer fits the week. */
  missed: { name: string; to: string } | null;
  ahead: { name: string; date: string } | null;
  week: { done: number; planned: number };
  cardio: { minutes: number; done: boolean } | null;
  /** What cardio is left after this day, until Sunday. */
  rides: { times: number; minutes: number };
  /** Hours slept the night before. */
  sleep: number | null;
  /** The deload signs of the week, and whether a lighter week is already on. */
  signs: number[];
  easing: boolean;
}

interface Lift { e: Exercise; x: PlannedExercise | undefined; usual: PlannedExercise | undefined; sets: SetLog[]; step: 'up' | 'same' | 'less' | 'first'; gain: string; why: Why | '' }

const MOST = 3;
/** The sign of fatigue about sleep: with it on, the night is not told twice. */
const BAD_SLEEP = DELOAD_SIGNS.findIndex((sign) => /^Dormi/.test(sign));
const COUNTED = ['', 'Un semn', 'Două semne', 'Trei semne', 'Patru semne', 'Cinci semne', 'Șase semne'];
const ro = (v: number) => v.toLocaleString('ro-RO', { maximumFractionDigits: 2 });
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const dayName = (date: string) => dateRo(date, { weekday: 'long' });
const targetOf = (x: PlannedExercise, set: number) => (set === x.sets - 1 ? x.lastRpe : x.earlyRpe);
const outOf = (n: number, all: number) => (n === all && n > 1 ? `toate cele ${many(all, 'exercițiu', 'exerciții')}` : `${n} din ${many(all, 'exercițiu', 'exerciții')}`);

/** "Leg Press", "Leg Press și Hack Squat", "Leg Press, Hack Squat și încă unul". */
function named(list: { e: Exercise }[]): string {
  const names = list.map((l) => l.e.name), rest = names.length - 2;
  return rest < 1 ? names.join(' și ') : `${names.slice(0, 2).join(', ')} și încă ${['', 'unul', 'două'][rest] ?? rest}`;
}

/** Today's sets against last time's: more weight inside the range, or more reps with the weight kept. A weight the app
 *  itself had asked to lower is no step back. */
function against(e: Exercise, low: number, now: SetLog[], before: SetLog[], asked: number | null, bodyKg: number): Pick<Lift, 'step' | 'gain'> {
  const sign = e.assisted ? -1 : 1, top = (sets: SetLog[]) => Math.max(...sets.map((s) => s.kg * sign));
  const heavier = top(now) - top(before), common = Math.min(now.length, before.length);
  const sum = (sets: SetLog[], of: (s: SetLog) => number) => sets.slice(0, common).reduce((n, s) => n + of(s), 0);
  const reps = sum(now, (s) => s.reps) - sum(before, (s) => s.reps), kg = (sum(now, (s) => s.kg) - sum(before, (s) => s.kg)) * sign;
  if (heavier > 0) return now.some((s) => s.kg * sign === top(now) && s.reps >= low) ? { step: 'up', gain: `cu ${ro(heavier)} kg${e.assisted ? ' mai puțin ajutor' : ''}` } : { step: 'same', gain: '' };
  if (heavier === 0) {
    if (reps > 0 && kg >= 0) return { step: 'up', gain: `cu ${reps === 1 ? `o ${e.timed ? 'secundă' : 'repetare'}` : many(reps, '', e.timed ? 'secunde' : 'repetări')}` };
    if (reps === 0 && kg > 0) return { step: 'up', gain: '' };
    return { step: reps < 0 && kg <= 0 ? 'less' : 'same', gain: '' };
  }
  const first = now[0]?.kg ?? 0, planned = asked != null && (asked - (before[0]?.kg ?? 0)) * sign < 0 && (first - asked) * sign >= 0;
  const max = (sets: SetLog[]) => bestE1rm(sets.map((s) => ({ ...s, kg: loadOf(e, s.kg, bodyKg) })));
  return { step: planned || max(now) >= max(before) ? 'same' : 'less', gain: '' };
}

function liftsOf(f: DayFacts, w: Worked): Lift[] {
  const week = { week: w.log.week, block: w.log.block, deload: w.log.light, label: '' };
  return w.log.entries.flatMap((entry): Lift[] => {
    const e = exerciseById(entry.exerciseId), sets = entry.sets.filter((s) => s.reps > 0);
    if (!e || !sets.length) return [];
    const usual = w.plan.find((y) => y.exerciseId === e.id), x = usual && forWeek(usual, week, f.blockWeeks);
    const before = w.log.light ? undefined : lastDone(x ?? { exerciseId: e.id, reps: [0, 0] }, f.logs, f.sessions, f.date);
    const asked = x && usual && before ? nextTime(e, x, usual, before, f.date, false, f.profile).kg : null;
    const step: Pick<Lift, 'step' | 'gain'> = before ? against(e, x?.reps[0] ?? 1, sets, before.sets, asked, f.profile.weightKg) : { step: 'first', gain: '' };
    // the same judgement that will set the weight next time
    return [{ e, x, usual, sets, ...step, why: x ? suggestNext(e, x, sets, f.profile.dbMax).why : '' }];
  });
}

/** Why the weight was off, in one line: the numbers when it is a single exercise. */
function offBy(list: Lift[], heavy: boolean): string {
  const [one, other] = list, byReps = (l: Lift) => l.why === 'under' || l.why === 'over';
  const then = `De acolo cartea ${heavy ? 'scade' : 'crește'} greutatea cu 5–10%.`;
  if (!one || other) return `${list.some(byReps) ? `Au ieșit ${heavy ? 'sub interval sau peste' : 'peste interval sau sub'} efortul cerut.` : `Ultimele serii au ${heavy ? 'trecut cu peste un punct RPE de' : 'rămas cu peste un punct RPE sub'} țintă.`} ${then}`;
  const reps = one.sets.map((s) => s.reps), few = Math.min(...reps), most = Math.max(...reps);
  if (byReps(one)) return `Au ieșit ${few === most ? many(few, 'repetare', 'repetări') : upTo(`${few}–${most}`, 'repetări')}, cu ținta ${one.x?.reps.join('–') ?? ''}. ${then}`;
  return `Ultima serie a ieșit la RPE ${ro(one.sets.at(-1)?.rpe ?? 0)}, cu ținta ${ro(one.x?.lastRpe ?? 0)}. ${then}`;
}

/** What the log asks for when the session comes back: the weights that change first, then the order of the session. */
function comingBack(f: DayFacts, w: Worked, lifts: Lift[]): Say | null {
  const again = w.again;
  if (!again) return null;
  const week = { week: again.week, block: 0, deload: again.deload, label: '' };
  const list = lifts.flatMap(({ e, usual, sets }) => {
    if (!usual) return [];
    const x = forWeek(usual, week, f.blockWeeks), s = nextTime(e, x, usual, lastDone(x, f.logs, f.sessions, again.date), again.date, again.deload, f.profile);
    if (s.kg == null && !e.body && !e.timed) return [];
    const now = sets[0]?.kg ?? 0, move = Math.sign((s.kg ?? now) - now) * (e.assisted ? -1 : 1);
    const value = s.kg ? `${ro(s.kg)} kg${e.assisted ? ' ajutor' : ''} × ${s.reps}` : upTo(s.reps, e.timed ? 'secunde' : 'repetări');
    return [{ name: e.name, value, move }];
  });
  const rows = [...list.filter((r) => r.move !== 0), ...list.filter((r) => r.move === 0)].slice(0, MOST);
  if (!rows.length) return null;
  const up = rows.some((r) => r.move > 0), down = rows.some((r) => r.move < 0), same = rows.some((r) => r.move === 0);
  const rule = again.deload ? 'Descărcare: cu o zecime mai ușor și mai puține serii, ca să intri odihnit în blocul nou.'
    : w.log.light ? 'Descărcarea nu se pune la socoteală: mergi mai departe de la greutățile dinaintea ei.'
      : [up ? 'Unde ai prins tot intervalul sau a fost prea ușor, urci greutatea.' : '', down ? 'Unde a fost prea greu, cobori puțin.' : '', same ? `${up || down ? 'În rest' : 'Aceeași greutate'}, o repetare în plus.` : ''].filter(Boolean).join(' ');
  return { id: 'numbers', fact: `Data viitoare la ${w.name}, ${dayName(again.date)}`, rule, from: again.deload ? BOOK.deload : BOOK.double, rows: rows.map((r) => [r.name, r.value]) };
}

export function reviewDay(f: DayFacts): DayReview {
  const held: Say[] = [], gave: Say[] = [], next: Say[] = [];
  const say = (to: Say[], id: string, fact: string, rule: string, from: Source) => { to.push({ id, fact: capital(fact), rule, from }); };

  const all = f.worked.map((w) => ({ w, lifts: liftsOf(f, w) })), lifts = all.flatMap((x) => x.lifts);
  const name = f.worked.map((w) => w.name).join(' și '), light = f.worked.length > 0 && f.worked.every((w) => w.log.light);
  const compared = lifts.filter((l) => l.step !== 'first'), ups = lifts.filter((l) => l.step === 'up'), less = lifts.filter((l) => l.step === 'less');
  const weaker = less.length >= 2 && less.length >= ups.length && less.length >= compared.length / 2;
  const sets = lifts.reduce((n, l) => n + l.sets.length, 0);
  const planned = all.reduce((n, { w }) => n + w.plan.reduce((m, x) => m + forWeek(x, { week: w.log.week, block: 0, deload: w.log.light, label: '' }, f.blockWeeks).sets, 0), 0);
  // a set more or less may be a change the program went through since
  const undone = planned - sets >= 2 ? planned - sets : 0, half = undone > planned / 2;
  const asked = lifts.filter((l) => !l.e.timed).reduce((n, l) => n + l.sets.length, 0);
  const rated = lifts.flatMap(({ x, sets: list }) => (x ? list.flatMap((s, i) => (s.rpe == null ? [] : [Math.abs(s.rpe - targetOf(x, i)) <= 1])) : []));
  const fit = rated.filter(Boolean).length, steady = rated.length >= 3 && rated.length >= asked / 2 && fit / rated.length >= 0.75;
  const tops = lifts.filter((l) => l.why === 'top'), hard = lifts.filter((l) => l.why === 'hard' || (!light && l.why === 'under')), easy = light ? [] : lifts.filter((l) => l.why === 'easy' || l.why === 'over');
  const tired = f.sleep != null && f.sleep < 7 ? f.sleep : null;

  // ---- what went well
  const records = f.worked.flatMap((w) => recordsIn(w.log, f.logs, f.profile.weightKg)), best = records[0];
  if (best) say(held, 'record', records.length === 1 ? `Record la ${best.e.name}: ${ro(best.max)} kg maxim estimat` : `Recorduri la ${named(records)}`, 'Forța care urcă în intervalul din program e cel mai bun semn că pui mușchi.', BOOK.strength);
  if (f.worked.length && !half && f.week.done >= f.week.planned) say(held, 'week', `Săptămâna e completă: ${f.week.planned} din ${many(f.week.planned, 'antrenament', 'antrenamente')}`, 'Cea mai bună împărțire e cea pe care o duci până la capăt.', BOOK.keep);
  if (ups.length) {
    const most = ups.filter((l) => l.gain).slice(0, 2).map((l) => `${l.e.name} ${l.gain}`).join(', ');
    say(held, 'gains', `Ai urcat la ${outOf(ups.length, compared.length)}${most ? `: ${most}` : ''}`, 'Întâi repetări, apoi greutate: așa urcă dubla progresie.', BOOK.double);
  } else if (tops.length && !light) say(held, 'top', `Ai prins tot intervalul la ${named(tops)}`, 'Când toate seriile ajung la capătul de sus, urcă greutatea.', BOOK.double);
  const reserve = 'Cu una-două repetări în rezervă crești cât la eșec și te obosești mai puțin.';
  if (light && !hard.length) say(held, 'light', 'Descărcarea a rămas ușoară', 'E o săptămână de tehnică: mai puține serii, mai departe de eșec.', BOOK.deload);
  else if (sets && !undone && !steady) say(held, 'sets', sets === 1 ? 'Seria din program, făcută' : `Toate cele ${many(sets, 'serie', 'serii')}, făcute`, 'Asta e partea care ține doar de tine. Rezultatul vine din ea.', BOOK.process);
  else if (sets && !undone) say(held, 'sets', `Toate cele ${many(sets, 'serie', 'serii')}, ${fit === sets ? 'la efortul cerut' : `din care ${fit} la efortul cerut`}`, reserve, BOOK.failure);
  else if (steady) say(held, 'effort', `${fit} din ${many(rated.length, 'serie', 'serii')} la efortul cerut`, reserve, BOOK.failure);
  if (undone && sets) say(held, 'some', `${many(sets, 'serie', 'serii')} ${sets === 1 ? 'făcută' : 'făcute'}`, 'Primele serii ajută cel mai mult, fiecare în plus tot mai puțin. Ce ai făcut rămâne.', BOOK.volume);
  if (!half && f.worked.some((w) => w.moved)) say(held, 'moved', `${name}, făcut chiar dacă s-a mutat`, 'Ziua se poate schimba. Contează să nu rămână nefăcut.', BOOK.flexible);
  if (f.cardio?.done) say(held, 'cardio', `${many(f.cardio.minutes, 'minut', 'minute')} de cardio`, 'Puțin cardio te ajută să te refaci, și între zile, și între serii.', BOOK.cardio);
  if (f.sleep != null && !tired) say(held, 'slept', `${ro(f.sleep)} ore de somn`, f.sleep >= 8 ? 'Cine trage de fiare poate avea nevoie de 8–9. Le ai.' : 'Ești în cele 7–9 ore de care are nevoie corpul.', BOOK.sleep);
  if (!f.worked.length && !f.missed) say(held, 'rest', f.cardio?.done ? 'Zi fără greutăți' : 'Zi de odihnă, respectată', 'Un mușchi lucrat greu are nevoie de 2–4 zile până muncește iar.', BOOK.rest);
  if (f.missed && f.week.done) say(held, 'sofar', f.week.done === 1 ? `Un antrenament din ${f.week.planned} făcut săptămâna asta` : `${f.week.done} din ${many(f.week.planned, 'antrenament', 'antrenamente')} făcute săptămâna asta`, 'O zi slabă nu înseamnă nimic. Contează linia pe săptămâni.', BOOK.trend);

  // ---- what did not
  if (f.missed) say(gave, 'missed', `${f.missed.name} ${f.over ? 'a rămas nefăcut' : 'încă nu e făcut'}`, 'Un antrenament sărit nu înseamnă că ai renunțat.', BOOK.skipped);
  if (undone) say(gave, 'undone', `Au rămas ${undone} din ${many(planned, 'serie', 'serii')}`, 'Când nu ajunge timpul, compusele merg înaintea izolărilor.', BOOK.short);
  if (f.signs.length) {
    const list = f.signs.map((i) => (DELOAD_SIGNS[i] ?? '').toLowerCase()).join('; ');
    say(gave, 'signs', `${COUNTED[f.signs.length] ?? `${f.signs.length} semne`} de oboseală: ${list}`, f.signs.length === 1 ? 'Unul singur se urmărește. La două deodată cartea cere una-două săptămâni mai ușoare.' : 'La mai multe deodată cartea cere una-două săptămâni mai ușoare.', BOOK.signs);
  }
  if (weaker) say(gave, 'less', `Sub data trecută la ${outOf(less.length, compared.length)}`, tired ? `Ai dormit ${ro(tired)} ore, iar nopțile scurte slăbesc întâi exercițiile mari. Nu e un regres.` : 'Forța variază cu somnul și cu stresul. O zi slabă nu e un regres.', tired ? BOOK.sleep : BOOK.poorDay);
  if (hard.length) say(gave, 'hard', `Prea greu ${light ? 'pentru o descărcare: ' : 'la '}${named(hard)}`, light ? 'Efortul e mai mic dinadins: oboseala trebuie să scadă, nu să se adune.' : offBy(hard, true), light ? BOOK.deload : BOOK.byRpe);
  if (tired && !weaker && !f.signs.includes(BAD_SLEEP)) say(gave, 'short', `${ro(tired)} ore de somn`, 'După nopți scurte slăbesc întâi exercițiile mari. Orice minut în plus ajută.', BOOK.sleep);
  if (easy.length) say(gave, 'easy', `Prea ușor la ${named(easy)}`, offBy(easy, false), BOOK.byRpe);
  const silent = asked - rated.length, unsaid = lifts.some((l) => l.x) && silent >= 3 && silent >= asked / 2;
  if (unsaid) say(gave, 'unrated', `${silent} din ${many(asked, 'serie', 'serii')} fără RPE`, 'Jurnalul spune și cum s-a simțit, nu doar cât. Din asta potrivesc greutatea.', BOOK.logbook);
  if (f.cardio && !f.cardio.done && f.over) say(gave, 'cardio', `${many(f.cardio.minutes, 'minut', 'minute')} de cardio, nefăcute`, 'Nu le aduna la ședința următoare: prea mult cardio trage forța în jos.', BOOK.cardio);

  // ---- what to do next
  const told = new Set(gave.slice(0, MOST).map((s) => s.id));
  if (f.missed) {
    const { name: open, to } = f.missed;
    if (to) say(next, 'move', f.over ? `${open} s-a mutat pe ${dayName(to)}` : `Dacă nu mai ajungi azi, ${open} se mută singur pe ${to === addDays(f.date, 1) ? 'mâine' : dayName(to)}`, 'Cu ziua poți fi flexibil. Săptămâna o termini.', BOOK.flexible);
    else say(next, 'move', `${open} nu mai încape săptămâna asta`, 'De luni revii la zilele tale, iar blocul merge mai departe.', BOOK.flexible);
  }
  if (f.signs.length > 1 && f.easing) say(next, 'ease', 'Urmează zile mai ușoare', 'Mai puține serii, efort mai mic, greutăți puțin mai jos. Sunt deja puse în program.', BOOK.deload);
  else if (f.signs.length && weekdayOf(f.date) < 6) {
    const { times, minutes } = f.rides, long = many(minutes, 'minut', 'minute');
    say(next, 'ease', !times ? 'Fără alt cardio până duminică' : times === 1 ? `O singură ședință de cardio până duminică, de ${long}` : `${['', '', 'Două', 'Trei', 'Patru'][times] ?? times} ședințe de cardio până duminică, de câte ${long}`, 'Când apare oboseala, de aici tai întâi.', BOOK.cardio);
  }
  for (const { w, lifts: list } of all) { const back = comingBack(f, w, list); if (back) next.push(back); }
  if (!f.over && f.cardio && !f.cardio.done) say(next, 'ride', `Mai ai ${many(f.cardio.minutes, 'minut', 'minute')} de cardio azi`, 'Ritm ușor, după greutăți sau separat de ele.', BOOK.cardio);
  if (tired && !f.over) {
    const gap = Math.max(0.5, Math.round((7 - tired) * 2) / 2), hours = gap === 0.5 ? 'o jumătate de oră' : gap === 1 ? 'o oră' : gap === 1.5 ? 'o oră și jumătate' : `${ro(gap)} ore`;
    say(next, 'bed', `În pat cu ${hours} mai devreme`, `${told.has('short') || told.has('less') ? '' : `Ai dormit ${ro(tired)} ore. `}Fără cofeină seara și fără efort mare cu o oră înainte. După o tură de noapte ajută și somnul de zi.`, BOOK.sleep);
  }
  if (unsaid) say(next, 'rate', 'După fiecare serie, spune câte repetări mai puteai face', 'Un punct diferență e în regulă. Peste un punct, schimb eu greutatea.', BOOK.byRpe);
  if (f.ahead && f.ahead.name !== f.missed?.name) {
    const near = f.ahead.date === addDays(f.date, 1);
    say(next, 'ahead', near && !f.over ? `Mâine: ${f.ahead.name}` : `Urmează ${f.ahead.name}, ${dayName(f.ahead.date)}`, near ? 'Încălzirea îți arată ziua: dacă seriile ușoare par grele, pornești mai jos.' : 'Ești refăcut când nu te mai doare nimic și ai chef de următorul.', near ? BOOK.byRpe : BOOK.ready);
  }
  if (!f.over && f.sleep == null) say(next, 'night', 'Mâine dimineață notează somnul', 'Sub 7 ore în medie nu îți mai adaug serii.', BOOK.sleep);

  const title = !f.worked.length ? (f.missed ? (f.over ? `Fără ${f.missed.name}` : `${f.missed.name} încă așteaptă`) : f.cardio?.done ? 'Zi liberă, cu cardio' : 'Zi liberă')
    : half ? `${name}, neterminat` : light ? `${name}, în descărcare`
      : !compared.length ? `Primul ${name} e în jurnal` : ups.length >= compared.length / 2 && ups.length > less.length ? `O zi bună la ${name}`
        : weaker && less.length > ups.length ? `O zi mai slabă la ${name}` : ups.length ? `${name}, cu un pas în sus` : `${name}, la nivelul de data trecută`;
  return { title: capital(title), held: held.slice(0, MOST), gave: gave.slice(0, MOST), next: next.slice(0, MOST) };
}
