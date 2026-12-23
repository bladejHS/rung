/* Program: the split and why, the block, every session on its day with its prescriptions, what the autopilot changed in this
   block, the weekly volume against Table 8.1, swaps with the two substitutes, and the cardio of the week. */
import { exerciseById, MUSCLE_NAMES, MUSCLES, type Exercise } from '../data/exercises.ts';
import { weekdayOf } from '../logic/dates.ts';
import { TECHNIQUE_NAMES, forWeek, sessionTime, whyNot, type PlannedExercise } from '../logic/generator.ts';
import { CARDIO_NAMES, type Profile } from '../logic/profile.ts';
import { chapterLink } from './book.ts';
import { cardioWeek, CHEVRON, commit, currentWeek, DAY_NAMES, esc, hero, library, picture, program, range, render, situation, state, SWAP, TICK, toast, today, weekPlan } from './core.ts';
import { logKey } from './home.ts';
import { changeHtml } from './pilot.ts';

/** The effort of the first sets, and of the last one when it differs. */
export const effort = (early: string | number, last: string | number, sets: number) => `RPE ${early}${sets > 1 && String(last) !== String(early) ? `, ultima ${last}` : ''}`;

/** Sets and reps big, effort and rest after them; a book program shows its numbers as printed. */
function numbers(x: PlannedExercise): string {
  const e = exerciseById(x.exerciseId);
  const reps = x.book ? x.book.reps : `${range(x.reps)}${e?.timed ? ' s' : ''}`;
  return `<span class="rx"><b>${x.sets} × ${reps}</b><span>${x.book ? effort(x.book.early, x.book.last, x.sets) : effort(x.earlyRpe, x.lastRpe, x.sets)}</span><span>pauză ${x.book ? x.book.rest : range(x.rest, ' min')}</span></span>`;
}

/** Sets on top of the program's own, or under them, said next to the numbers. */
export const shiftText = (x: PlannedExercise) => (x.shift ? `${x.shift > 0 ? '+' : '−'}1 serie, ${x.shift > 0 ? 'pusă' : 'scoasă'} de aplicație` : '');

export const supersetName = (x: PlannedExercise) => (x.superset ? (/^\d$/.test(x.superset) ? `superset ${x.superset}` : 'superset') : '');

export function exerciseLine(x: PlannedExercise, i: number): string {
  const e = exerciseById(x.exerciseId);
  if (!e) return '';
  const notes = [x.superset ? supersetName(x) : '', x.shift ? shiftText(x) : '', x.technique ? `${TECHNIQUE_NAMES[x.technique].name} pe ultima serie` : '', x.book?.swapped ? `schimbat: ${x.book.swapped}` : ''].filter(Boolean);
  return `<li class="ex ${x.superset ? 'ss' : ''}" style="--i:${i}"><a href="#/ex/${e.id}"><b>${esc(e.name)}${x.role === 'primary' ? ' <em>principal</em>' : ''}</b>${numbers(x)}${notes.map((n) => `<small class="note">${esc(n.charAt(0).toUpperCase() + n.slice(1))}</small>`).join('')}</a>
    ${x.subs.length ? `<button class="round" data-swap="${x.slotKey}" aria-label="Schimbă ${esc(e.name)}">${SWAP}</button>` : ''}</li>`;
}

/** What the autopilot changed in the exercises of this block. */
function changedNow(): string {
  const from = situation()?.block ?? '';
  const list = state.auto.changes.filter((c) => (c.kind === 'swap' || c.kind === 'sets') && !c.undone && c.date >= from).reverse();
  return list.length ? `<section class="sect" data-in><h2>Schimbat în blocul acesta</h2>${list.map(changeHtml).join('')}</section>` : '';
}

