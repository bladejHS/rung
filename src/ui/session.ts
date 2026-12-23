/* The session: the general warm-up, then each exercise with its ramp sets, the target from the last time, the sets to
   log and the rest timer that starts by itself after each set. Everything is saved as it is typed. */
import { exerciseById } from '../data/exercises.ts';
import { forWeek, TECHNIQUE_NAMES, warmupSets, type PlannedExercise } from '../logic/generator.ts';
import { suggestNext, type SetLog } from '../logic/progress.ts';
import type { SessionLog } from '../logic/store.ts';
import { commit, currentWeek, dateRo, esc, go, hero, n1, parseNum, program, range, render, state, toast, today } from './core.ts';
import { logKey } from './home.ts';

/** The last logged sets of an exercise before a date. */
export function lastSets(exerciseId: string, before: string): SetLog[] | undefined {
  const logs = Object.values(state.logs).filter((l) => l.date < before).sort((a, b) => b.date.localeCompare(a.date));
  for (const l of logs) {
    const e = l.entries.find((x) => x.exerciseId === exerciseId && x.sets.some((s) => s.reps > 0));
    if (e) return e.sets.filter((s) => s.reps > 0);
  }
  return undefined;
}

function logFor(id: string, date: string, create: boolean): SessionLog | undefined {
  const key = logKey(date, id);
  if (!state.logs[key] && create) {
    const w = currentWeek();
    state.logs[key] = { sessionId: id, date, week: w.week, block: w.block, entries: [], done: false, note: '' };
  }
  return state.logs[key];
}

const RPE_OPTIONS = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];

function exerciseCard(x: PlannedExercise, i: number, log: SessionLog | undefined, date: string): string {
  const e = exerciseById(x.exerciseId);
  if (!e || !state.profile) return '';
  const prev = lastSets(e.id, date);
  const sug = suggestNext(e, x, prev, state.profile.dbMax);
  const logged = log?.entries.find((y) => y.exerciseId === e.id)?.sets ?? [];
  const work = sug.kg ?? prev?.[0]?.kg ?? 0;
  const ramps = work > 0 ? warmupSets(work, x.warmups, e.step || 2.5) : [];
  const rows = Array.from({ length: x.sets }, (_, j) => {
    const s = logged[j];
    const last = j === x.sets - 1;
    const rpeTarget = last ? x.lastRpe : x.earlyRpe;
    return `<div class="set ${s && s.reps > 0 ? 'done' : ''}" data-ex="${e.id}" data-i="${j}">
      <span class="n">${j + 1}</span>
      <input inputmode="decimal" name="kg" placeholder="${sug.kg != null ? n1(sug.kg) : 'kg'}" value="${s && s.kg ? n1(s.kg) : ''}" aria-label="Kilograme, seria ${j + 1}">
      <input inputmode="numeric" name="reps" placeholder="${esc(sug.reps)}" value="${s && s.reps ? s.reps : ''}" aria-label="Repetări, seria ${j + 1}">
      <select name="rpe" aria-label="RPE, seria ${j + 1}"><option value="">RPE ${rpeTarget}</option>${RPE_OPTIONS.map((r) => `<option value="${r}" ${s?.rpe === r ? 'selected' : ''}>${String(r).replace('.', ',')}</option>`).join('')}</select>
      <button class="tick" data-tick="${Math.round(((x.rest[0] + (x.rest[1] - x.rest[0]) * 0.25) * 60))}" aria-label="Serie făcută">✓</button></div>`;
  }).join('');
  return `<section class="card exc rise" style="--i:${i}" id="ex-${e.id}">
    <div class="row"><div><span class="kicker">${i + 1} · ${x.role === 'primary' ? 'Principal' : x.role === 'secondary' ? 'Secundar' : 'Izolare'}${x.superset ? ' · superset' : ''}</span><h2><a href="#/ex/${e.id}">${esc(e.name)}</a></h2></div></div>
    <div class="rx"><span><b>${x.sets}</b> serii</span><span><b>${range(x.reps)}</b> rep.</span><span>RPE <b>${x.earlyRpe}${x.sets > 1 && x.lastRpe !== x.earlyRpe ? `→${x.lastRpe}` : ''}</b></span><span><b>${range(x.rest)}</b> min</span></div>
    <p class="sug">${esc(sug.note)}</p>
    ${x.technique ? `<p class="tech"><b>${esc(TECHNIQUE_NAMES[x.technique].name)}:</b> ${esc(TECHNIQUE_NAMES[x.technique].how)}</p>` : ''}
    ${e.focus ? `<p class="focus">${esc(e.focus)}</p>` : ''}
    ${ramps.length ? `<div class="ramps"><span>Încălzire specifică</span>${ramps.map((r) => `<i>${n1(r.kg)} kg × ${r.reps}</i>`).join('')}</div>` : x.warmups > 0 ? `<div class="ramps"><span>Încălzire specifică</span><i>${x.warmups} ${x.warmups === 1 ? 'serie ușoară' : 'serii, la 45–85% din greutatea de lucru'}</i></div>` : ''}
    <div class="sets"><div class="set head"><span></span><span>kg</span><span>rep.</span><span>RPE</span><span></span></div>${rows}</div>
  </section>`;
}

