/* The app's shared pieces: the state, the derived program and week, routing, formatting and small view helpers. */
import { noteAsk, signsNow, withShifts, type Situation } from '../logic/autopilot.ts';
import type { BookPack, BookProgram } from '../logic/book.ts';
import { fromBook, programByNumber } from '../logic/bookprogram.ts';
import { savedPack } from '../logic/bookstore.ts';
import { planCardio, type CardioDay } from '../logic/cardio.ts';
import { addDays, dateRo, daysBetween, mondayOf } from '../logic/dates.ts';
import { blockStart, generate, weekOf, type Program, type WeekPlan } from '../logic/generator.ts';
import type { Profile } from '../logic/profile.ts';
import { load, save, type SessionLog, type State } from '../logic/store.ts';
import { withChosen } from '../logic/techniques.ts';
import { planWeek, worked, type DayPlan } from '../logic/week.ts';

export const state: State = load();

/** The opened book, or null while it is locked on this phone. */
export const library: { pack: BookPack | null } = { pack: savedPack() };

/** The book program being followed, when the book is open. */
export const followed = (): BookProgram | null => (library.pack && state.book ? programByNumber(library.pack, state.book.n) : null);

let cached: { sig: string; program: Program } | null = null;

/** The program these answers give, with the saved swaps, the chosen techniques and the autopilot's sets: also used to show
 *  what a changed answer does. While the app picks the program, the weekdays of the questionnaire rule. */
export function programFor(profile: Profile): Program {
  const book = followed();
  const days = state.auto.program && book?.days.length === profile.weekdays.length ? profile.weekdays : state.book?.weekdays ?? [];
  return withShifts(withChosen(book ? fromBook(book, profile, state.swaps, days) : generate(profile, state.swaps), state.techniques), state.auto.sets, today());
}

/** The program, rebuilt only when the answers, the swaps, the techniques, the autopilot's sets, the book program or the day
 *  change. */
export function program(): Program | null {
  if (!state.profile) return null;
  const sig = JSON.stringify([state.profile, state.swaps, state.techniques, state.book, state.auto.program, state.auto.sets, today(), followed() ? library.pack?.built : '']);
  if (!cached || cached.sig !== sig) cached = { sig, program: programFor(state.profile) };
  return cached.program;
}

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => localDay();

/** A deload that came before the end of the block. */
export const earlyDeloadOn = (day = today()) => !!state.early && day >= state.early.from && day <= state.early.until;

/** The week of the block a day falls in; today's by default. */
export function currentWeek(day = today()): WeekPlan {
  const prog = program();
  const weeks = prog?.blockWeeks ?? 6;
  // the days before a deload that came early belong to the block it cut short
  const start = state.early && day < state.early.from ? state.early.start : state.start;
  const w = weekOf(start || mondayOf(day), day, weeks);
  if (earlyDeloadOn(day)) return { ...w, week: weeks, deload: true, label: 'Descărcare mai devreme' };
  // a book program has no entry or peak week: the table is the same until the lighter week
  return prog?.book && !w.deload ? { ...w, label: `Săptămâna ${w.week}` } : w;
}

/** A week's sessions on the days they really fall on, with the missed ones moved: as it stands on `day`, knowing what was
 *  done up to `known`. */
function planFrom(day: string, known: string): DayPlan[] {
  const prog = program();
  if (!prog) return [];
  const mon = mondayOf(day);
  const logs = Object.values(state.logs).filter((l) => l.done && l.date <= known).sort((a, b) => a.date.localeCompare(b.date));
  const now = logs.filter((l) => l.date >= mon), last = logs.at(-1);
  const done: Record<string, string> = {};
  for (const l of now) done[l.sessionId] = l.date;
  // the program changed during the week: what was done under the old one stands for the first sessions of the new one
  const others = now.filter((l) => !prog.sessions.some((s) => s.id === l.sessionId));
  prog.sessions.filter((s) => !done[s.id]).slice(0, others.length).forEach((s, i) => { done[s.id] = others[i]?.date ?? day; });
  return planWeek(prog.sessions, mon, day, done, last ? { id: last.sessionId, date: last.date } : null);
}
export const weekPlan = (): DayPlan[] => planFrom(today(), addDays(mondayOf(today()), 6));
/** The same on the morning of any day, before anything was done on it. */
export const planOn = (day: string): DayPlan[] => planFrom(day, addDays(day, -1));

