/* Program, in three parts under one header: the week day by day, with the weights and the cardio where they fall; the
   cardio (ui/cardio.ts); and the block, with everything that shapes it: its weeks, the volume against Table 8.1, what the
   autopilot changed and where the program comes from. Each part has its own address. Also the swap sheet. */
import { exerciseById, extraSubs, MUSCLE_NAMES, MUSCLES, type Exercise } from '../data/exercises.ts';
import { TECHNIQUES } from '../data/techniques.ts';
import { many } from '../logic/autopilot.ts';
import type { CardioDay } from '../logic/cardio.ts';
import { addDays, mondayOf, weekdayOf } from '../logic/dates.ts';
import { forWeek, restOf, sessionTime, whyNot, type PlannedExercise, type Program, type SessionPlan, type WeekPlan } from '../logic/generator.ts';
import type { DayPlan } from '../logic/week.ts';
import { chapterLink } from './book.ts';
import { cardioName, cardioPart, cardioRow, cardioTick, minuteRungs } from './cardio.ts';
import { cardioWeek, CHEVRON, commit, currentWeek, DAY_NAMES, esc, heroPhoto, library, picture, program, range, render, situation, state, SWAP, TICK, toast, today, weekPlan, weeksGone, words } from './core.ts';
import { logKey } from './home.ts';
import { changeHtml } from './pilot.ts';

/** The effort of the first sets, and of the last one when it differs. */
export const effort = (early: string | number, last: string | number, sets: number) => (sets > 1 && String(last) !== String(early) ? `RPE ${early}, ultima ${last}` : `RPE ${last}`);

/** Sets and reps big, effort and rest after them; a book program shows its numbers as printed. */
function numbers(x: PlannedExercise): string {
  const e = exerciseById(x.exerciseId);
  const reps = x.book ? x.book.reps : `${range(x.reps)}${e?.timed ? ' s' : ''}`, rest = restOf(x);
  return `<span class="rx"><b>${x.sets} × ${reps}</b><span>${x.book ? effort(x.book.early, x.book.last, x.sets) : effort(x.earlyRpe, x.lastRpe, x.sets)}</span><span>pauză ${rest.value} ${rest.unit}</span></span>`;
}

/** Sets on top of the program's own, or under them, said next to the numbers. */
export const shiftText = (x: PlannedExercise) => (x.shift ? `${x.shift > 0 ? '+' : '−'}1 serie, ${x.shift > 0 ? 'pusă' : 'scoasă'} de aplicație` : '');

export const supersetName = (x: PlannedExercise) => (x.superset ? (/^\d$/.test(x.superset) ? `superset ${x.superset}` : 'superset') : '');

export function exerciseLine(x: PlannedExercise, i: number): string {
  const e = exerciseById(x.exerciseId);
  if (!e) return '';
  const notes = [x.superset ? supersetName(x) : '', x.shift ? shiftText(x) : '', x.technique ? `${TECHNIQUES[x.technique].name} pe ultima serie` : '', x.book?.swapped ? `schimbat: ${x.book.swapped}` : ''].filter(Boolean);
  return `<li class="ex ${x.superset ? 'ss' : ''}" style="--i:${i}"><a href="#/ex/${e.id}"><b>${esc(e.name)}${x.role === 'primary' ? ' <em>principal</em>' : ''}</b>${numbers(x)}${notes.map((n) => `<small class="note">${esc(n.charAt(0).toUpperCase() + n.slice(1))}</small>`).join('')}</a>
    ${x.subs.length ? `<button class="round" data-swap="${x.slotKey}" aria-label="Schimbă ${esc(e.name)}">${SWAP}</button>` : ''}</li>`;
}

/** A day as a leaf of the calendar, printed on the photo of what it holds. */
function leaf(date: string, img: string, done = false): string {
  const day = !date ? '' : date === today() ? 'Azi' : (DAY_NAMES[weekdayOf(date)] ?? '').slice(0, 3);
  return `<span class="leaf">${img ? `<span class="ph">${picture(img)}</span>` : ''}<small>${day}</small>${done ? TICK : `<b class="num">${date ? Number(date.slice(8)) : '–'}</b>`}</span>`;
}

