/* Program: the split and why, the block, every session on its day with its prescriptions, what the autopilot changed in this
   block, the weekly volume against Table 8.1, swaps with the two substitutes, and the cardio of the week. */
import { exerciseById, MUSCLE_NAMES, MUSCLES, type Exercise } from '../data/exercises.ts';
import { weekdayOf } from '../logic/dates.ts';
import { ROLE_NAMES, TECHNIQUE_NAMES, forWeek, sessionTime, whyNot, type PlannedExercise } from '../logic/generator.ts';
import { CARDIO_NAMES, type Profile } from '../logic/profile.ts';
import { chapterLink } from './book.ts';
import { cardioWeek, commit, currentWeek, DAY_NAMES, esc, hero, library, program, range, render, situation, state, toast, weekPlan } from './core.ts';
import { logKey } from './home.ts';
import { changeHtml } from './pilot.ts';

/** Sets, reps, effort and rest in one line; a book program shows its numbers as printed. */
function numbers(x: PlannedExercise): string {
  if (x.book) return `${x.sets} × ${x.book.reps} · RPE ${x.book.early} → ${x.book.last} · pauză ${x.book.rest}`;
  const e = exerciseById(x.exerciseId);
  return `${x.sets} × ${range(x.reps)}${e?.timed ? ' s' : ''} · RPE ${x.earlyRpe}${x.sets > 1 && x.lastRpe !== x.earlyRpe ? ` → ${x.lastRpe}` : ''} · pauză ${range(x.rest, ' min')}`;
}

/** Sets on top of the program's own, or under them, said next to the numbers. */
export const shiftText = (x: PlannedExercise) => (x.shift ? `${x.shift > 0 ? '+' : '−'}1 serie, ${x.shift > 0 ? 'pusă' : 'scoasă'} de aplicație` : '');

export const supersetName = (x: PlannedExercise) => (x.superset ? (/^\d$/.test(x.superset) ? `superset ${x.superset}` : 'superset') : '');

export function exerciseLine(x: PlannedExercise, swap = true): string {
  const e = exerciseById(x.exerciseId);
  if (!e) return '';
  const t = x.technique ? `<em class="tech">${esc(TECHNIQUE_NAMES[x.technique].name)} pe ultima serie</em>` : '';
  const en = x.book?.en ? `<small class="en">${esc(x.book.en)}</small>` : '';
  return `<li class="ex"><a href="#/ex/${e.id}" class="ex-main"><b>${esc(e.name)}</b>${en}
      <span>${numbers(x)}</span>${x.shift ? `<em class="mine">${shiftText(x)}</em>` : ''}${t}${x.book?.swapped ? `<em class="mine">Schimbat: ${esc(x.book.swapped)}</em>` : ''}</a>
    ${swap && x.subs.length ? `<button class="ghost small" data-swap="${x.slotKey}" aria-label="Schimbă exercițiul">⇄</button>` : ''}
    <span class="role ${x.role === 'primary' ? 'lead' : ''}">${ROLE_NAMES[x.role]}${x.superset ? ` · ${supersetName(x)}` : ''}</span></li>`;
}

/** What the autopilot changed in the exercises of this block. */
function changedNow(): string {
  const from = situation()?.block ?? '';
  const list = state.auto.changes.filter((c) => (c.kind === 'swap' || c.kind === 'sets') && !c.undone && c.date >= from).reverse();
  return list.length ? `<section class="card pilot rise"><h2>Schimbat în blocul acesta</h2>${list.map(changeHtml).join('')}</section>` : '';
}

function cardioHtml(p: Profile): string {
  const rows = cardioWeek().map((c) => `<div class="line"><span>${DAY_NAMES[weekdayOf(c.date)]}${c.done ? ', făcut' : ''}</span><b>${CARDIO_NAMES[c.kind]}, ${c.minutes} min</b></div>`).join('');
  const day = p.job === 'desk' ? 'Cu un job la birou, cardio-ul aduce mai mult, așa că ai o ședință în plus.' : p.job === 'physical' ? 'Cu muncă fizică grea ajunge mai puțin cardio.' : '';
  const knee = p.kneeSensitive ? ' Fără impact: alergarea și săriturile se bat cap în cap cu genunchii și cu ziua de picioare.' : '';
  return `<section class="card rise"><h2>Cardio, așezat pe zile</h2>${rows}
    <p class="hint">Ritm ușor, constant, după greutăți sau în zilele libere; înainte de sală, doar 5–10 minute de încălzire. Minutele cresc cu câte cinci pe săptămână. ${day}${knee} Când forța, energia sau cheful scad, aplicația taie întâi de aici. Intervalele intense sunt la alegerea ta: cel mult 1–2 pe săptămână, sub 30 de minute.</p></section>`;
}

