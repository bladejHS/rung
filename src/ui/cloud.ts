/* The link with NUTRIX: one code, made here with a tap and pasted once there. From then on NUTRIX sees the training and
   feeds for it, the last weigh-in from NUTRIX becomes the body weight here, the goal follows the food, and the log has a
   copy in the cloud. */
import { followFood, signsNow } from '../logic/autopilot.ts';
import { foodNow, isRecord, lastWeighIn, linkCode, newCode, normalizeCode, pull, push, setLinkCode, setSyncInfo, syncInfo } from '../logic/cloud.ts';
import { buildFeed, type Feed } from '../logic/feed.ts';
import { weekOf, type WeekPlan } from '../logic/generator.ts';
import { parseState, type State } from '../logic/store.ts';
import { CHEVRON, commit, currentWeek, esc, go, onChange, render, route, situation, state, toast, today, weekPlan } from './core.ts';
import { pilot } from './pilot.ts';

interface Copy { state: State; at: number }
const ui: { busy: boolean; err: string; other: boolean; found: (Copy & { code: string }) | null } = { busy: false, err: '', other: false, found: null };
let timer = 0;
/** The autopilot changed something since the last copy. */
let unsent = false;

const errorText = () => (navigator.onLine ? 'Sincronizarea nu a mers. Reîncerc singur.' : 'Fără internet: datele stau pe telefon și pleacă singure când revine conexiunea.');
const when = (ms: number) => new Date(ms).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** A session or the questionnaire in progress: nothing changes or redraws under the user's hands. */
const occupied = () => ['session', 'quiz'].includes(route()[0] ?? '');
const refresh = () => { if (route()[0] === 'settings' && !ui.other) render(); };

function feedNow(): Feed | null {
  const s = situation();
  if (!s) return null;
  const { early } = state;
  const weekAt = (date: string): WeekPlan => {
    if (date === s.today) return currentWeek();
    const w = weekOf(s.start, date, s.program.blockWeeks);
    return early && date >= early.from && date <= early.until ? { ...w, deload: true } : w;
  };
  return buildFeed({ today: s.today, start: s.start, profile: s.profile, program: s.program, plan: weekPlan(), weekAt, logs: s.logs, cardio: state.cardio, sleep: state.sleep, tired: signsNow(s).length > 0 });
}

/** The copy goes under `save`, not `state`: HYBRID restores any row that has a `state`, and would take this one for its own. */
async function pushNow(): Promise<void> {
  const code = linkCode(), feed = feedNow();
  if (!code || !feed) return;
  const savedAt = syncInfo().modified || Date.now();
  await push({ v: 1, app: 'rung', savedAt, save: state, feed }, code);
  if (linkCode() !== code) return;
  setSyncInfo({ pushed: savedAt, at: Date.now(), day: today() });
  unsent = false; ui.err = '';
}

/** What the user did is newer than any copy. What the autopilot did on opening is not: a session logged on another phone
 *  must win over it, so the cloud is read first. */
function changed(own: boolean): void {
  if (!linkCode()) return;
  window.clearTimeout(timer);
  if (own) { unsent = true; timer = window.setTimeout(() => { void syncNow(); }, 3000); return; }
  setSyncInfo({ modified: Date.now() });
  timer = window.setTimeout(() => { void pushNow().catch(() => { ui.err = errorText(); }); }, 3000);
}

function savedIn(row: Record<string, unknown> | null): Copy | null {
  if (!row || row['app'] !== 'rung' || !isRecord(row['save'])) return null;
  const s = parseState(row['save']);
  return s.profile ? { state: s, at: typeof row['savedAt'] === 'number' ? row['savedAt'] : 0 } : null;
}

function adopt(copy: Copy): void {
  Object.assign(state, copy.state);
  commit();
  window.clearTimeout(timer);
  unsent = false;
  setSyncInfo({ modified: copy.at, pushed: copy.at, at: Date.now() });
}

/** What NUTRIX knows better: the last weigh-in, when it is newer than the one already taken (a weight typed here by hand
 *  stays until then), and whether the food is in a deficit. */