/** A session on its day: closed, what it is; open, every exercise, the cardio after it and the way in. */
function sessionDay(s: SessionPlan, d: DayPlan | undefined, c: CardioDay | undefined, w: WeekPlan, prog: Program): string {
  const done = !!d?.done, date = d?.date ?? '', logged = done && !!state.logs[logKey(date, s.id)];
  const note = done && !logged ? 'Făcut din programul dinainte' : !date ? 'Nu mai încape săptămâna asta' : s.focus;
  const moved = d?.moved && date && !done ? `, mutat de ${(DAY_NAMES[s.weekday] ?? '').toLowerCase()}` : '';
  return `<details class="wk ${done ? 'done' : ''} ${date === today() ? 'now' : ''}" data-in data-lends data-key="${s.id}"><summary>${leaf(date, s.photo, done)}
      <span class="txt"><b>${esc(s.name)}</b><small>${esc(note)}</small>${c ? `<small class="then">${c.done ? 'Cardio făcut' : 'Apoi cardio'}, ${c.minutes} min</small>` : ''}</span>${CHEVRON}</summary>
    <div class="wk-in"><ul class="exs">${s.exercises.map((x, i) => exerciseLine(forWeek(x, w, prog.blockWeeks), i)).join('')}</ul>${c ? cardioRow(c, true) : ''}
      <a class="${done ? 'ghost' : 'primary'} wide" data-carry href="#/session/${s.id}${date && (logged || !done) ? `/${date}` : ''}">${logged ? 'Vezi ce ai notat' : 'Deschide antrenamentul'}</a><p class="hint center">${sessionTime(s)}, ${many(s.exercises.length, 'exercițiu', 'exerciții')}${moved}</p></div></details>`;
}

/** The week from Monday to Sunday, each day with what it holds. */
function weekPart(prog: Program, w: WeekPlan, plan: DayPlan[], cardio: CardioDay[]): string {
  const row = (d: DayPlan, c?: CardioDay) => { const s = prog.sessions.find((x) => x.id === d.id); return s ? sessionDay(s, d, c, w, prog) : ''; };
  const days = Array.from({ length: 7 }, (_, i) => addDays(mondayOf(today()), i)).map((date) => {
    const lifts = plan.filter((d) => d.date === date), c = cardio.find((x) => x.date === date), now = date === today() ? 'now' : '';
    if (lifts.length) return lifts.map((d, i) => row(d, i === lifts.length - 1 ? c : undefined)).join('');
    if (!c) return `<div class="wk free ${now}" data-in data-key="${date}">${leaf(date, '')}<span class="txt">Zi liberă</span></div>`;
    return `<div class="wk ${c.done ? 'done' : ''} ${now}" data-in data-key="${date}">${leaf(date, 'lanes', c.done)}<span class="txt"><b>${cardioName(c)}</b><small>${c.minutes} de minute, ritm ușor</small>${minuteRungs(c)}</span>${now ? cardioTick(c) : ''}</div>`;
  }).join('');
  return `${w.deload ? '<p class="aside" data-in>Săptămâna asta e descărcare: seriile, efortul și greutățile propuse sunt deja mai mici. Pleci mai odihnit în blocul următor.</p>' : ''}
    <div class="agenda">${days}${plan.filter((d) => !d.date).map((d) => row(d)).join('')}</div>`;
}

/** The weeks of the block as the rungs of a ladder, climbed from the ground up: what was done, what is asked for now, and
 *  what comes. A book program has the same numbers every week, so its weeks to come need no words. */
