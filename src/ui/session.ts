/* The session: the general warm-up, then each exercise with its ramp sets, what was lifted last time, the target, the
   sets to log, the weight corrected from the RPE of the set just done, and the rest timer that starts by itself.
   Everything is saved as it is typed, and the session closes itself after its last set. */
import { exerciseById, type Exercise } from '../data/exercises.ts';
import { many } from '../logic/autopilot.ts';
import { daysBetween } from '../logic/dates.ts';
import { forWeek, ROLE_NAMES, sessionTime, TECHNIQUE_NAMES, warmupSets, type PlannedExercise, type WeekPlan } from '../logic/generator.ts';
import type { Profile } from '../logic/profile.ts';
import { correctSet, easeOff, lastDone, loadOf, suggestNext, type Done, type SetLog, type Suggestion } from '../logic/progress.ts';
import type { SessionLog } from '../logic/store.ts';
import { commit, currentWeek, dateRo, esc, go, hero, n1, parseNum, program, range, state, toast, today } from './core.ts';
import { logKey } from './home.ts';
import { shiftText, supersetName } from './program.ts';
import { SIGNS_AFTER, signChips } from './recovery.ts';

/** "60 kg × 10, 9, 8", or each set with its own weight when it changed. */
function setsText(sets: SetLog[], unit: string, kgName: string): string {
  const same = sets.every((s) => s.kg === sets[0]?.kg);
  const kg = (v: number) => (v > 0 ? `${n1(v)} ${kgName} × ` : '');
  return same ? `${kg(sets[0]?.kg ?? 0)}${sets.map((s) => s.reps).join(', ')} ${unit}` : sets.map((s) => `${kg(s.kg)}${s.reps}`).join(' · ');
}

function logFor(id: string, date: string, create: boolean): SessionLog | undefined {
  const key = logKey(date, id);
  if (!state.logs[key] && create) {
    const w = currentWeek();
    state.logs[key] = { sessionId: id, date, week: w.week, block: w.block, entries: [], done: false, light: w.deload, note: '' };
  }
  return state.logs[key];
}

/** The day a session counts for. One opened ahead of its day is logged on the day it is really done. */
const dayFor = (arg?: string) => (arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) && arg < today() ? arg : today());

/** What to lift now: the next step, or 10% less in a deload and after more than three weeks without the exercise.
 *  `usual` is the exercise as an ordinary week has it. */
function suggestion(e: Exercise, x: PlannedExercise, usual: PlannedExercise, before: Done | undefined, date: string, w: WeekPlan, p: Profile): Suggestion {
  const away = before ? daysBetween(before.date, date) : 0;
  if (before && w.deload) return easeOff(e, usual, before.sets, p, 'Descărcare');
  if (before && away > 21) return easeOff(e, usual, before.sets, p, `După ${many(Math.floor(away / 7), 'săptămână', 'săptămâni')} fără exercițiul acesta`);
  return suggestNext(e, x, before?.sets, p.dbMax);
}

const RPE_OPTIONS = [5, 6, 7, 7.5, 8, 8.5, 9, 9.5, 10];

/** The prescription as chips: the book's own numbers, or the app's. */
function chips(x: PlannedExercise, unit: string): string {
  if (x.book) return `<span><b>${x.sets}</b> serii</span><span><b>${x.book.reps}</b>${/s$/.test(x.book.reps) ? '' : ' rep.'}</span><span>RPE <b>${x.book.early} → ${x.book.last}</b></span><span>pauză <b>${x.book.rest}</b></span>${x.book.time ? `<span><b>${x.book.time}</b> min în total</span>` : ''}`;
  return `<span><b>${x.sets}</b> serii</span><span><b>${range(x.reps)}</b> ${unit}</span><span>RPE <b>${x.earlyRpe}${x.sets > 1 && x.lastRpe !== x.earlyRpe ? `→${x.lastRpe}` : ''}</b></span><span><b>${range(x.rest)}</b> min</span>`;
}