export function sessionHtml(id: string, dateArg?: string): string {
  const prog = program();
  const s = prog?.sessions.find((x) => x.id === id);
  if (!prog || !s) return '<div class="pad"><p>Sesiunea nu există.</p></div>';
  const date = dateArg && /^\d{4}-\d{2}-\d{2}$/.test(dateArg) ? dateArg : today();
  const w = currentWeek();
  const log = logFor(s.id, date, false);
  const list = s.exercises.map((x) => forWeek(x, w, prog.blockWeeks));
  return `${hero(s.photo, `${dateRo(date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${w.label}`, s.name, `${esc(s.focus)} · ~${s.minutes} min`)}
  <div class="pad session-view">
    <section class="card warm rise"><h3>Încălzire generală · 5–10 min</h3><p class="hint">Cardio ușor (bicicletă, eliptică, mers), apoi 10 balansuri de brațe și cercuri pe fiecare parte, 10 balansuri de picior înainte–înapoi și lateral. Înainte de seriile grele: umerii strânși, șoldurile strânse, inspiri, blochezi (Tehnică → Pilonul).</p></section>
    ${w.deload ? '<p class="coach rise">Descărcare: fără eșec, greutăți cu 5–10% mai mici. Seriile sunt deja reduse.</p>' : ''}
    ${list.map((x, i) => exerciseCard(x, i, log, date)).join('')}
    <label class="field rise">Notă<textarea name="note" rows="2" data-note placeholder="Cum a mers, ce a durut, ce schimbi">${esc(log?.note ?? '')}</textarea></label>
    <button class="primary wide rise" data-finish>${log?.done ? 'Salvat · actualizează' : 'Termină antrenamentul'}</button>
  </div>`;
}

let timer = 0;
let ends = 0;
let total = 0;

function beep(): void {
  try {
    const ac = new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 880; g.gain.value = 0.08;
    o.connect(g).connect(ac.destination);
    o.start(); o.stop(ac.currentTime + 0.25);
  } catch { /* no audio: the vibration and the screen still tell */ }
  navigator.vibrate?.([120, 80, 120]);
}

function paintTimer(): void {
  const el = document.getElementById('rest');
  if (!el) return;
  const left = Math.max(0, Math.round((ends - Date.now()) / 1000));
  if (!ends) { el.classList.remove('on'); return; }
  el.classList.add('on');
  const t = el.querySelector<HTMLElement>('b');
  if (t) t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  el.style.setProperty('--p', String(total ? 1 - left / total : 1));
  if (left === 0) { ends = 0; window.clearInterval(timer); beep(); el.classList.add('end'); window.setTimeout(() => el.classList.remove('on', 'end'), 2500); }
}

export function startRest(sec: number): void {
  total = sec; ends = Date.now() + sec * 1000;
  window.clearInterval(timer);
  timer = window.setInterval(paintTimer, 250);
  paintTimer();
}

export function stopRest(): void { ends = 0; window.clearInterval(timer); paintTimer(); }
export const addRest = (sec: number) => { if (ends) { ends += sec * 1000; total += sec; paintTimer(); } };

function readRow(row: HTMLElement): SetLog {
  const val = (n: string) => row.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${n}"]`)?.value ?? '';
  const rpe = parseNum(val('rpe'));
  return { kg: parseNum(val('kg')), reps: Math.round(parseNum(val('reps'))), rpe: rpe > 0 ? rpe : null };
}

export function sessionBind(id: string, dateArg?: string): void {
  const date = dateArg && /^\d{4}-\d{2}-\d{2}$/.test(dateArg) ? dateArg : today();
  const root = document.querySelector<HTMLElement>('.session-view');
  if (!root) return;
  const store = (row: HTMLElement) => {
    const exId = row.dataset['ex'] ?? '';
    const i = Number(row.dataset['i'] ?? 0);
    const log = logFor(id, date, true);
    if (!log) return;
    let entry = log.entries.find((x) => x.exerciseId === exId);
    if (!entry) { entry = { exerciseId: exId, sets: [] }; log.entries.push(entry); }
    while (entry.sets.length <= i) entry.sets.push({ kg: 0, reps: 0, rpe: null });
    entry.sets[i] = readRow(row);
    row.classList.toggle('done', entry.sets[i].reps > 0);
    commit();
  };
  root.addEventListener('change', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.matches('[data-note]') && t instanceof HTMLTextAreaElement) {
      const log = logFor(id, date, true);
      if (log) { log.note = t.value.slice(0, 500); commit(); }
      return;
    }
    const row = t.closest<HTMLElement>('.set[data-ex]');
    if (row) store(row);
  });
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLElement)) return;
    const tick = t.closest<HTMLElement>('[data-tick]');
    if (tick) {
      const row = tick.closest<HTMLElement>('.set[data-ex]');
      if (!row) return;
      // an empty row takes the suggested numbers: one tap for a set done as planned
      row.querySelectorAll<HTMLInputElement>('input').forEach((inp) => {
        if (!inp.value && /^\d+([.,]\d+)?$/.test(inp.placeholder)) inp.value = inp.placeholder;
        if (!inp.value && inp.name === 'reps') inp.value = inp.placeholder.replace(/[^\d].*$/, '');
      });
      store(row);
      startRest(Number(tick.dataset['tick'] ?? 90));
      return;
    }
    if (t.closest('[data-finish]')) {
      const log = logFor(id, date, true);
      if (!log) return;
      const sets = log.entries.reduce((n, e) => n + e.sets.filter((x) => x.reps > 0).length, 0);
      if (!sets) { toast('Notează cel puțin o serie.'); return; }
      log.done = true;
      commit();
      stopRest();
      toast(`Gata: ${sets} serii notate. Data viitoare îți propun greutățile.`);
      go('home');
      render();
    }
  });
}
