/* The app's shared pieces: the state, the derived program, routing, formatting and small view helpers. */
import { generate, weekOf, type Program, type WeekPlan } from '../logic/generator.ts';
import { mondayOf } from '../logic/body.ts';
import type { BookPack, BookProgram } from '../logic/book.ts';
import { fromBook, programByNumber } from '../logic/bookprogram.ts';
import { savedPack } from '../logic/bookstore.ts';
import type { Profile } from '../logic/profile.ts';
import { load, save, type State } from '../logic/store.ts';

export const state: State = load();

/** The opened book, or null while it is locked on this phone. */
export const library: { pack: BookPack | null } = { pack: savedPack() };

/** The book program being followed, when the book is open. */
export const followed = (): BookProgram | null => (library.pack && state.book ? programByNumber(library.pack, state.book.n) : null);

let cached: { sig: string; program: Program } | null = null;

/** The program these answers give, with the saved swaps: also used to show what a changed answer does. */
export function programFor(profile: Profile): Program {
  const book = followed();
  return book ? fromBook(book, profile, state.swaps, state.book?.weekdays ?? []) : generate(profile, state.swaps);
}

/** The program, rebuilt only when the answers, the swaps or the chosen book program change. */
export function program(): Program | null {
  if (!state.profile) return null;
  const sig = JSON.stringify([state.profile, state.swaps, state.book, followed() ? library.pack?.built : '']);
  if (!cached || cached.sig !== sig) cached = { sig, program: programFor(state.profile) };
  return cached.program;
}

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => localDay();

/** A deload the user started before the end of the block. */
export const earlyDeloadOn = () => !!state.early && today() >= state.early.from && today() <= state.early.until;

export function currentWeek(): WeekPlan {
  const prog = program();
  const weeks = prog?.blockWeeks ?? 6;
  const w = weekOf(state.start || mondayOf(today()), today(), weeks);
  if (earlyDeloadOn()) return { ...w, week: weeks, deload: true, label: 'Descărcare mai devreme' };
  // a book program has no entry or peak week: the table is the same until the lighter week
  return prog?.book && !w.deload ? { ...w, label: `Săptămâna ${w.week}` } : w;
}

export function commit(): void { save(state); }

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
export const n1 = (v: number) => v.toLocaleString('ro-RO', { maximumFractionDigits: 1 });
export const n0 = (v: number) => Math.round(v).toLocaleString('ro-RO');
export const range = (r: [number, number], unit = '') => `${r[0]}–${r[1]}${unit}`;

export const DAY_NAMES = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];
export const DAY_SHORT = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];

export const dateRo = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('ro-RO', opts);

export const NUTRIX_URL = 'https://bladejhs.github.io/beast-nutrition/';

export const photo = (name: string) => `${import.meta.env.BASE_URL}photos/${name}.webp`;

export function parseNum(v: FormDataEntryValue | null | undefined): number {
  const n = Number(String(v ?? '').replace(',', '.').trim());
  return Number.isFinite(n) ? n : 0;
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
export function toast(text: string): void {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('on'), 3200);
}

/** A screen's top: a photo with the title over it. */
export function hero(img: string, kicker: string, title: string, sub = ''): string {
  return `<header class="hero" style="--img:url('${photo(img)}')"><div class="hero-in"><span class="kicker">${esc(kicker)}</span><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
}

/** A progress ring, 0–1. */
export function ring(value: number, label: string, sub: string, size = 120): string {
  const r = size / 2 - 8, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="track"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="bar" style="--c:${c};--o:${c * (1 - v)}" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg><div class="ring-in"><b>${label}</b><span>${esc(sub)}</span></div></div>`;
}

/** Line chart of a series, as an inline SVG. */
export function spark(values: number[], w = 320, h = 90): string {
  if (values.length < 2) return '';
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (w - 8) + 4},${h - 6 - ((v - lo) / span) * (h - 12)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" pathLength="1"/></svg>`;
}