function cardioHtml(p: Profile): string {
  const rows = cardioWeek().map((c) => `<div class="item ${c.done ? 'done' : ''}"><span class="txt"><b>${CARDIO_NAMES[c.kind]}</b><small>${DAY_NAMES[weekdayOf(c.date)]}${c.done ? ', făcut' : ''}</small></span><span class="end">${c.done ? TICK : ''}<b>${c.minutes}</b> min</span></div>`).join('');
  const day = p.job === 'desk' ? 'Cu un job la birou, cardio-ul aduce mai mult, așa că ai o ședință în plus.' : p.job === 'physical' ? 'Cu muncă fizică grea ajunge mai puțin cardio.' : '';
  const knee = p.kneeSensitive ? ' Fără impact: alergarea și săriturile se bat cap în cap cu genunchii și cu ziua de Legs.' : '';
  return `<section class="sect" data-in><h2>Cardio, așezat pe zile</h2>${rows}
    <p class="hint">Ritm ușor, constant, după greutăți sau în zilele libere; înainte de sală, doar 5–10 minute de încălzire. Minutele cresc cu câte cinci pe săptămână. ${day}${knee} Când forța, energia sau cheful scad, aplicația taie întâi de aici. Intervalele intense sunt la alegerea ta: cel mult 1–2 pe săptămână, sub 30 de minute.</p></section>`;
}