async function takeNews(code: string): Promise<boolean> {
  const row = await pull('nutrix', code), p = state.profile;
  if (!p || occupied() || linkCode() !== code) return false;
  const w = lastWeighIn(row), food = foodNow(row), had = syncInfo();
  let news = false;
  // or the same morning's, put right since
  if (w && (w.date > had.kgDay || (w.date === had.kgDay && w.kg !== had.kg))) {
    setSyncInfo({ kgDay: w.date, kg: w.kg });
    if (p.weightKg !== w.kg) { p.weightKg = w.kg; news = true; }
  }
  if (food && food !== state.auto.food) {
    const c = followFood(state, food, today());
    if (c) toast(`${c.text}.`);
    news = true;
  }
  if (news) commit();
  return news;
}

export async function syncNow(): Promise<void> {
  const code = linkCode();
  if (!code || !state.profile) return;
  let news = false;
  try {
    if (!occupied()) {
      const cloud = savedIn(await pull('rung', code)), info = syncInfo();
      if (cloud && linkCode() === code && !occupied() && cloud.at > info.pushed && cloud.at > info.modified) { adopt(cloud); news = true; toast('Am adus datele noi din cloud.'); }
      news = (await takeNews(code)) || news;
    }
    if (unsent) setSyncInfo({ modified: Date.now() });
    const info = syncInfo();
    if (!info.pushed || info.modified > info.pushed || info.day !== today()) await pushNow();
    else setSyncInfo({ at: Date.now() });
    ui.err = '';
  } catch { ui.err = errorText(); }
  if (news && !occupied()) { pilot(); render(); } else refresh();
}

export function cloudInit(): void {
  onChange(changed);
  void syncNow();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow();
    else if (linkCode() && syncInfo().modified > syncInfo().pushed) void pushNow().catch(() => {});
  });
  addEventListener('online', () => { void syncNow(); });
  // in the questionnaire the field sits in its form, where the return key would go to the next page
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || !(ev.target instanceof HTMLInputElement) || ev.target.id !== 'linkIn') return;
    ev.preventDefault();
    void use();
  });
}

const codeForm = () => '<div class="inline"><input id="linkIn" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Codul tău RUNG" placeholder="XXXX-XXXX-XXXX-XXXX"><button type="button" class="ghost" data-cloud="use">Adu datele</button></div><p class="warn" id="linkErr" hidden></p>';

/** The card in Setări. */
export function cloudHtml(): string {
  if (ui.found) {
    const n = (s: State) => Object.values(s.logs).filter((l) => l.done).length;
    return `<section class="plate" data-in data-key="cloud"><h2>Ce date păstrezi?</h2><p>Antrenamente făcute: ${n(ui.found.state)} în cloud (copia din ${esc(when(ui.found.at))}), ${n(state)} pe telefon. Cele pe care nu le alegi se pierd.</p>
      <div class="btns"><button class="primary" data-cloud="remote">Datele din cloud</button><button class="ghost" data-cloud="local">Datele de pe telefon</button><button class="ghost" data-cloud="cancel">Renunț</button></div></section>`;
  }
  const code = linkCode(), info = syncInfo(), err = ui.err ? `<p class="warn">${esc(ui.err)}</p>` : '';
  if (!code) return `<section class="sect" data-in data-key="cloud"><h2>Legătura cu NUTRIX</h2><p class="hint">Aplicațiile rămân separate. Legate, NUTRIX vede ce antrenamente ai și ce ai făcut și îți potrivește mâncarea, iar ultima cântărire din NUTRIX ajunge singură aici. Tot singur se schimbă și obiectivul, când intri în deficit sau ieși din el. Jurnalul, somnul și răspunsurile tale se salvează și în cloud, sub un cod pe care îl ai doar tu.</p>
    <div class="btns"><button class="primary" data-cloud="make">Fă codul și copiază-l</button>${ui.other ? '' : '<button class="ghost" data-cloud="other">Am deja un cod RUNG</button>'}</div>${ui.other ? codeForm() : ''}${err}</section>`;
  return `<section class="sect" data-in data-key="cloud"><h2>Legătura cu NUTRIX</h2>
    <div class="item"><span class="txt">Cod</span><span class="end code"><b>${esc(code)}</b></span></div>
    <div class="item"><span class="txt">Ultima salvare în cloud</span><span class="end"><b>${info.at ? esc(when(info.at)) : 'Încă nu'}</b></span></div>
    <p class="hint">Îl lipești o singură dată în NUTRIX, la Setări, Date și legături. Tot el îți aduce datele înapoi dacă reinstalezi RUNG, deci păstrează-l și nu-l da nimănui.</p>${err}
    <div class="btns"><button class="primary" data-cloud="copy">Copiază codul</button><button class="ghost" data-cloud="sync">Actualizează acum</button><button class="ghost" data-cloud="off">Dezleagă</button></div></section>`;
}

