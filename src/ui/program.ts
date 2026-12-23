/* Program: the split and why, the block, every session with its prescriptions, what to rotate at the end of a block,
   the weekly volume against Table 8.1, swaps with the two substitutes, and the cardio plan of chapter 14. */
import { exerciseById, MUSCLE_NAMES, MUSCLES } from '../data/exercises.ts';
import { ROLE_NAMES, TECHNIQUE_NAMES, forWeek, sessionTime, type PlannedExercise, type Program, type WeekPlan } from '../logic/generator.ts';
import { CARDIO_NAMES, type Profile } from '../logic/profile.ts';
import { ROTATE_AFTER, weeksInUse } from '../logic/progress.ts';
import { chapterLink } from './book.ts';
import { commit, currentWeek, DAY_NAMES, esc, hero, library, program, range, render, state, toast, today } from './core.ts';

/** Sets, reps, effort and rest in one line; a book program shows its numbers as printed. */
function numbers(x: PlannedExercise): string {
  if (x.book) return `${x.sets} × ${x.book.reps} · RPE ${x.book.early} → ${x.book.last} · pauză ${x.book.rest}`;
  const e = exerciseById(x.exerciseId);
  return `${x.sets} × ${range(x.reps)}${e?.timed ? ' s' : ''} · RPE ${x.earlyRpe}${x.sets > 1 && x.lastRpe !== x.earlyRpe ? ` → ${x.lastRpe}` : ''} · pauză ${range(x.rest, ' min')}`;
}

export const supersetName = (x: PlannedExercise) => (x.superset ? (/^\d$/.test(x.superset) ? `superset ${x.superset}` : 'superset') : '');

export function exerciseLine(x: PlannedExercise, swap = true): string {
  const e = exerciseById(x.exerciseId);
  if (!e) return '';
  const t = x.technique ? `<em class="tech">${esc(TECHNIQUE_NAMES[x.technique].name)} pe ultima serie</em>` : '';
  const en = x.book?.en ? `<small class="en">${esc(x.book.en)}</small>` : '';
  return `<li class="ex"><a href="#/ex/${e.id}" class="ex-main"><b>${esc(e.name)}</b>${en}
      <span>${numbers(x)}</span>${t}${x.book?.swapped ? `<em class="mine">Schimbat: ${esc(x.book.swapped)}</em>` : ''}</a>
    ${swap && x.subs.length ? `<button class="ghost small" data-swap="${x.slotKey}" aria-label="Schimbă exercițiul">⇄</button>` : ''}
    <span class="role ${x.role === 'primary' ? 'lead' : ''}">${ROLE_NAMES[x.role]}${x.superset ? ` · ${supersetName(x)}` : ''}</span></li>`;
}

/** Rung 4 at the end of a block: accessories that have been in long enough to swap for a variation; the main lifts stay. */
function rotation(prog: Program, p: Profile, w: WeekPlan): string {
  if (!w.deload && !(w.week === 1 && w.block > 1)) return '';
  const min = ROTATE_AFTER[p.level];
  const seen = new Set<string>();
  const due = prog.sessions.flatMap((s) => s.exercises).filter((x) => {
    if (x.role === 'primary' || !x.subs.length || seen.has(x.exerciseId)) return false;
    seen.add(x.exerciseId);
    return true;
  }).map((x) => ({ x, weeks: weeksInUse(Object.values(state.logs).filter((l) => l.entries.some((e) => e.exerciseId === x.exerciseId)).map((l) => l.date), today()) }))
    .filter((r) => r.weeks >= min).sort((a, b) => b.weeks - a.weeks);
  const often = p.level === 'beginner' ? '3–6 luni' : '2–6 luni';
  return `<section class="card rise"><h2>Ce rotești la blocul nou</h2><p class="hint">Mișcările de bază rămân. La nivelul tău, un exercițiu ajutător se schimbă la ${often}: unul-două odată, niciodată tot programul.</p>
    ${due.length ? due.map((r) => `<div class="line"><span>${esc(exerciseById(r.x.exerciseId)?.name ?? '')}<br><small>de ${r.weeks} săptămâni</small></span><button class="ghost small" data-swap="${r.x.slotKey}">Schimbă ⇄</button></div>`).join('') : '<p class="coach">Nimic de rotit acum: exercițiile nu au stat destul în program. Continuă cu ele.</p>'}</section>`;
}

function cardioPlan(p: Profile): string {
  const kinds = p.cardio.length ? p.cardio.map((k) => CARDIO_NAMES[k]).join(', ') : 'bicicletă sau mers înclinat';
  const liss = p.goal === 'fatloss' ? '3–4 ori' : p.goal === 'strength' ? '2 ori' : '2–3 ori';
  const desk = p.job === 'desk' ? 'Cu un job la birou, cardio-ul aduce mai mult: sănătate și capacitate de lucru.' : 'Ai deja multă mișcare: cardio-ul rămâne la minimum.';
  const knee = p.kneeSensitive ? ' Fără impact: alergarea și sporturile cu sărituri se bat cap în cap cu genunchii și cu ziua de picioare.' : '';
  return `<section class="card rise"><h2>Cardio</h2>
    <div class="line"><span>Ușor, constant (LISS)</span><b>${liss} pe săptămână, 30–60 min</b></div>
    <div class="line"><span>Intervale (HIIT)</span><b>cel mult 1–2, sub 30 min</b></div>
    <div class="line"><span>Ce faci</span><b>${esc(kinds)}</b></div>
    <p class="hint">După antrenamentul de forță sau în zilele libere; înainte de sală doar 5–10 minute de încălzire. Pentru slăbit, LISS și HIIT dau același rezultat la aceleași calorii. ${desk}${knee} Dacă forța, energia sau cheful scad, tai întâi din cardio.</p></section>`;
}