function blockLadder(prog: Program, w: WeekPlan): string {
  const n = prog.blockWeeks, first = situation()?.block ?? mondayOf(today()), gone = weeksGone();
  const phase = (i: number): [string, string] => i === n ? ['Descărcare', prog.book ? 'Mai puține serii, mai ușoare' : 'Cam 40% mai puține serii, RPE −2']
    : prog.book ? ['', 'Cifrele din tabelul cărții'] : i === n - 1 ? ['Vârf', 'Izolarea merge până la eșec'] : i === 1 ? ['Intrare', 'RPE cu 1 mai mic'] : ['Construcție', 'Seriile și RPE-ul din program'];
  const made = (i: number): string => {
    const from = addDays(first, 7 * (i - 1)), to = addDays(from, 6), inWeek = (date: string) => date >= from && date <= to;
    const lifts = Object.values(state.logs).filter((l) => l.done && inWeek(l.date)).length, rides = Object.entries(state.cardio).filter(([date, m]) => m > 0 && inWeek(date)).length;
    return lifts || rides ? `${many(lifts, 'antrenament', 'antrenamente')}${rides ? `, ${rides} cardio` : ''}` : '';
  };
  const row = (i: number): string => {
    const [name, asks] = phase(i), now = i === w.week, past = i <= gone, was = made(i) || 'Fără antrenamente';
    const [title, text] = now ? [name || 'Ești aici', asks] : past ? (name ? [name, was] : [was, '']) : i < w.week ? [made(i) || 'Sărită', ''] : [name, name === 'Construcție' ? '' : name && asks];
    return `<li class="${past ? 'on' : now ? 'on now' : i === n ? 'light' : ''}" style="--i:${i - 1}" ${now ? 'aria-current="step"' : ''}><i></i><b class="num">${i}</b><span class="txt">${title ? `<b>${title}</b>` : ''}${text ? `<small>${text}</small>` : ''}</span></li>`;
  };
  return `<ol class="up" reversed>${Array.from({ length: n }, (_, k) => row(n - k)).join('')}</ol>`;
}