/** On the questionnaire's first step: the way back after a reinstall. */
export const cloudRestoreHtml = (): string => (state.profile || linkCode() ? '' : `<details class="fold"><summary><b>Ai mai folosit RUNG? Adu datele</b>${CHEVRON}</summary>${codeForm()}</details>`);

function copy(code: string, ok: string): void {
  const no = () => toast('Nu am putut copia. Ține apăsat pe cod și copiază-l.');
  if ('clipboard' in navigator) navigator.clipboard.writeText(code).then(() => toast(ok), no); else no();
}

async function make(): Promise<void> {
  const code = newCode();
  setLinkCode(code);
  // before any wait: Safari lets a page copy only while the tap is being handled
  copy(code, 'Cod copiat. Lipește-l în NUTRIX.');
  setSyncInfo({ modified: Date.now() });
  ui.other = false; ui.err = '';
  render();
  await pushNow().catch(() => { ui.err = errorText(); });
  refresh();
}

/** Said next to the field, without a redraw that would empty it. */
function fail(text: string): void {
  const el = document.getElementById('linkErr');
  if (el) { el.textContent = text; el.hidden = false; } else { ui.err = text; refresh(); }
}

async function use(): Promise<void> {
  const input = document.querySelector('#linkIn'), code = normalizeCode(input instanceof HTMLInputElement ? input.value : '');
  if (!code) { fail('Codul are 16 caractere, de forma XXXX-XXXX-XXXX-XXXX.'); return; }
  if (ui.busy) return;
  ui.busy = true;
  try {
    const cloud = savedIn(await pull('rung', code));
    if (!cloud) { fail('Codul nu are date RUNG. Verifică-l.'); return; }
    ui.other = false; ui.err = '';
    if (state.profile) { ui.found = { code, ...cloud }; render(); } else restore(code, cloud);
  } catch { fail(navigator.onLine ? 'Nu am putut citi datele. Încearcă din nou.' : 'Ai nevoie de internet ca să aduci datele.'); } finally { ui.busy = false; }
}

function restore(code: string, cloud: Copy): void {
  const before = state.profile ? structuredClone(state) : null;
  setLinkCode(code);
  adopt(cloud);
  pilot();
  go('home');
  toast('Datele tale au revenit.', before ? () => { setLinkCode(null); Object.assign(state, before); commit(); render(); toast('Ai din nou datele de pe telefon, fără legătură.'); } : undefined);
}

export function cloudAction(act: string): void {
  const code = linkCode(), found = ui.found;
  if (act === 'make') void make();
  else if (act === 'copy' && code) copy(code, 'Cod copiat.');
  else if (act === 'other') { ui.other = true; ui.err = ''; render(); document.getElementById('linkIn')?.focus(); }
  else if (act === 'use') void use();
  else if (act === 'sync') void syncNow().then(() => { if (!ui.err) toast('Sincronizat.'); });
  else if (act === 'off' && code) {
    const info = syncInfo();
    window.clearTimeout(timer);
    setLinkCode(null); ui.err = '';
    render();
    toast('Dezlegat. Datele rămân pe telefon.', () => { setLinkCode(code); setSyncInfo(info); render(); void syncNow(); });
  }
  else if (act === 'cancel') { ui.found = null; render(); }
  else if (act === 'remote' && found) { ui.found = null; restore(found.code, found); }
  else if (act === 'local' && found) {
    ui.found = null;
    setLinkCode(found.code); setSyncInfo({ modified: Date.now() });
    render();
    void pushNow().catch(() => { ui.err = errorText(); }).then(refresh);
  }
}
