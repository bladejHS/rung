/* The session: one exercise open at a time, with what to lift now, what was lifted last time and the sets to log. A set
   takes one tap; the rest starts by itself and asks how hard the set was, and the answer corrects the next one. When an
   exercise is done it folds and the next opens. Everything is saved as it is typed, and after the last set the session
   closes itself. */
import { barOf, exerciseById, type Exercise } from '../data/exercises.ts';
import { TECHNIQUES } from '../data/techniques.ts';
import { many } from '../logic/autopilot.ts';
import { forWeek, restOf, sessionTime, warmupSets, type PlannedExercise, type WeekPlan } from '../logic/generator.ts';
import { nextTime } from '../logic/nexttime.ts';
import { correctSet, lastDone, loadOf, recordsIn, type SetLog } from '../logic/progress.ts';
import type { SessionLog } from '../logic/store.ts';
import { beyondHtml, dropNow, suitsHtml } from './advanced.ts';
import { CHEVRON, commit, count, currentWeek, dateRo, esc, go, hero, heroPhoto, kilos, n1, parseNum, program, range, state, SWAP, TICK, toast, today, weekPlan, words } from './core.ts';
import { dayOf, doneIn, logKey } from './home.ts';
import { fold, haptic, still, watch } from './motion.ts';
import { shiftText } from './program.ts';
import { SIGNS_AFTER, signChips } from './recovery.ts';

/** "60 kg × 10, 9, 8", or each set with its own weight when it changed. */
function setsText(sets: SetLog[], unit: string, kgName: string): string {
  const same = sets.every((s) => s.kg === sets[0]?.kg);
  const kg = (v: number) => (v > 0 ? `${kilos(v)} ${kgName} × ` : '');
  return same ? `${kg(sets[0]?.kg ?? 0)}${sets.map((s) => s.reps).join(', ')} ${unit}` : sets.map((s) => `${kg(s.kg)}${s.reps}`).join(', ');
}

function logFor(id: string, date: string, create: boolean): SessionLog | undefined {
  const key = logKey(date, id);
  if (!state.logs[key] && create) {
    const w = currentWeek(date);
    state.logs[key] = { sessionId: id, date, week: w.week, block: w.block, entries: [], done: false, light: w.deload, note: '' };
  }
  return state.logs[key];
}

/** The day a session counts for. One opened ahead of its day is logged on the day it is really done. */
const dayFor = (arg?: string) => (arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) && arg < today() ? arg : today());

