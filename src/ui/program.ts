/* Program: the split and why, the block, every session with its prescriptions, the weekly volume against Table 8.1,
   swaps with the two substitutes, and the cardio plan of chapter 14. */
import { exerciseById, MUSCLE_NAMES, MUSCLES } from '../data/exercises.ts';
import { ROLE_NAMES, TECHNIQUE_NAMES, forWeek, type PlannedExercise } from '../logic/generator.ts';
import { CARDIO_NAMES, type Profile } from '../logic/profile.ts';
import { commit, currentWeek, DAY_NAMES, esc, hero, program, range, render, state, toast } from './core.ts';

export function exerciseLine(x: PlannedExercise, swap = true): string {
  const e = exerciseById(x.exerciseId);
  if (!e) return '';
  const t = x.technique ? `<em class="tech">${esc(TECHNIQUE_NAMES[x.technique].name)} pe ultima serie</em>` : '';
  return `<li class="ex"><a href="#/ex/${e.id}" class="ex-main"><b>${esc(e.name)}</b>
      <span>${x.sets} × ${range(x.reps)} · RPE ${x.earlyRpe}${x.sets > 1 && x.lastRpe !== x.earlyRpe ? ` → ${x.lastRpe}` : ''} · pauză ${range(x.rest, ' min')}${x.superset ? ' · superset' : ''}</span>${t}</a>
    ${swap && x.subs.length ? `<button class="ghost small" data-swap="${x.slotKey}" aria-label="Schimbă exercițiul">⇄</button>` : ''}
    <span class="role ${x.role}">${ROLE_NAMES[x.role]}</span></li>`;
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
  const sessions = prog.sessions.map((s, i) => `<section class="card session rise" style="--i:${i}"><div class="row"><div><span class="kicker">${DAY_NAMES[s.weekday]}</span><h2>${esc(s.name)}</h2><p class="hint">${esc(s.focus)} · ~${s.minutes} min</p></div>
      <a class="primary small" href="#/session/${s.id}">Deschide</a></div><ul class="ex-list">${s.exercises.map((x) => exerciseLine(forWeek(x, w, prog.blockWeeks))).join('')}</ul></section>`).join('');
  const vol = MUSCLES.filter((m) => prog.volume[m].target[1] > 0).map((m) => {
    const v = prog.volume[m];
    const max = Math.max(v.target[1] + 4, v.sets + 2);
    const ok = v.sets >= v.target[0] - 1 && v.sets <= v.target[1] + 1;
    return `<div class="vol ${ok ? '' : 'off'}"><span>${MUSCLE_NAMES[m]}</span><div class="bar"><i class="band" style="left:${(v.target[0] / max) * 100}%;width:${((v.target[1] - v.target[0]) / max) * 100}%"></i><i class="val" style="width:${(v.sets / max) * 100}%"></i></div><b>${String(v.sets).replace('.', ',')}</b></div>`;
  }).join('');
  return `${hero('machine', `Bloc ${w.block} · ${w.label}`, prog.split.name, esc(prog.split.why))}
  <div class="pad">
    <section class="card rise"><div class="row"><h3>Blocul de ${prog.blockWeeks} săptămâni</h3><span class="pill">săptămâna ${w.week}</span></div><div class="weeks">${blocks}</div>
      <p class="hint">Prima săptămână intri cu RPE cu 1 mai mic. Urmează construcția; în săptămâna de vârf izolarea merge până la eșec. Ultima e descărcare: cam 40% mai puține serii, RPE cu 2 mai mic.</p></section>
    ${w.deload ? '<p class="coach rise">Săptămâna asta e descărcare: mai puține serii, departe de eșec, greutăți cu 5–10% mai mici. Pleci mai odihnit în blocul următor.</p>' : ''}
    ${prog.notes.map((n) => `<p class="coach rise">${esc(n)}</p>`).join('')}
    ${sessions}
    <section class="card rise"><h2>Volum pe săptămână</h2><p class="hint">Serii grele pe grupă, față de intervalul din tabel pentru nivelul tău (banda deschisă). Bicepsul și tricepsul se numără doar din izolare.</p>${vol}</section>
    ${cardioPlan(p)}
  </div>`;
}

/** The swap sheet: the two substitutes of a slot, and back to the original. */
export function swapSheet(slotKey: string): string {
  const prog = program();
  const x = prog?.sessions.flatMap((s) => s.exercises).find((y) => y.slotKey === slotKey);
  if (!x) return '';
  const cur = exerciseById(x.exerciseId);
  const opts = x.subs.map((id) => exerciseById(id)).filter((e) => e != null);
  return `<div class="sheet-in"><h3>Schimbă ${esc(cur?.name ?? '')}</h3><p class="hint">Același tipar de mișcare, aceleași serii și repetări. Schimbi doar dacă ceva doare, nu ai aparatul sau nu îți place: exercițiul ales se ține măcar o lună.</p>
    ${opts.map((e) => `<button class="opt-btn" data-pick="${slotKey}|${e.id}"><b>${esc(e.name)}</b><small>${esc(e.cues[0] ?? '')}</small></button>`).join('')}
    ${state.swaps[slotKey] ? `<button class="ghost wide" data-pick="${slotKey}|">Revino la alegerea aplicației</button>` : ''}
    <button class="ghost wide" data-close>Renunță</button></div>`;
}

export function pickSwap(value: string): void {
  const [slotKey, id] = value.split('|');
  if (!slotKey) return;
  if (id) state.swaps[slotKey] = id;
  else delete state.swaps[slotKey];
  commit();
  toast(id ? `Schimbat cu ${exerciseById(id)?.name ?? id}.` : 'Ai revenit la alegerea aplicației.');
  render();
}