export function programHtml(): string {
  const prog = program();
  const p = state.profile;
  if (!prog || !p) return '';
  const w = currentWeek();
  const blocks = Array.from({ length: prog.blockWeeks }, (_, i) => {
    const n = i + 1;
    const cls = n === w.week ? 'now' : n < w.week ? 'past' : '';
    return `<div class="wk ${cls} ${n === prog.blockWeeks ? 'deload' : ''}"><b>${n === prog.blockWeeks ? 'D' : n}</b></div>`;
  }).join('');
  const sessions = prog.sessions.map((s, i) => `<section class="card session rise" style="--i:${i}"><div class="row"><div><span class="kicker">${DAY_NAMES[s.weekday]}</span><h2>${esc(s.name)}</h2><p class="hint">${esc(s.focus)} · ${sessionTime(s)}</p></div>
      <a class="primary small" href="#/session/${s.id}">Deschide</a></div><ul class="ex-list">${s.exercises.map((x) => exerciseLine(forWeek(x, w, prog.blockWeeks))).join('')}</ul></section>`).join('');
  const vol = MUSCLES.filter((m) => prog.volume[m].target[1] > 0).map((m) => {
    const v = prog.volume[m];
    const max = Math.max(v.target[1] + 4, v.sets + 2);
    const ok = v.sets >= v.target[0] - 1 && v.sets <= v.target[1] + 1;
    return `<div class="vol ${ok ? '' : 'off'}"><span>${MUSCLE_NAMES[m]}</span><div class="bar"><i class="band" style="left:${(v.target[0] / max) * 100}%;width:${((v.target[1] - v.target[0]) / max) * 100}%"></i><i class="val" style="width:${(v.sets / max) * 100}%"></i></div><b>${String(v.sets).replace('.', ',')}</b></div>`;
  }).join('');
  const book = prog.book;
  const block = book
    ? 'Cifrele rămân cele din tabel în fiecare săptămână: tu adaugi o repetare sau puțină greutate. A opta săptămână e mai ușoară, după capitolul 13; dacă apar semnele din Recuperare, o faci mai devreme.'
    : 'Prima săptămână intri cu RPE cu 1 mai mic. Urmează construcția; în săptămâna de vârf izolarea merge până la eșec. Ultima e descărcare: cam 40% mai puține serii, RPE cu 2 mai mic.';
  const source = book
    ? `<div class="btns rise"><a class="ghost small" href="#/bp/${book.n}">Tabelul din carte</a><a class="ghost small" href="#/books">Alt program</a><button class="ghost small" data-unfollow>Programul aplicației</button></div>`
    : `<a class="card booklink rise" href="#/books"><span class="kicker">${library.pack ? 'Din carte · capitolul 15' : 'Cartea e încuiată'}</span><b>Urmează unul dintre cele 20 de programe din carte</b></a>`;
  return `${hero('machine', book ? `Programul ${book.n} din carte · ${w.label}` : `Bloc ${w.block} · ${w.label}`, prog.split.name, esc(prog.split.why))}
  <div class="pad">
    ${source}
    <section class="card rise"><div class="row"><h3>Blocul de ${prog.blockWeeks} săptămâni</h3><span class="pill">săptămâna ${w.week}</span></div><div class="weeks">${blocks}</div>
      <p class="hint">${block}</p></section>
    ${w.deload ? '<p class="coach rise">Săptămâna asta e descărcare: mai puține serii, departe de eșec, greutăți cu 5–10% mai mici. Pleci mai odihnit în blocul următor.</p>' : ''}
    ${rotation(prog, p, w)}
    ${prog.notes.map((n) => `<p class="coach rise">${esc(n)}</p>`).join('')}
    ${sessions}
    <section class="card rise"><h2>Volum pe săptămână</h2><p class="hint">Serii grele pe grupă, față de intervalul din tabel pentru nivelul tău (banda deschisă). Bicepsul și tricepsul se numără doar din izolare.</p>${vol}</section>
    ${cardioPlan(p)}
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
  return `<div class="sheet-in"><h3>Schimbă ${esc(cur?.name ?? '')}</h3><p class="hint">${x.book ? 'Înlocuirile sunt cele din tabelul cărții.' : 'Același tipar de mișcare, aceleași serii și repetări.'} Schimbi doar dacă ceva doare, nu ai aparatul sau nu îți place: exercițiul ales se ține măcar o lună.</p>
    ${opts.map((e) => `<button class="opt-btn" data-pick="${slotKey}|${e.id}"><b>${esc(e.name)}</b><small>${esc(e.cues[0] ?? '')}</small></button>`).join('')}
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