/** What the autopilot decides from; null before the questionnaire. */
export function situation(): Situation | null {
  const prog = program(), profile = state.profile;
  if (!prog || !profile) return null;
  const start = state.start || mondayOf(today());
  return {
    today: today(), profile, program: prog, week: currentWeek(), start, block: earlyDeloadOn() ? state.auto.block : blockStart(start, today(), prog.blockWeeks),
    logs: Object.values(state.logs), sleep: state.sleep, ticked: state.signs[mondayOf(today())] ?? [], auto: state.auto,
  };
}

/** The weeks of the block that are over by the calendar: a deload that came early jumps over the ones before it. */
export function weeksGone(): number {
  const s = situation();
  return s ? Math.floor(daysBetween(s.block, mondayOf(s.today)) / 7) : 0;
}

/** A week's cardio, on its days; the first sign of fatigue takes one session off. */
function cardioFrom(day: string, plan: DayPlan[], done: Record<string, number>): CardioDay[] {
  const s = situation();
  if (!s) return [];
  const legs = new Set(s.program.sessions.filter((x) => worked(x).some((m) => m === 'quads' || m === 'hamstrings' || m === 'glutes')).map((x) => x.id));
  const training = plan.filter((d) => d.date).map((d) => ({ date: d.date, legs: legs.has(d.id) }));
  return planCardio(s.profile, training, mondayOf(day), day, done, currentWeek(day), signsNow(s).length > 0);
}
export const cardioWeek = (): CardioDay[] => cardioFrom(today(), weekPlan(), state.cardio);
/** The cardio a day asked for in its morning, if any. */
export const cardioAsked = (day: string): CardioDay | undefined =>
  cardioFrom(day, planOn(day), Object.fromEntries(Object.entries(state.cardio).filter(([d]) => d < day))).find((c) => c.date === day);

/** Until this hour a session begun the evening before is still going on. */
const NIGHT_ENDS = 4;
export function lateSession(): SessionLog | undefined {
  if (new Date().getHours() >= NIGHT_ENDS) return undefined;
  const before = addDays(today(), -1);
  return Object.values(state.logs).find((l) => l.date === before && !l.done && l.entries.some((e) => e.sets.some((s) => s.reps > 0)));
}

let saved = JSON.stringify(state), full = false;
let changed: (own: boolean) => void = () => {};
/** Told after a save that really changed something, and whether the app did it by itself. */
export const onChange = (f: (own: boolean) => void) => { changed = f; };
export function commit(own = false): void {
  const plan = program();
  if (plan) noteAsk(state.auto, plan.sessions.length, today());
  const kept = save(state);
  // said after the message of the action itself, which would cover it
  if (!kept && !full) window.setTimeout(() => toast('Telefonul nu mai are loc: ce notezi acum se pierde la închidere. Eliberează spațiu.'), 3400);
  full = !kept;
  const now = JSON.stringify(state);
  if (now === saved) return;
  saved = now;
  changed(own);
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
export const n1 = (v: number) => v.toLocaleString('ro-RO', { maximumFractionDigits: 1 });
/** A weight: the small plates give numbers such as 11,25. */
export const kilos = (v: number) => v.toLocaleString('ro-RO', { maximumFractionDigits: 2, useGrouping: false });
export const range = (r: [number, number], unit = '') => `${r[0]}–${r[1]}${unit}`;

export const DAY_NAMES = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];
export const DAY_SHORT = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];

export { dateRo };

/** The six photos and their crops, with the part of each that must stay in the frame. */
const PHOTOS: Record<string, string> = {
  barbell: '43% 6%', plate: '36% 18%', runner: '58% 62%', road: '22% 14%', forest: '60% 60%', handstand: '50% 26%', balance: '46% 70%', turf: '34% 78%',
  lanes: '40% 70%', rack: '62% 60%', boxer: '64% 60%', gloves: '40% 12%', night: '92% 66%', ridge: '74% 88%', watch: '10% 26%',
};
export const photo = (name: string) => `${import.meta.env.BASE_URL}photos/${name}.webp`;
/** A photo that fills its box. */
export const picture = (name: string) => `<img src="${photo(name)}" alt="" decoding="async" draggable="false" style="object-position:${PHOTOS[name] ?? '50% 50%'}">`;