export function programHtml(): string {
  const prog = program();
  const p = state.profile;
  if (!prog || !p) return '';
  const w = currentWeek(), plan = weekPlan();
  const blocks = Array.from({ length: prog.blockWeeks }, (_, i) => `<b class="${i + 1 < w.week ? 'on' : i + 1 === w.week ? 'on now' : ''} ${i + 1 === prog.blockWeeks ? 'light' : ''}" style="--i:${i}"><span>${i + 1}</span></b>`).join('');
  const dayText = (id: string, weekday: number) => {
    const d = plan.find((x) => x.id === id);
    if (d?.done) return `${DAY_NAMES[weekdayOf(d.date)]}, ${state.logs[logKey(d.date, id)] ? 'făcut' : 'făcut din programul dinainte'}`;
    return d?.moved ? (d.date ? `${DAY_NAMES[weekdayOf(d.date)]}, în loc de ${(DAY_NAMES[weekday] ?? '').toLowerCase()}` : 'Nu mai încape săptămâna asta') : DAY_NAMES[weekday] ?? '';
  };
  // one already done this week opens on its own day, with what was logged
  const doneOn = (id: string) => { const d = plan.find((x) => x.id === id && x.done); return d && state.logs[logKey(d.date, id)] ? `/${d.date}` : ''; };
  const open = [...plan].filter((d) => !d.done && d.date).sort((x, y) => x.date.localeCompare(y.date))[0]?.id;
  const sessions = prog.sessions.map((s, i) => {
    const d = plan.find((x) => x.id === s.id), done = !!d?.done;
    return `<details class="plate plan ${done ? 'done' : ''} ${d?.date === today() ? 'now' : ''}" data-in data-key="${s.id}" style="--i:${i}" ${s.id === open ? 'open' : ''}><summary><span class="thumb">${picture(s.photo)}${done ? TICK : ''}</span>
      <span class="txt"><small>${dayText(s.id, s.weekday)}</small><b>${esc(s.name)}</b><small>${esc(s.focus)}</small></span>${CHEVRON}</summary>
      <ul class="exs">${s.exercises.map((x, j) => exerciseLine(forWeek(x, w, prog.blockWeeks), j)).join('')}</ul>
      <a class="${s.id === open ? 'primary' : 'ghost'} wide" data-carry href="#/session/${s.id}${doneOn(s.id)}">${done ? 'Vezi ce ai notat' : 'Deschide antrenamentul'}</a><p class="hint center">${sessionTime(s)}, ${s.exercises.length} exerciții</p></details>`;
  }).join('');
  const counted = MUSCLES.filter((m) => prog.volume[m].target[1] > 0);
  // one scale for all of them: the bars can be compared with each other
  const max = Math.max(...counted.flatMap((m) => [prog.volume[m].target[1], prog.volume[m].sets]));
  const vol = counted.map((m) => {
    const v = prog.volume[m];
    const ok = v.sets >= v.target[0] - 1 && v.sets <= v.target[1] + 1;
    return `<div class="vol ${ok ? '' : 'off'}"><span class="name">${MUSCLE_NAMES[m]}</span><div class="bar"><i class="band" style="left:${(v.target[0] / max) * 100}%;width:${((v.target[1] - v.target[0]) / max) * 100}%"></i><i class="val" style="width:${(v.sets / max) * 100}%"></i></div><b>${String(v.sets).replace('.', ',')}</b></div>`;
  }).join('');
  const book = prog.book;
  const block = book
    ? 'Cifrele rămân cele din tabel în fiecare săptămână, iar aplicația îți propune o repetare sau puțină greutate în plus. A opta săptămână e mai ușoară, după capitolul 13; la două semne de oboseală, descărcarea pornește singură mai devreme.'
    : 'Prima săptămână intri cu RPE cu 1 mai mic. Urmează construcția; în săptămâna de vârf izolarea merge până la eșec. Ultima e descărcare: cam 40% mai puține serii, RPE cu 2 mai mic.';
  const mine = library.pack && !state.auto.program ? '<button class="ghost small" data-letpick>Lasă aplicația să aleagă</button>' : '';
  const source = book
    ? `<div class="btns" data-in><a class="ghost small" href="#/bp/${book.n}">Tabelul din carte</a><a class="ghost small" href="#/books">Alege alt program</a>${mine}</div>`
    : library.pack ? `<div class="btns" data-in><a class="ghost small" href="#/books">Programele din carte</a>${mine}</div>`
      : '<a class="plate locked" data-in href="#/books"><b>Cartea e încuiată pe acest telefon</b><p class="hint">Cu codul ei, trec singur pe programul din carte care ți se potrivește.</p></a>';
  const notes = [...(w.deload ? ['Săptămâna asta e descărcare: seriile, efortul și greutățile propuse sunt deja mai mici. Pleci mai odihnit în blocul următor.'] : []), ...prog.notes];
  return `${hero('rack', prog.split.name, esc(prog.split.why.replace(/ · /g, ', ')), book ? `Programul ${book.n} din carte` : `Blocul ${w.block}`)}
  <div class="pad">
    ${source}
    <section class="sect" data-in><h2>${w.deload ? 'Săptămână de descărcare' : `Săptămâna ${w.week} din ${prog.blockWeeks}`}</h2><div class="weeks" role="img" aria-label="Săptămâna ${w.week} din ${prog.blockWeeks}">${blocks}</div>
      <p class="hint">${block}</p></section>
    ${changedNow()}
    <section class="sect plans"><h2 data-in>Antrenamentele</h2>${sessions}${notes.map((n) => `<p class="aside" data-in>${esc(n)}</p>`).join('')}</section>
    <section class="sect" data-in><h2>Volum pe săptămână</h2><p class="hint">Serii grele pe grupă, față de intervalul din tabel pentru nivelul tău, arătat ca o bandă. Bicepsul și tricepsul se numără doar din izolare.</p>${vol}</section>
    ${cardioHtml(p)}
    ${chapterLink(8, 'Volumul: câte serii pe săptămână')}
    ${chapterLink(13, 'Periodizarea: blocuri și descărcări')}
  </div>`;
}

/** The swap sheet: the two substitutes of a slot, and back to the original. */
export function swapSheet(slotKey: string): string {
  const prog = program();
  const x = prog?.sessions.flatMap((s) => s.exercises).find((y) => y.slotKey === slotKey);
  if (!x) return '';
  const cur = exerciseById(x.exerciseId);
  // one log line per exercise and day: an exercise already in the session is not offered
  const day = prog?.sessions.find((s) => s.exercises.includes(x))?.exercises.map((y) => y.exerciseId) ?? [];
  const opts = x.subs.filter((id) => !day.includes(id)).map((id) => exerciseById(id)).filter((e) => e != null);
  const about = (e: Exercise) => {
    const why = state.profile ? whyNot(e, state.profile) : '';
    return why ? `${why.charAt(0).toUpperCase()}${why.slice(1)}.` : e.cues[0] ?? '';
  };
  return `<div class="sheet-in"><h2>Schimbă ${esc(cur?.name ?? '')}</h2><p class="hint">${x.book ? 'Înlocuirile sunt cele din tabelul cărții.' : 'Același tipar de mișcare, aceleași serii și repetări.'} Schimbi doar dacă ceva doare, nu ai aparatul sau nu îți place: exercițiul ales se ține măcar o lună.</p>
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