function exerciseCard(x: PlannedExercise, usual: PlannedExercise, i: number, log: SessionLog | undefined, date: string, w: WeekPlan, partners: string[]): string {
  const e = exerciseById(x.exerciseId);
  if (!e || !state.profile) return '';
  const before = lastDone(x, Object.values(state.logs), program()?.sessions ?? [], date);
  const prev = before?.sets;
  const sug = suggestion(e, x, usual, before, date, w, state.profile);
  const logged = log?.entries.find((y) => y.exerciseId === e.id)?.sets ?? [];
  const work = sug.kg ?? prev?.[0]?.kg ?? 0;
  const body = state.profile.weightKg, kgName = e.assisted ? 'kg ajutor' : 'kg';
  const ramps = work <= 0 ? [] : e.assisted
    ? warmupSets(loadOf(e, work, body), x.warmups, 0).map((r) => ({ ...r, kg: Math.round((body - r.kg) / e.step) * e.step }))
    : warmupSets(work, x.warmups, e.step || 2.5);
  const rows = Array.from({ length: x.sets }, (_, j) => {
    const s = logged[j];
    const last = j === x.sets - 1;
    const rpeTarget = last ? x.lastRpe : x.earlyRpe;
    return `<div class="set ${s && s.reps > 0 ? 'done' : ''}" data-ex="${e.id}" data-i="${j}" data-rpe="${rpeTarget}">
      <span class="n">${j + 1}</span>
      <input inputmode="decimal" name="kg" placeholder="${sug.kg != null ? n1(sug.kg) : 'kg'}" value="${s && s.kg ? n1(s.kg) : ''}" aria-label="${e.assisted ? 'Kilograme de ajutor' : 'Kilograme'}, seria ${j + 1}">
      <input inputmode="numeric" name="reps" placeholder="${esc(sug.reps)}" value="${s && s.reps ? s.reps : ''}" aria-label="Repetări, seria ${j + 1}">
      <select name="rpe" aria-label="RPE, seria ${j + 1}"><option value="">RPE ${n1(rpeTarget)}</option>${RPE_OPTIONS.map((r) => `<option value="${r}" ${s?.rpe === r ? 'selected' : ''}>${String(r).replace('.', ',')}</option>`).join('')}</select>
      <button class="tick" data-tick="${Math.round(((x.rest[0] + (x.rest[1] - x.rest[0]) * 0.25) * 60))}" aria-label="Serie făcută">✓</button></div>`;
  }).join('');
  const unit = e.timed ? 's' : 'rep.';
  const pairText = partners.length ? `<p class="pairs">Alternezi cu ${partners.map((n) => esc(n)).join(' și ')}: o serie aici, apoi una dincolo.</p>` : '';
  return `<section class="card exc rise ${x.superset ? 'ss' : ''}" style="--i:${i}" id="ex-${e.id}" ${x.superset ? `data-ss="${esc(x.superset)}"` : ''}>
    <div class="row"><div><span class="kicker">${i + 1} · ${ROLE_NAMES[x.role]}${x.superset ? ` · ${supersetName(x)}` : ''}</span><h2><a href="#/ex/${e.id}">${esc(e.name)}</a></h2>${x.book?.en ? `<small class="en">${esc(x.book.en)}</small>` : ''}</div>${x.subs.length ? `<button class="ghost small" data-swap="${x.slotKey}" aria-label="Schimbă exercițiul">⇄</button>` : ''}</div>
    <div class="rx">${chips(x, unit)}${e.timed ? '' : '<span>coborâre <b>1–3 s</b></span>'}</div>
    ${x.shift ? `<p class="mine">${shiftText(x)}</p>` : ''}
    ${pairText}
    ${before ? `<p class="last">Data trecută, ${esc(dateRo(before.date))}: <b>${setsText(before.sets, unit, kgName)}</b></p>` : ''}
    <p class="sug">${esc(sug.note)}</p>
    ${x.role === 'primary' ? '<a class="brace" href="#/technique">Înainte de fiecare serie: <b>umeri · șolduri · inspiri · încordezi</b></a>' : ''}
    ${x.technique ? `<p class="tech"><b>${esc(TECHNIQUE_NAMES[x.technique].name)}:</b> ${esc(TECHNIQUE_NAMES[x.technique].how)}</p>` : ''}
    ${e.focus ? `<p class="focus">${esc(e.focus)}</p>` : ''}
    ${ramps.length ? `<div class="ramps"><span>Încălzire specifică</span>${ramps.map((r) => `<i>${n1(r.kg)} ${kgName} × ${r.reps}</i>`).join('')}</div>` : x.warmups > 0 ? `<div class="ramps"><span>Încălzire specifică</span><i>${x.warmups} ${x.warmups === 1 ? 'serie ușoară' : 'serii, la 45–85% din greutatea de lucru'}</i></div>` : ''}${x.book ? `<p class="hint">În carte: ${x.book.warmups} serii de încălzire.</p>` : ''}
    <div class="sets"><div class="set head"><span></span><span>${kgName}</span><span>${unit}</span><span>RPE</span><span></span></div>${rows}</div>
    <p class="coach" data-fix aria-live="polite" hidden></p>
  </section>`;
}