/** The number a field starts with: "60,5", "60 kg". 0 when there is none. */
export function parseNum(v: FormDataEntryValue | null | undefined): number {
  return Number(/^-?\d*\.?\d+/.exec(String(v ?? '').trim().replace(',', '.'))?.[0] ?? 0);
}

export function go(route: string): void {
  if (location.hash === `#/${route}`) render();
  else location.hash = `#/${route}`;
}

export function route(): string[] {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

let renderer: () => void = () => {};
export const setRenderer = (f: () => void) => { renderer = f; };
export const render = () => renderer();

let toastTimer = 0;
/** A short message; with `undo`, a button that takes back what was just done. */
export function toast(text: string, undo?: () => void, label = 'Anulează'): void {
  // under the opening nobody would see it
  if (document.getElementById('opening')) { window.setTimeout(() => toast(text, undo, label), 300); return; }
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  if (undo) {
    const button = document.createElement('button');
    button.textContent = label;
    button.addEventListener('click', () => { el.classList.remove('on'); undo(); });
    el.append(button);
  }
  el.classList.add('on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('on'), undo ? 6500 : Math.max(3200, text.length * 55));
}

const SLATS = `<i class="slats" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<b style="--i:${i}"></b>`).join('')}</i>`;
/** The photo at the top of a screen: it opens rung by rung, from the bottom up. */
export const heroPhoto = (name: string) => `<div class="ph">${picture(name)}${SLATS}</div>`;

/** Each word of a title rises out of its own line. */
export const words = (text: string) => text.split(' ').map((w, i) => `<span class="w"><span style="--i:${i}">${esc(w)}</span></span>`).join(' ');

/** A screen's top: a photo with the title over it, and a line above only when it says something the title does not. */
export function hero(img: string, title: string, sub = '', over = '', kind = ''): string {
  return `<header class="hero ${kind}">${heroPhoto(img)}<div class="hero-in">${over ? `<p class="over">${esc(over)}</p>` : ''}<h1 aria-label="${esc(title)}">${words(title)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div></header>`;
}

/** Progress as rungs: how many are climbed, and the one being climbed now. */
export function rungs(total: number, done: number, now = false): string {
  return `<i class="rungs" role="img" aria-label="${done} din ${total}">${Array.from({ length: total }, (_, i) => `<b class="${i < done ? 'on' : now && i === done ? 'now' : ''}" style="--i:${i}"></b>`).join('')}</i>`;
}

/** A number that counts up when it comes into view. */
export const count = (v: number, digits = 0) => `<span data-count="${v}" data-digits="${digits}">${v.toLocaleString('ro-RO', { minimumFractionDigits: digits, maximumFractionDigits: digits })}</span>`;

export interface Point { value: number; label: string; day: string }
/** A line over time that draws itself and can be read with the finger. */
export function chart(points: Point[], kind: 'big' | 'mini' = 'big'): string {
  if (points.length < 2) return '';
  const values = points.map((p) => p.value), lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const [top, foot] = kind === 'big' ? [10, 86] : [14, 86];
  const at = points.map((p, i) => ({ x: (i / (points.length - 1)) * 100, y: foot - ((p.value - lo) / span) * (foot - top) }));
  const line = at.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '), last = at.at(-1);
  const svg = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${kind === 'big' ? `<polygon points="0,100 ${line} 100,100"/>` : ''}<polyline points="${line}" pathLength="1"/></svg><i class="end" style="top:${last?.y.toFixed(1)}%"></i>`;
  if (kind === 'mini') return `<span class="chart mini">${svg}</span>`;
  const data = points.map((p, i) => `${at[i]?.x.toFixed(1)}~${at[i]?.y.toFixed(1)}~${p.label}~${p.day}`).join('|');
  return `<div class="chart" data-points="${esc(data)}">${svg}<i class="hair"></i><span class="tip-at"></span></div>`;
}

export const CHEVRON = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
export const TICK = '<svg class="ok-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.3 4.3 8.7-9.6" pathLength="1"/></svg>';
export const SWAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14m-4-4 4 4-4 4M20 16H6m4-4-4 4 4 4"/></svg>';