export function programHtml(): string {
  const prog = program();
  const p = state.profile;
  if (!prog || !p) return '';
  const w = currentWeek(), plan = weekPlan();
  const blocks = Array.from({ length: prog.blockWeeks }, (_, i) => {
    const n = i + 1;
    const cls = n === w.week ? 'now' : n < w.week ? 'past' : '';
    return `<div class="wk ${cls} ${n === prog.blockWeeks ? 'deload' : ''}"><b>${n === prog.blockWeeks ? 'D' : n}</b></div>`;
  }).join('');
  const dayText = (id: string, weekday: number) => {
    const d = plan.find((x) => x.id === id);
    if (d?.done) return `${DAY_NAMES[weekdayOf(d.date)]}, ${state.logs[logKey(d.date, id)] ? 'făcut' : 'făcut din programul dinainte'}`;
    return d?.moved ? (d.date ? `${DAY_NAMES[weekdayOf(d.date)]}, în loc de ${(DAY_NAMES[weekday] ?? '').toLowerCase()}` : 'Nu mai încape săptămâna asta') : DAY_NAMES[weekday] ?? '';
  };
  // one already done this week opens on its own day, with what was logged
  const doneOn = (id: string) => { const d = plan.find((x) => x.id === id && x.done); return d && state.logs[logKey(d.date, id)] ? `/${d.date}` : ''; };
  const sessions = prog.sessions.map((s, i) => `<section class="card session rise" style="--i:${i}"><div class="row"><div><span class="kicker">${dayText(s.id, s.weekday)}</span><h2>${esc(s.name)}</h2><p class="hint">${esc(s.focus)} · ${sessionTime(s)}</p></div>
      <a class="primary small" href="#/session/${s.id}${doneOn(s.id)}">Deschide</a></div><ul class="ex-list">${s.exercises.map((x) => exerciseLine(forWeek(x, w, prog.blockWeeks))).join('')}</ul></section>`).join('');
  const vol = MUSCLES.filter((m) => prog.volume[m].target[1] > 0).map((m) => {
    const v = prog.volume[m];
    const max = Math.max(v.target[1] + 4, v.sets + 2);
    const ok = v.sets >= v.target[0] - 1 && v.sets <= v.target[1] + 1;
    return `<div class="vol ${ok ? '' : 'off'}"><span>${MUSCLE_NAMES[m]}</span><div class="bar"><i class="band" style="left:${(v.target[0] / max) * 100}%;width:${((v.target[1] - v.target[0]) / max) * 100}%"></i><i class="val" style="width:${(v.sets / max) * 100}%"></i></div><b>${String(v.sets).replace('.', ',')}</b></div>`;
  }).join('');
  const book = prog.book;
  const block = book
    ? 'Cifrele rămân cele din tabel în fiecare săptămână, iar aplicația îți propune o repetare sau puțină greutate în plus. A opta săptămână e mai ușoară, după capitolul 13; la două semne de oboseală, descărcarea pornește singură mai devreme.'
    : 'Prima săptămână intri cu RPE cu 1 mai mic. Urmează construcția; în săptămâna de vârf izolarea merge până la eșec. Ultima e descărcare: cam 40% mai puține serii, RPE cu 2 mai mic.';
  const mine = library.pack && !state.auto.program ? '<button class="ghost small" data-letpick>Lasă aplicația să aleagă</button>' : '';
  const source = book
    ? `<div class="btns rise"><a class="ghost small" href="#/bp/${book.n}">Tabelul din carte</a><a class="ghost small" href="#/books">Alege alt program</a>${mine}</div>`
    : library.pack ? `<div class="btns rise"><a class="ghost small" href="#/books">Programele din carte</a>${mine}</div>`
      : '<a class="card booklink rise" href="#/books"><span class="kicker">Cartea e încuiată pe acest telefon</span><b>Cu codul ei, trec singur pe programul din carte care ți se potrivește</b></a>';
  return `${hero('machine', book ? `Programul ${book.n} din carte · ${w.label}` : `Bloc ${w.block} · ${w.label}`, prog.split.name, esc(prog.split.why))}
  <div class="pad">
    ${source}
    <section class="card rise"><div class="row"><h3>Blocul de ${prog.blockWeeks} săptămâni</h3><span class="pill">săptămâna ${w.week}</span></div><div class="weeks">${blocks}</div>
      <p class="hint">${block}</p></section>
    ${w.deload ? '<p class="coach rise">Săptămâna asta e descărcare: seriile, efortul și greutățile propuse sunt deja mai mici. Pleci mai odihnit în blocul următor.</p>' : ''}
    ${changedNow()}
    ${prog.notes.map((n) => `<p class="coach rise">${esc(n)}</p>`).join('')}
    ${sessions}
    <section class="card rise"><h2>Volum pe săptămână</h2><p class="hint">Serii grele pe grupă, față de intervalul din tabel pentru nivelul tău (banda deschisă). Bicepsul și tricepsul se numără doar din izolare.</p>${vol}</section>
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
  return `<div class="sheet-in"><h3>Schimbă ${esc(cur?.name ?? '')}</h3><p class="hint">${x.book ? 'Înlocuirile sunt cele din tabelul cărții.' : 'Același tipar de mișcare, aceleași serii și repetări.'} Schimbi doar dacă ceva doare, nu ai aparatul sau nu îți place: exercițiul ales se ține măcar o lună.</p>
    ${opts.map((e) => `<button class="opt-btn" data-pick="${slotKey}|${e.id}"><b>${esc(e.name)}</b><small>${esc(about(e))}</small></button>`).join('')}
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