export function sessionHtml(id: string, dateArg?: string): string {
  const prog = program();
  const s = prog?.sessions.find((x) => x.id === id);
  if (!prog || !s) return '<div class="pad gone"><p>Antrenamentul acesta nu mai e în programul de acum.</p><a class="primary wide" href="#/home">Înapoi la Azi</a></div>';
  const date = dayFor(dateArg);
  const planned = dateArg && dateArg > date ? dateArg : date;
  const w = currentWeek();
  const log = logFor(s.id, date, false);
  const list = s.exercises.map((x) => forWeek(x, w, prog.blockWeeks));
  return `${hero(s.photo, `${dateRo(planned, { weekday: 'long', day: 'numeric', month: 'long' })} · ${w.label}`, s.name, `${esc(s.focus)} · ${sessionTime(s)}`)}
  <div class="pad session-view">
    ${planned > date ? '<p class="coach rise">E planificat mai târziu, dar îl poți face și azi: restul săptămânii se așază singur după el.</p>' : ''}
    <section class="card warm rise"><h3>Încălzire generală · 5–10 min</h3><p class="hint">Cardio ușor (bicicletă, eliptică, mers), apoi câte 10 pe parte: balansuri de brațe, cercuri de brațe, balansuri de picior înainte–înapoi și lateral. Opțional, 15 rotații externe la scripete pe fiecare braț.</p></section>
    ${w.deload ? '<p class="coach rise">Descărcare: seriile, efortul și greutățile de mai jos sunt deja mai mici. Nicio serie până la eșec.</p>' : ''}
    ${list.map((x, i) => exerciseCard(x, s.exercises[i] ?? x, i, log, date, w, x.superset ? list.filter((y) => y !== x && y.superset === x.superset).map((y) => exerciseById(y.exerciseId)?.name ?? '') : [])).join('')}
    <label class="field rise">Notă<textarea name="note" rows="2" data-note placeholder="Cum a mers, ce a durut, ce schimbi">${esc(log?.note ?? '')}</textarea></label>
    <section class="card rise"><h3>Simți ceva din astea?</h3><p class="hint">Bifezi doar dacă e cazul. La două semne deodată, descărcarea pornește singură.</p><div class="chips">${signChips(SIGNS_AFTER)}</div></section>
    <button class="primary wide rise" data-finish>${finishText(!!log?.done)}</button>
  </div>`;
}

const finishText = (done: boolean) => (done ? 'Salvat · înapoi la Azi' : 'Termină antrenamentul');

const setsIn = (log: SessionLog) => log.entries.reduce((n, e) => n + e.sets.filter((x) => x.reps > 0).length, 0);

/** The screen stays on while a session is open: between sets nobody wants to unlock the phone. */
let awake: WakeLockSentinel | null = null;
export async function keepAwake(on: boolean): Promise<void> {
  try {
    if (!on) { const held = awake; awake = null; await held?.release(); }
    else if ('wakeLock' in navigator && document.visibilityState === 'visible' && (!awake || awake.released)) awake = await navigator.wakeLock.request('screen');
  } catch { awake = null; /* low battery or not allowed: the screen dims as usual */ }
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

/** The set just done sets the weight of the next ones: kept, or moved by 5–10% when its RPE missed the target. */
function correctNext(row: HTMLElement): void {
  const e = exerciseById(row.dataset['ex'] ?? '');
  const card = row.closest<HTMLElement>('.exc');
  const out = card?.querySelector<HTMLElement>('[data-fix]');
  if (!e || !card || !out || !state.profile) return;
  const set = readRow(row);
  const left = [...card.querySelectorAll<HTMLElement>('.set[data-ex]')].slice(Number(row.dataset['i'] ?? 0) + 1).filter((r) => !r.classList.contains('done'));
  const fix = set.reps > 0 && left.length ? correctSet(e, set.kg, set.rpe, Number(row.dataset['rpe']), state.profile.dbMax) : null;
  out.textContent = fix?.note ?? '';
  out.hidden = !fix;
  const kg = fix?.kg ?? set.kg;
  if (kg > 0) for (const r of left) { const input = r.querySelector<HTMLInputElement>('[name="kg"]'); if (input) input.placeholder = n1(kg); }
}

/** After a set in a superset, the partner with the fewest sets done comes into view. */
function nextInSuperset(row: HTMLElement, root: HTMLElement): void {
  const card = row.closest<HTMLElement>('[data-ss]');
  if (!card) return;
  const all = [...root.querySelectorAll<HTMLElement>('[data-ss]')].filter((c) => c.dataset['ss'] === card.dataset['ss']);
  const left = (c: HTMLElement) => c.querySelectorAll('.set[data-ex]:not(.done)').length;
  const at = all.indexOf(card);
  const order = [...all.slice(at + 1), ...all.slice(0, at)].filter((c) => left(c) > 0);
  const next = order.sort((a, b) => left(b) - left(a))[0];
  if (next && left(next) >= left(card)) next.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
}

export function sessionBind(id: string, dateArg?: string): void {
  const date = dayFor(dateArg);
  const root = document.querySelector<HTMLElement>('.session-view');
  if (!root) return;
  /** After the last set there is nothing left to ask: the session is saved as done. */
  const closeIfFull = () => {
    const log = logFor(id, date, false);
    if (!log || log.done || root.querySelector('.set[data-ex]:not(.done)')) return;
    log.done = true;
    commit();
    stopRest();
    const button = root.querySelector('[data-finish]');
    if (button) button.textContent = finishText(true);
    toast('Toate seriile sunt notate: antrenamentul s-a salvat singur.');
  };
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
    correctNext(row);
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
    if (row) { store(row); closeIfFull(); }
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
      nextInSuperset(row, root);
      closeIfFull();
      return;
    }
    if (t.closest('[data-finish]')) {
      const log = logFor(id, date, false), sets = log ? setsIn(log) : 0;
      if (!log || !sets) { toast('Notează cel puțin o serie.'); return; }
      const first = !log.done;
      log.done = true;
      commit();
      stopRest();
      if (first) toast(`Gata: ${many(sets, 'serie notată', 'serii notate')}. Data viitoare îți propun greutățile.`);
      go('home');
    }
  });
}