/** The block: where it stands, how much each muscle gets, what changed by itself, and the program behind it. */
function blockPart(prog: Program, w: WeekPlan): string {
  const counted = MUSCLES.filter((m) => prog.volume[m].target[1] > 0);
  // one scale for all of them: the bars can be compared with each other
  const max = Math.max(...counted.flatMap((m) => [prog.volume[m].target[1], prog.volume[m].sets]));
  const vol = counted.map((m) => {
    const v = prog.volume[m];
    const ok = v.sets >= v.target[0] - 1 && v.sets <= v.target[1] + 1;
    return `<div class="vol ${ok ? '' : 'off'}"><span class="name">${MUSCLE_NAMES[m]}</span><div class="meter"><i class="band" style="left:${(v.target[0] / max) * 100}%;width:${((v.target[1] - v.target[0]) / max) * 100}%"></i><i class="val" style="width:${(v.sets / max) * 100}%"></i></div><b>${String(v.sets).replace('.', ',')}</b></div>`;
  }).join('');
  const from = situation()?.block ?? '';
  const changes = state.auto.changes.filter((c) => (c.kind === 'swap' || c.kind === 'sets') && !c.undone && c.date >= from).reverse();
  const mine = library.pack && !state.auto.program ? '<button class="ghost small" data-letpick>Lasă aplicația să aleagă</button>' : '';
  const source = prog.book
    ? `<div class="btns"><a class="ghost small" href="#/bp/${prog.book.n}">Tabelul din carte</a><a class="ghost small" href="#/books">Alege alt program</a>${mine}</div>`
    : library.pack ? `<div class="btns"><a class="ghost small" href="#/books">Programele din carte</a>${mine}</div>`
      : '<a class="plate locked" href="#/books"><b>Cartea e încuiată pe acest telefon</b><p class="hint">Cu codul ei, trec singur pe programul din carte care ți se potrivește.</p></a>';
  return `<section class="sect" data-in><h2>Blocul de ${many(prog.blockWeeks, 'săptămână', 'săptămâni')}</h2>
      <p class="hint">În fiecare săptămână îți propun o repetare sau puțină greutate în plus. La două semne de oboseală, descărcarea pornește singură mai devreme.</p>
      ${blockLadder(prog, w)}</section>
    <section class="sect" data-in><h2>Volum pe săptămână</h2><p class="hint">Serii grele pe grupă. Banda arată intervalul din tabel pentru nivelul tău; bicepsul și tricepsul se numără doar din izolare.</p>${vol}</section>
    ${changes.length ? `<section class="sect" data-in><h2>Schimbat în blocul acesta</h2>${changes.map(changeHtml).join('')}</section>` : ''}
    <section class="sect" data-in><h2>${prog.book ? `Programul ${prog.book.n} din carte` : 'Programul tău'}</h2><p class="why-in">${esc(prog.split.why)}</p>${prog.notes.length ? `<ul class="bpoints">${prog.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}${source}</section>
    ${chapterLink(8, 'Volumul: câte serii pe săptămână')}
    ${chapterLink(13, 'Periodizarea: blocuri și descărcări')}`;
}

/** The parts of the screen: the end of each address, and its name. */
const PARTS: [string, string][] = [['', 'Săptămâna'], ['cardio', 'Cardio'], ['bloc', 'Blocul']];

export function programHtml(part = ''): string {
  const prog = program(), p = state.profile;
  if (!prog || !p) return '';
  const w = currentWeek(), plan = weekPlan(), cardio = cardioWeek(), at = Math.max(0, PARTS.findIndex(([id]) => id === part));
  const inside = at === 1 ? cardioPart(prog, plan, cardio, w, p) : at === 2 ? blockPart(prog, w) : weekPart(prog, w, plan, cardio);
  const fact = (list: { done: boolean }[], name: string) => `<span><b>${list.filter((x) => x.done).length}</b> din ${list.length} ${name}</span>`;
  return `<header class="hero slim">${heroPhoto('rack')}<div class="hero-in"><p class="over">${prog.book ? `Programul ${prog.book.n} din carte` : `Blocul ${w.block}`}, ${w.deload ? 'descărcare' : `săptămâna ${w.week} din ${prog.blockWeeks}`}</p><h1 aria-label="${esc(prog.split.name)}">${words(prog.split.name)}</h1>
      <p class="facts">${fact(plan, 'antrenamente')}${cardio.length ? fact(cardio, 'cardio') : ''}</p></div></header>
  <nav class="parts" aria-label="Părțile programului" style="--at:${at}"><i class="pin" aria-hidden="true"></i>${PARTS.map(([id, name], i) => `<a class="${i === at ? 'on' : ''}" href="#/program${id ? `/${id}` : ''}" data-part ${i === at ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
  <div class="pad part" data-key="part${at}" data-at="${at}">${inside}</div>`;
}

/** The swap sheet: the two substitutes of a slot, and back to the original. */
export function swapSheet(slotKey: string): string {
  const prog = program();
  const x = prog?.sessions.flatMap((s) => s.exercises).find((y) => y.slotKey === slotKey);
  if (!x) return '';
  const cur = exerciseById(x.exerciseId);
  // one log line per exercise and day: an exercise already in the session is not offered
  const day = prog?.sessions.find((s) => s.exercises.includes(x))?.exercises.map((y) => y.exerciseId) ?? [];
  const extra = cur ? extraSubs(cur).filter((id) => !x.subs.includes(id) && !day.includes(id)) : [];
  const opts = [...x.subs, ...extra].filter((id) => !day.includes(id)).map((id) => exerciseById(id)).filter((e) => e != null);
  const about = (e: Exercise) => {
    const why = state.profile ? whyNot(e, state.profile) : '';
    return why ? `${why.charAt(0).toUpperCase()}${why.slice(1)}.` : e.cues[0] ?? '';
  };
  return `<div class="sheet-in"><h2>Schimbă ${esc(cur?.name ?? '')}</h2><p class="hint">${x.book ? `Înlocuirile sunt cele din tabelul cărții${extra.length ? `, plus ${extra.map((id) => exerciseById(id)?.name ?? '').join(', ')}, adăugat de tine` : ''}.` : 'Același tipar de mișcare, aceleași serii și repetări.'} Schimbi doar dacă ceva doare, nu ai aparatul sau nu îți place: exercițiul ales se ține măcar o lună.</p>
    ${opts.map((e) => `<button class="item" data-pick="${slotKey}|${e.id}"><span class="txt"><b>${esc(e.name)}</b><small>${esc(about(e))}</small></span><span class="end">${SWAP}</span></button>`).join('')}
    ${state.swaps[slotKey] ? `<button class="ghost wide" data-pick="${slotKey}|">${x.book ? 'Revino la varianta dinainte' : 'Revino la alegerea aplicației'}</button>` : ''}
    <button class="ghost wide" data-close>Renunță</button></div>`;
}

export function pickSwap(value: string): void {
  const [slotKey, id] = value.split('|');
  if (!slotKey) return;
  if (id) state.swaps[slotKey] = id;
  else delete state.swaps[slotKey];
  commit();
  toast(id ? `Schimbat cu ${exerciseById(id)?.name ?? id}.` : 'Ai revenit la varianta dinainte.');
  render();
}