const RPE_OPTIONS = [5, 6, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const unitOf = (e: Exercise) => (e.timed ? 's' : 'rep.');
const kgOf = (e: Exercise) => (e.assisted ? 'kg ajutor' : 'kg');
const isNumber = (text: string) => /^\d+([.,]\d+)?$/.test(text);

/** What cannot be a real set: a comma that slipped, or two numbers typed as one. */
function strange(e: Exercise, set: SetLog): string {
  if (set.kg < 0 || set.kg > 600) return `Verifică greutatea: ${kilos(set.kg)} kg.`;
  return set.reps < 0 || set.reps > (e.timed ? 900 : 200) ? `Verifică ${e.timed ? 'secundele' : 'repetările'}: ${set.reps}.` : '';
}

/** The prescription in numbers, the effort of the last set on its own when it differs: the book's own, or the app's. A set
 *  alone, as in a deload, is the last one. */
function spec(x: PlannedExercise, e: Exercise): string {
  const fact = (value: string, label: string) => `<div><dt>${esc(label)}</dt><dd class="${value.length > 5 ? 'long' : ''}">${esc(value)}</dd></div>`;
  const rpe = (early: string, last: string) => (x.sets > 1 && early !== last ? `${fact(early, 'RPE')}${fact(last, 'la ultima')}` : fact(last, 'RPE'));
  const sets = fact(String(x.sets), x.sets === 1 ? 'serie' : 'serii'), r = restOf(x), pause = fact(r.value, r.unit === 's' ? 'sec pauză' : 'min pauză');
  if (!x.book) return `${sets}${fact(range(x.reps), e.timed ? 'secunde' : 'repetări')}${rpe(n1(x.earlyRpe), n1(x.lastRpe))}${pause}`;
  const { reps, early, last } = x.book;
  return `${sets}${fact(reps.replace(/ ?s$/, ''), /s$/.test(reps) ? 'secunde' : 'repetări')}${rpe(early, last)}${pause}`;
}

const inShort = (x: PlannedExercise, e: Exercise) => `${x.sets} × ${x.book ? x.book.reps : `${range(x.reps)}${e.timed ? ' s' : ''}`}`;

/** The steps that keep the set honest, folded until they are needed. */
function howTo(x: PlannedExercise, e: Exercise, light: boolean): string {
  return `<details class="how"><summary><b>Cum se face</b>${CHEVRON}</summary><div class="how-in">
    ${x.role === 'primary' ? '<a class="brace" href="#/technique">Înainte de fiecare serie: umeri, șolduri, inspiri, încordezi.</a>' : ''}
    ${e.focus ? `<p class="focus">${esc(e.focus)}</p>` : ''}
    <ul class="bpoints">${e.cues.map((c) => `<li>${esc(c)}</li>`).join('')}${e.timed ? '' : '<li>Coborâre controlată, 1–3 secunde.</li>'}</ul>
    ${x.book ? `<p class="hint">În carte: ${x.book.warmups === '1' ? 'o serie' : `${x.book.warmups} serii`} de încălzire${x.book.time ? `, cam ${x.book.time} minute pentru tot exercițiul` : ''}.</p>` : ''}
    ${x.technique || light ? '' : suitsHtml(e)}
    <div class="btns"><a class="ghost small" href="#/ex/${e.id}">Fișa exercițiului</a>${x.subs.length ? `<button class="ghost small" data-swap="${x.slotKey}">${SWAP}Schimbă exercițiul</button>` : ''}</div></div></details>`;
}

interface Row { x: PlannedExercise; usual: PlannedExercise; i: number; open: boolean; partners: string[]; place: '' | 'first' | 'mid' | 'last' }

function exerciseCard({ x, usual, i, open, partners, place }: Row, log: SessionLog | undefined, date: string, w: WeekPlan): string {
  const e = exerciseById(x.exerciseId);
  if (!e || !state.profile) return '';
  const before = lastDone(x, Object.values(state.logs), program()?.sessions ?? [], date);
  const prev = before?.sets;
  const sug = nextTime(e, x, usual, before, date, w.deload, state.profile);
  const logged = log?.entries.find((y) => y.exerciseId === e.id)?.sets ?? [];
  const work = sug.kg ?? prev?.[0]?.kg ?? 0;
  const body = state.profile.weightKg, kgName = kgOf(e), unit = unitOf(e);
  const ramps = work <= 0 ? [] : e.assisted
    ? warmupSets(loadOf(e, work, body), x.warmups, 0).map((r) => ({ ...r, kg: Math.round((body - r.kg) / e.step) * e.step }))
    : warmupSets(work, x.warmups, e.step || 2.5, barOf(e));
  const pause = Math.round((x.rest[0] + (x.rest[1] - x.rest[0]) * 0.25) * 60);
  const targetOf = (j: number) => (j >= x.sets - 1 ? x.lastRpe : x.earlyRpe);
  // the sets left go on from the last one done today: the same weight, or the one its RPE asked for
  const made = logged.reduce((n, s, j) => (s.reps > 0 ? j + 1 : n), 0), lastSet = logged[made - 1];
  const going = lastSet ? correctSet(e, lastSet.kg, lastSet.rpe, targetOf(made - 1), state.profile.dbMax)?.kg ?? lastSet.kg : 0;
  const next = lastSet && (going > 0 || e.body) ? going : sug.kg;
  // a set the program no longer asks for stays on the screen as long as it is in the log
  const rows = Array.from({ length: Math.max(x.sets, made) }, (_, j) => {
    const s = logged[j], on = !!s && s.reps > 0;
    const target = targetOf(j);
    return `<div class="set ${on ? 'done' : ''} ${x.technique && j === x.sets - 1 ? 'more' : ''} ${j >= x.sets ? 'extra' : ''}" data-ex="${e.id}" data-i="${j}" data-rpe="${target}">
      <span class="n">${j + 1}</span>
      <input inputmode="decimal" name="kg" autocomplete="off" placeholder="${next != null ? kilos(next) : 'kg'}" value="${s && s.kg ? kilos(s.kg) : ''}" aria-label="${e.assisted ? 'Kilograme de ajutor' : 'Kilograme'}, seria ${j + 1}">
      <input inputmode="numeric" name="reps" autocomplete="off" placeholder="${esc(sug.reps)}" value="${s && s.reps ? s.reps : ''}" aria-label="${e.timed ? 'Secunde' : 'Repetări'}, seria ${j + 1}">
      <select name="rpe" aria-label="RPE, seria ${j + 1}"><option value="">${n1(target)}</option>${RPE_OPTIONS.map((r) => `<option value="${r}" ${s?.rpe === r ? 'selected' : ''}>${n1(r)}</option>`).join('')}</select>
      <button class="tick" data-tick="${pause}" aria-pressed="${on}" aria-label="Seria ${j + 1} făcută">${TICK}</button></div>`;
  }).join('');
  const done = logged.filter((s) => s.reps > 0), full = done.length >= x.sets;
  const easy = ramps.length ? ramps.map((r, j) => `<i>${kilos(r.kg)}${j ? '' : ` ${kgName}`} × ${r.reps}</i>`).join('')
    : x.warmups > 0 ? `<i>${work > 0 ? 'o serie ușoară, fără greutate' : x.warmups === 1 ? 'o serie ușoară' : `${x.warmups} serii, la 45–85% din greutatea de lucru`}</i>` : '';
  return `<details class="exc ${full ? 'full' : ''} ${place}" id="ex-${e.id}" data-key="${x.slotKey}|${e.id}" data-in ${x.superset ? `data-ss="${esc(x.superset)}"` : ''} data-short="${esc(inShort(x, e))}" ${x.technique ? `data-then="${esc(TECHNIQUES[x.technique].name.toLowerCase())}"` : ''} ${open ? 'open' : ''}>
    <summary><span class="no"><b>${i + 1}</b>${TICK}</span><span class="txt"><b>${esc(e.name)}</b><small data-sum>${esc(done.length ? setsText(done, unit, kgName) : inShort(x, e))}</small></span>${CHEVRON}</summary>
    <div class="exc-in">
      <dl class="spec">${spec(x, e)}</dl>
      ${partners.length ? `<p class="pairs">Superset: o serie aici, apoi una la ${partners.map(esc).join(' și la ')}.</p>` : ''}
      ${before ? `<p class="last">Data trecută, ${esc(dateRo(before.date))}: <b>${setsText(before.sets, unit, kgName)}</b></p>` : ''}
      <p class="sug">${esc(sug.note)}</p>
      ${x.shift ? `<p class="hint">${shiftText(x)}.</p>` : ''}
      ${easy ? `<div class="ramps"><span>Încălzire</span>${easy}</div>` : ''}
      <div class="sets"><div class="set head"><span></span><span>${kgName}</span><span>${e.timed ? 'secunde' : 'repetări'}</span><span>RPE</span><span></span></div>${rows}</div>
      <p class="fix" data-fix aria-live="polite" hidden></p>
      ${beyondHtml(x, e, logged[x.sets - 1]?.kg || sug.kg || 0)}
      ${howTo(x, e, w.deload)}
    </div></details>`;
}

const leftIn = (x: PlannedExercise, log: SessionLog | undefined) => Math.max(0, x.sets - (log?.entries.find((y) => y.exerciseId === x.exerciseId)?.sets.filter((s) => s.reps > 0).length ?? 0));

export function sessionHtml(id: string, dateArg?: string): string {
  const prog = program();
  const s = prog?.sessions.find((x) => x.id === id);
  if (!prog || !s) return '<div class="pad gone"><h1>Antrenamentul acesta nu mai e în programul de acum.</h1><a class="primary wide" href="#/home">Înapoi la Azi</a></div>';
  const date = dayFor(dateArg);
  const planned = dateArg && dateArg > date ? dateArg : date;
  const w = currentWeek(date);
  const log = logFor(s.id, date, false);
  const list = s.exercises.map((x) => forWeek(x, w, prog.blockWeeks));
  // logged before the exercise was changed for another one
  const others = (log?.entries ?? []).flatMap((y) => {
    const e = exerciseById(y.exerciseId), sets = y.sets.filter((z) => z.reps > 0);
    return e && sets.length && !list.some((x) => x.exerciseId === e.id) ? [`${e.name}, ${setsText(sets, unitOf(e), kgOf(e))}`] : [];
  });
  const at = log?.done ? undefined : list.find((x) => leftIn(x, log) > 0);
  const isOpen = (x: PlannedExercise) => !!at && (x === at || (!!at.superset && x.superset === at.superset));
  const all = list.map((x, i) => {
    const group = x.superset ? list.filter((y) => y.superset === x.superset) : [];
    const place = group.length < 2 ? '' : group[0] === x ? 'first' : group.at(-1) === x ? 'last' : 'mid';
    return exerciseCard({ x, usual: s.exercises[i] ?? x, i, open: isOpen(x), partners: group.filter((y) => y !== x).map((y) => exerciseById(y.exerciseId)?.name ?? ''), place }, log, date, w);
  }).join('');
  const track = list.map((x) => `<i data-of="${x.exerciseId}" style="--k:${(x.sets - leftIn(x, log)) / x.sets}"></i>`).join('');
  return `${hero(s.photo, s.name, `${esc(s.focus)}, ${sessionTime(s)}`, `${dateRo(planned, { weekday: 'long', day: 'numeric', month: 'long' })}, ${w.label.toLowerCase()}`, 'mid')}
  <div class="pad session-view">
    <div class="track"><div class="track-in" role="img" aria-label="Cât ai făcut din fiecare exercițiu">${track}</div><p data-left>${leftText(list, log)}</p></div>
    ${planned > date ? '<p class="aside" data-in>E planificat mai târziu, dar îl poți face și azi. Restul săptămânii se așază singur după el.</p>' : ''}
    ${w.deload ? '<p class="aside" data-in>Descărcare: seriile, efortul și greutățile de mai jos sunt deja mai mici. Nicio serie până la eșec.</p>' : ''}
    <details class="exc warm" data-in data-key="warm"><summary><span class="no"><b>5′</b></span><span class="txt"><b>Încălzire generală</b><small>5–10 minute, cardio ușor și balansuri</small></span>${CHEVRON}</summary>
      <div class="exc-in"><p>Bicicletă, eliptică sau mers. Apoi câte 10 pe fiecare parte: balansuri de brațe, cercuri de brațe, balansuri de picior înainte și înapoi, apoi lateral. Dacă vrei, 15 rotații externe la scripete pe fiecare braț.</p></div></details>
    ${all}
    ${others.length ? `<p class="aside" data-in>Notat înainte de schimbare: ${esc(others.join('; '))}</p>` : ''}
    <section class="sect" data-in><h2>Cum a mers?</h2><label class="field"><span class="sr">Notă</span><textarea name="note" rows="3" data-note placeholder="Ce a mers bine, ce a durut, ce schimbi">${esc(log?.note ?? '')}</textarea></label>
      <p class="hint">Bifează doar ce simți. La două semne deodată, descărcarea pornește singură.</p><div class="chips">${signChips(SIGNS_AFTER)}</div></section>
    <button class="primary wide" data-finish data-in>${finishText(!!log?.done)}</button>
  </div>`;
}

const finishText = (done: boolean) => (done ? 'Înapoi la Azi' : 'Termină antrenamentul');

function leftText(list: PlannedExercise[], log: SessionLog | undefined): string {
  const sets = list.reduce((n, x) => n + leftIn(x, log), 0);
  return log?.done ? 'Antrenament făcut' : sets ? many(sets, 'serie rămasă', 'serii rămase') : 'Toate seriile sunt făcute';
}

/** The screen stays on while a session is open: between sets nobody wants to unlock the phone. */
let awake: WakeLockSentinel | null = null;
export async function keepAwake(on: boolean): Promise<void> {
  try {
    if (!on) { const held = awake; awake = null; await held?.release(); }
    else if ('wakeLock' in navigator && document.visibilityState === 'visible' && (!awake || awake.released)) awake = await navigator.wakeLock.request('screen');
  } catch { awake = null; /* low battery or not allowed: the screen dims as usual */ }
}

// ---- the rest between sets
let timer = 0;
let ends = 0;
let total = 0;
let hiding = 0;
/** Takes the answer about the set just done; null while there is nothing to answer. */
let rateSet: ((rpe: number) => string) | null = null;

let sound: AudioContext | null = null;
/** Called from the tap on a set: an iPhone lets a page be heard only through a sound started by a tap, and the rest ends long after it. */
function wakeSound(): void {
  try {
    sound ??= new AudioContext();
    if (sound.state !== 'running') void sound.resume().catch(() => { /* not allowed: the screen still tells */ });
  } catch { sound = null; /* no audio on this device */ }
}

/** Nothing to hear until the next set: the sound does not run for nothing. */
const hush = () => { if (!ends) void sound?.suspend().catch(() => { /* already closed */ }); };

function beep(): void {
  if (sound) {
    const o = sound.createOscillator(), g = sound.createGain();
    o.frequency.value = 880; g.gain.value = 0.08;
    o.connect(g).connect(sound.destination);
    o.start(); o.stop(sound.currentTime + 0.25);
    window.setTimeout(hush, 600);
  }
  navigator.vibrate?.([120, 80, 120]);
}

function paintTimer(): void {
  const el = document.getElementById('rest');
  if (!el) return;
  if (!ends) { el.classList.remove('on', 'last'); return; }
  const left = Math.max(0, Math.round((ends - Date.now()) / 1000));
  el.classList.add('on');
  const t = el.querySelector<HTMLElement>('[data-time]'), text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (t && t.textContent !== text) {
    t.textContent = text;
    if (left <= 5 && !still()) t.animate([{ transform: 'scale(1.14)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }
  el.classList.toggle('last', left <= 5);
  el.style.setProperty('--p', String(total ? left / total : 0));
  if (left === 0) {
    ends = 0;
    window.clearInterval(timer);
    beep();
    el.classList.add('end');
    if (t) t.textContent = 'Începe';
    hiding = window.setTimeout(() => el.classList.remove('on', 'end', 'last'), 2600);
  }
}

function startRest(sec: number, next: string, ask: string): void {
  // the last rest may still be saying goodbye
  window.clearTimeout(hiding);
  total = sec; ends = Date.now() + sec * 1000;
  const el = document.getElementById('rest'), line = el?.querySelector('[data-next]'), question = el?.querySelector('[data-ask]');
  el?.classList.remove('end', 'said');
  el?.classList.toggle('quiet', !ask);
  if (line) line.textContent = next;
  if (question && ask) question.textContent = ask;
  window.clearInterval(timer);
  timer = window.setInterval(paintTimer, 250);
  paintTimer();
}

export function stopRest(): void { ends = 0; rateSet = null; window.clearInterval(timer); paintTimer(); hush(); }
export const addRest = (sec: number) => { if (ends) { ends += sec * 1000; total += sec; haptic(); paintTimer(); } };

/** How many reps were left in the tank, tapped during the rest: it becomes the set's RPE and corrects the next set. */
export function rate(rpe: number): void {
  const el = document.getElementById('rest'), out = el?.querySelector('[data-said]');
  if (!rateSet || !el || !out) return;
  out.textContent = rateSet(rpe);
  haptic();
  el.classList.add('said');
}

// ---- logging
function readRow(row: HTMLElement): SetLog {
  const val = (n: string) => row.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${n}"]`)?.value ?? '';
  const rpe = parseNum(val('rpe'));
  return { kg: parseNum(val('kg')), reps: Math.round(parseNum(val('reps'))), rpe: rpe > 0 ? rpe : null };
}

/** The set just done sets the weight of the next ones: kept, or moved by 5–10% when its RPE missed the target. Says what
 *  that means for the next set. */
function correctNext(row: HTMLElement): string {
  const e = exerciseById(row.dataset['ex'] ?? '');
  const card = row.closest<HTMLElement>('.exc');
  const out = card?.querySelector<HTMLElement>('[data-fix]');
  if (!e || !card || !out || !state.profile) return '';
  const set = readRow(row);
  const left = [...card.querySelectorAll<HTMLElement>('.set[data-ex]')].slice(Number(row.dataset['i'] ?? 0) + 1).filter((r) => !r.classList.contains('done'));
  const fix = set.reps > 0 && left.length ? correctSet(e, set.kg, set.rpe, Number(row.dataset['rpe']), state.profile.dbMax) : null;
  out.textContent = fix?.note ?? '';
  out.hidden = !fix;
  const kg = fix?.kg ?? set.kg;
  if (kg > 0 || e.body) for (const r of left) { const input = r.querySelector<HTMLInputElement>('[name="kg"]'); if (input) input.placeholder = kilos(kg); }
  return fix?.note ?? (left.length ? (kg > 0 ? `Notat. Rămâi la ${kilos(kg)} ${kgOf(e)}.` : 'Notat. La fel și seria următoare.') : 'Notat. Data viitoare pornesc de aici.');
}

const cardsIn = (root: HTMLElement) => [...root.querySelectorAll<HTMLDetailsElement>('.exc[id]')];
/** The sets still to do; one the program does not ask for is not missed when it is taken back. */
const undone = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.set[data-ex]:not(.done, .extra)')];

/** The weight field of a set that needs one, while nobody knows it: neither typed nor suggested. */
function noWeight(row: HTMLElement): HTMLInputElement | null {
  const e = exerciseById(row.dataset['ex'] ?? ''), kg = row.querySelector<HTMLInputElement>('[name="kg"]');
  return e && kg && e.step > 0 && !e.body && !kg.value.trim() && !isNumber(kg.placeholder) ? kg : null;
}
const groupOf = (c: HTMLElement, root: HTMLElement) => cardsIn(root).filter((x) => x === c || (!!c.dataset['ss'] && x.dataset['ss'] === c.dataset['ss']));
const reach = (el: HTMLElement, block: ScrollLogicalPosition) => el.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block });

/** The set that follows: the superset partner's when it has as many left, then this exercise's, then the first one left. */
function setAfter(card: HTMLElement, root: HTMLElement): HTMLElement | undefined {
  const group = groupOf(card, root), at = group.findIndex((c) => c === card);
  const partner = [...group.slice(at + 1), ...group.slice(0, Math.max(0, at))].filter((c) => undone(c).length > 0).sort((a, b) => undone(b).length - undone(a).length)[0];
  if (partner && undone(partner).length >= undone(card).length) return undone(partner)[0];
  return undone(card)[0] ?? cardsIn(root).flatMap(undone)[0];
}

function sayNext(from: HTMLElement, row: HTMLElement | undefined): string {
  if (!row) return 'Asta a fost ultima serie';
  const val = (n: string) => { const i = row.querySelector<HTMLInputElement>(`[name="${n}"]`); return i?.value || i?.placeholder || ''; };
  const kg = val('kg'), what = `${/\d/.test(kg) ? `${kg}\u00a0kg\u00a0×\u00a0` : ''}${val('reps')}`;
  const card = row.closest<HTMLElement>('.exc'), then = row.classList.contains('more') ? `, apoi ${card?.dataset['then'] ?? ''}` : '';
  return card === from ? `Urmează seria ${Number(row.dataset['i'] ?? 0) + 1}: ${what}${then}` : `Urmează ${exerciseById(row.dataset['ex'] ?? '')?.name ?? ''}`;
}

/** The lighter weight of a dropset follows the weight written for the last set. */
function paintDrop(card: HTMLElement): void {
  const out = card.querySelector('[data-drop]'), row = card.querySelector<HTMLElement>('.set.more'), input = row?.querySelector<HTMLInputElement>('[name="kg"]'), e = exerciseById(row?.dataset['ex'] ?? '');
  if (out && input && e) out.textContent = dropNow(e, parseNum(input.value || input.placeholder));
}

/** The end of a session: what was done, what was beaten, and what comes next. */
function finale(id: string, date: string): void {
  const s = program()?.sessions.find((x) => x.id === id), log = logFor(id, date, false);
  if (!s || !log || !state.profile || document.querySelector('.finale')) return;
  const { sets, reps } = doneIn(log), moves = log.entries.filter((x) => x.sets.some((y) => y.reps > 0)).length;
  const best = recordsIn(log, Object.values(state.logs), state.profile.weightKg).slice(0, 3);
  const next = weekPlan().filter((d) => !d.done && d.date >= date).sort((a, b) => a.date.localeCompare(b.date))[0], after = program()?.sessions.find((x) => x.id === next?.id);
  const tally = (v: number, one: string, more: string) => `<div><dt>${v === 1 ? one : more}</dt><dd>${count(v)}</dd></div>`;
  const el = document.createElement('div');
  el.className = 'finale';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Antrenament terminat');
  el.innerHTML = `${heroPhoto(s.photo)}<div class="finale-in"><div class="steps" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<b style="--i:${i}"></b>`).join('')}</div>
    <h2 aria-label="${esc(s.name)}, făcut">${words(`${s.name}, făcut`)}</h2>
    <dl class="tally" data-in>${tally(moves, 'exercițiu', 'exerciții')}${tally(sets, 'serie', 'serii')}${tally(reps, 'repetare', 'repetări')}</dl>
    ${best.map((r, i) => `<p class="record" style="--i:${i}"><span>Record la ${esc(r.e.name)}</span><b>${n1(r.max)} kg</b></p>`).join('')}
    <p class="hint">${best.length ? 'Kilogramele sunt maximul estimat din serii. ' : 'Data viitoare îți propun greutățile din ce ai notat azi. '}${after && next ? `Urmează ${esc(after.name)}, ${dayOf(next.date)}.` : 'Săptămâna asta ai terminat sala.'}</p>
    <button class="primary wide" data-leave="#/ziua/${date}">Vezi cum a mers</button><button class="ghost wide" data-stay>Mai notez ceva</button></div>`;
  document.body.append(el);
  haptic('success');
  requestAnimationFrame(() => { el.classList.add('on'); watch(el); el.querySelector<HTMLElement>('[data-leave]')?.focus({ preventScroll: true }); });
  el.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!(t instanceof Element)) return;
    if (t.closest('[data-stay]')) {
      el.classList.remove('on');
      window.setTimeout(() => el.remove(), 420);
      document.querySelector<HTMLElement>('.session-view .sect')?.scrollIntoView({ block: 'start' });
    }
  });
}

export function sessionBind(id: string, dateArg?: string): void {
  const date = dayFor(dateArg);
  const root = document.querySelector<HTMLElement>('.session-view');
  if (!root) return;
  const planned = () => { const w = currentWeek(date), prog = program(); return prog?.sessions.find((x) => x.id === id)?.exercises.map((x) => forWeek(x, w, prog.blockWeeks)) ?? []; };

  /** The exercise's line, its mark and its rung follow the sets. */
  const paint = (card: HTMLElement) => {
    const log = logFor(id, date, false), e = exerciseById(card.querySelector<HTMLElement>('.set[data-ex]')?.dataset['ex'] ?? '');
    if (!e) return;
    const all = card.querySelectorAll('.set[data-ex]:not(.extra)').length, done = log?.entries.find((x) => x.exerciseId === e.id)?.sets.filter((s) => s.reps > 0) ?? [];
    card.classList.toggle('full', undone(card).length === 0);
    const sum = card.querySelector('[data-sum]'), left = root.querySelector('[data-left]');
    if (sum) sum.textContent = done.length ? setsText(done, unitOf(e), kgOf(e)) : card.dataset['short'] ?? '';
    root.querySelector<HTMLElement>(`[data-of="${e.id}"]`)?.style.setProperty('--k', String(Math.min(1, done.length / all)));
    if (left) left.textContent = leftText(planned(), log);
  };

  const sayDone = (log: SessionLog) => {
    const button = root.querySelector('[data-finish]'), left = root.querySelector('[data-left]');
    if (button) button.textContent = finishText(log.done);
    if (left) left.textContent = leftText(planned(), log);
  };

  /** After the last set there is nothing left to ask: the session is saved as done. */
  const closeIfFull = (): boolean => {
    const log = logFor(id, date, false);
    if (!log || undone(root).length) return false;
    if (log.done) return true;
    log.done = true;
    commit();
    stopRest();
    sayDone(log);
    window.setTimeout(() => finale(id, date), still() ? 0 : 900);
    return true;
  };

  const store = (row: HTMLElement): string => {
    const exId = row.dataset['ex'] ?? '', i = Number(row.dataset['i'] ?? 0);
    const log = logFor(id, date, true);
    if (!log) return '';
    let entry = log.entries.find((x) => x.exerciseId === exId);
    if (!entry) { entry = { exerciseId: exId, sets: [] }; log.entries.push(entry); }
    while (entry.sets.length <= i) entry.sets.push({ kg: 0, reps: 0, rpe: null });
    const set = readRow(row);
    entry.sets[i] = set;
    row.classList.toggle('done', set.reps > 0);
    row.querySelector('[data-tick]')?.setAttribute('aria-pressed', String(set.reps > 0));
    // every set taken back: the day is no longer a day of training
    if (log.done && !doneIn(log).sets) { log.done = false; sayDone(log); }
    const said = correctNext(row);
    commit();
    const card = row.closest<HTMLElement>('.exc');
    if (card) { paint(card); paintDrop(card); }
    return said;
  };

  /** A finished exercise folds and the next one opens; in a superset, once both halves are done. */
  const moveOn = (card: HTMLElement, next: HTMLElement | undefined) => {
    const to = next?.closest<HTMLElement>('.exc');
    if (!to || to === card) return;
    const group = groupOf(card, root);
    if (group.some((c) => c === to)) { reach(to, 'center'); return; }
    window.setTimeout(() => {
      for (const c of group) if (c.open) fold(c);
      for (const c of groupOf(to, root)) if (!c.open) fold(c);
      window.setTimeout(() => reach(to, 'start'), still() ? 0 : 320);
    }, still() ? 0 : 480);
  };

  root.addEventListener('change', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.matches('[data-note]') && t instanceof HTMLTextAreaElement) {
      const log = logFor(id, date, true);
      if (log) { log.note = t.value.slice(0, 500); commit(); }
      return;
    }
    const row = t.closest<HTMLElement>('.set[data-ex]'), e = exerciseById(row?.dataset['ex'] ?? ''), kg = row?.querySelector<HTMLInputElement>('[name="kg"]');
    if (!row || !e || !kg) return;
    // only the reps typed: the weight is the one suggested
    if (!kg.value.trim() && isNumber(kg.placeholder) && readRow(row).reps > 0) kg.value = kg.placeholder;
    const off = strange(e, readRow(row));
    if (off) { toast(off); return; }
    if (readRow(row).reps > 0 && noWeight(row)) return;
    store(row); closeIfFull();
  });
  // a number still being typed is saved as the finger leaves its field for the tick, so what the tap means is read before that
  let pressed: { row: HTMLElement; done: boolean } | null = null;
  root.addEventListener('pointerdown', (ev) => {
    const row = ev.target instanceof Element ? ev.target.closest('[data-tick]')?.closest<HTMLElement>('.set[data-ex]') : null;
    pressed = row ? { row, done: row.classList.contains('done') } : null;
  });
  root.addEventListener('focusin', (ev) => { if (ev.target instanceof HTMLInputElement) ev.target.select(); });
  root.addEventListener('click', (ev) => {
    const t = ev.target;
    // a tap lands on the icon itself, an SVGElement
    if (!(t instanceof Element)) return;
    const tick = t.closest<HTMLElement>('[data-tick]');
    if (tick) {
      const row = tick.closest<HTMLElement>('.set[data-ex]'), card = tick.closest<HTMLElement>('.exc'), e = exerciseById(row?.dataset['ex'] ?? '');
      if (!row || !card || !e) return;
      wakeSound();
      const was = pressed?.row === row ? pressed.done : row.classList.contains('done');
      pressed = null;
      // a tap by mistake is taken back with another one
      if (was) {
        row.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name="reps"], [name="rpe"]').forEach((x) => { x.value = ''; });
        store(row); stopRest(); haptic();
        return;
      }
      const missing = noWeight(row);
      if (missing) { toast('Scrie întâi greutatea.'); missing.focus(); return; }
      // an empty row takes the suggested numbers: one tap for a set done as planned
      row.querySelectorAll<HTMLInputElement>('input').forEach((inp) => {
        if (!inp.value.trim() && isNumber(inp.placeholder)) inp.value = inp.placeholder;
        if (!inp.value.trim() && inp.name === 'reps') inp.value = inp.placeholder.replace(/[^\d].*$/, '');
      });
      const off = strange(e, readRow(row));
      if (off) { toast(off); return; }
      store(row);
      haptic(undone(card).length ? 'light' : 'success');
      if (closeIfFull()) return;
      const next = setAfter(card, root), select = row.querySelector<HTMLSelectElement>('[name="rpe"]');
      rateSet = (rpe) => {
        if (select) select.value = String(rpe);
        const said = store(row), line = document.querySelector('#rest [data-next]');
        if (line) line.textContent = sayNext(card, setAfter(card, root));
        return said;
      };
      // past the last full rep nothing is left by design: the answer is about the set before the technique
      const question = row.classList.contains('more') ? 'Înainte de tehnică, câte repetări mai puteai face?' : 'Câte repetări mai puteai face?';
      startRest(Number(tick.dataset['tick'] ?? 90), sayNext(card, next), select?.value || e.timed ? '' : question);
      moveOn(card, next);
      return;
    }
    if (t.closest('[data-finish]')) {
      // typed, but not in the log: without its weight a set would be lost without a word
      const half = undone(root).find((r) => readRow(r).reps > 0), of = exerciseById(half?.dataset['ex'] ?? '');
      if (half && of) {
        const card = half.closest<HTMLDetailsElement>('details.exc');
        if (card && !card.open) fold(card);
        toast(strange(of, readRow(half)) || `Lipsește greutatea la ${of.name}.`);
        window.setTimeout(() => reach(half, 'center'), still() ? 0 : 320);
        return;
      }
      const log = logFor(id, date, false), sets = log ? doneIn(log).sets : 0;
      if (!log || !sets) { toast('Notează cel puțin o serie.'); return; }
      const first = !log.done;
      log.done = true;
      commit();
      stopRest();
      if (first) finale(id, date); else go('home');
    }
  });
}
