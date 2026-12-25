/* Cartea: the lock, the chapters point by point with the way into the screen that applies each one, and the search.
   Sections count as read when they are opened. */
import { exerciseById } from '../data/exercises.ts';
import { checklistFor, keepWhole, searchBook, type BookChapter, type BookChecklist, type BookItem, type BookSection } from '../logic/book.ts';
import { forget, refresh, unlock } from '../logic/bookstore.ts';
import { many } from '../logic/words.ts';
import { CHEVRON, commit, esc, hero, library, picture, render, rungs, state, TICK, toast } from './core.ts';
import { haptic } from './motion.ts';
import { pilot } from './pilot.ts';

const PACK_URL = `${import.meta.env.BASE_URL}book.enc`;
const PHOTOS: Record<number, string> = { 1: 'handstand', 2: 'night', 3: 'runner', 4: 'balance', 5: 'rack', 6: 'gloves', 7: 'plate', 8: 'barbell', 9: 'lanes', 10: 'plate', 11: 'ridge', 12: 'handstand', 13: 'turf', 14: 'forest', 15: 'boxer', 16: 'watch', 17: 'balance' };
const ROUTES: Record<string, string> = { quiz: 'Chestionar', ladder: 'Scara', books: 'Programele din carte', recovery: 'Recuperare', program: 'Program', home: 'Azi', progress: 'Progres', technique: 'Tehnică', auto: 'Pilot automat', 'program/cardio': 'Program, Cardio', 'program/bloc': 'Program, Blocul', 'rung/advanced': 'Scara, treapta 9' };
/** The pack knows the screens, not the parts of Program or the pages of the ladder: these sections speak of one of them. */
const PART_OF: Record<string, string> = { 'b8.5': 'program/bloc', 'b12.7': 'rung/advanced', 'b14.22': 'program/cardio' };

export const chapterRef = (n: number, page = '') => `Capitolul ${n}${page ? `, p. ${page.replace('-', '–')}` : ''}`;
const sectionId = (chapter: number, section: number) => `b${chapter}.${section}`;
const seenIn = (c: BookChapter) => c.sections.filter((s) => state.read.includes(sectionId(c.n, s.i))).length;

export function lockHtml(what: string): string {
  return `<section class="plate lock" data-in><h2>${esc(what)}</h2>
    <p>Site-ul e public, cartea nu. De aceea capitolele și programele sunt publicate criptat și se deschid cu un cod, o singură dată pe fiecare telefon. Apoi merg și fără internet, iar programul potrivit pornește singur.</p>
    <form data-form="unlock"><label class="field">Codul cărții<input name="code" class="code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label>
      <button class="primary wide">Deschide cartea</button></form></section>`;
}

export async function submitUnlock(form: HTMLFormElement): Promise<void> {
  const code = String(new FormData(form).get('code') ?? '');
  const button = form.querySelector('button');
  if (code.trim().length < 8) { toast('Scrie codul întreg.'); return; }
  if (button) { button.disabled = true; button.textContent = 'Se deschide…'; }
  try {
    const { pack, kept } = await unlock(PACK_URL, code);
    library.pack = pack;
    haptic('success');
    toast(kept ? 'Cartea e deschisă pe acest telefon.' : 'Cartea e deschisă, dar telefonul nu a putut-o păstra. Eliberează spațiu.');
    if (kept) pilot();
    render();
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Cartea nu s-a deschis.');
    if (button) { button.disabled = false; button.textContent = 'Deschide cartea'; }
  }
}

/** A pack published since the last opening replaces the one on the phone. */
export async function refreshBook(): Promise<void> {
  const pack = await refresh(PACK_URL);
  if (pack) library.pack = pack;
}

export function forgetBook(): void {
  forget();
  library.pack = null;
  toast('Cartea a fost ștearsă de pe acest telefon.');
  render();
}

/** The way to the next thing: its photo, what it is, and its name. */
export const onward = (href: string, img: string, small: string, title: string) => `<a class="onward" data-in data-carry href="${href}"><div class="ph">${picture(img)}</div><span><small>${esc(small)}</small><b>${esc(title)}</b></span></a>`;

export function chaptersHtml(): string {
  const top = hero('forest', 'Cartea', '<i>The Muscle Ladder</i>, punct cu punct, cu locul din aplicație în care se aplică fiecare.');
  const pack = library.pack;
  if (!pack) return `${top}<div class="pad">${lockHtml('Cartea e încuiată pe acest telefon')}</div>`;
  const all = pack.chapters.reduce((n, c) => n + c.sections.length, 0);
  const seen = pack.chapters.reduce((n, c) => n + seenIn(c), 0);
  const list = pack.chapters.map((c) => {
    const s = seenIn(c), full = s === c.sections.length;
    return `<a class="chap ${full ? 'read' : ''}" data-in data-carry href="#/cap/${c.n}"><span class="num">${c.n > 16 ? '+' : c.n}</span>
      <span class="txt"><b>${esc(c.t)}</b><small>${esc(c.en)}${/\d/.test(c.pages) ? `, p. ${c.pages.replace('-', '–')}` : ', carte bonus'}</small>${rungs(c.sections.length, s)}</span>${full ? TICK : ''}</a>`;
  }).join('');
  return `${top}<div class="pad">
    <label class="search" data-in><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="search" data-booksearch placeholder="Caută: pauze, femurali, descărcare" aria-label="Caută în carte" autocomplete="off"></label>
    <div id="book-hits" class="hits"></div>
    <div id="book-list">${onward('#/books', 'boxer', 'Capitolul 15', 'Cele 20 de programe')}
      <section class="sect"><h2 data-in>Capitolele</h2><p class="hint" data-in>${seen} din ${many(all, 'secțiune', 'secțiuni')} citite</p>${list}</section></div></div>`;
}

export function hitsHtml(query: string): string {
  if (!library.pack || query.trim().length < 2) return '';
  const hits = searchBook(library.pack, query);
  if (!hits.length) return '<p class="hint center">Nimic găsit. Încearcă un cuvânt mai scurt.</p>';
  return hits.map((h, i) => `<a class="hit" style="--i:${Math.min(i, 8)}" href="#/cap/${h.chapter}/${h.section}"><b>${esc(h.title)}</b><small>${chapterRef(h.chapter)}</small><p>${esc(h.text.length > 170 ? `${h.text.slice(0, 168)}…` : h.text)}</p></a>`).join('');
}

const table = (t: string, rows: string[][]) => {
  const [head = [], ...body] = rows;
  // a week at a glance: cells this short need no room of their own, so the whole row fits the phone
  const tight = head.length > 5 && rows.every((r) => r.every((x) => x.length <= 4));
  return `<figure class="tbl${tight ? ' tight' : head.length > 4 ? ' many' : ''}"><figcaption>${esc(t)}</figcaption><div class="scroll"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((x) => `<td>${keepWhole(esc(x))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></figure>`;
};

export function checklistHtml(x: BookChecklist): string {
  return `<p class="hint">${esc(x.m.charAt(0).toUpperCase() + x.m.slice(1))}</p><ol class="checks">${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${x.notes.map((n) => `<p class="focus">${esc(n)}</p>`).join('')}`;
}

function item(i: BookItem, section: string): string {
  switch (i.k) {
    case 'p': return `<li>${esc(i.t)}</li>`;
    case 't': return table(i.t, i.rows);
    case 'r': {
      const to = PART_OF[section] ?? i.to;
      return `<a class="applies" href="#/${to}"><small>În aplicație, la ${esc(ROUTES[to] ?? '')}</small>${esc(i.t)}</a>`;
    }
    case 'x': {
      const own = i.ids.map((id) => exerciseById(id)).filter((e) => e != null)[0];
      return `<details class="fold"><summary><span class="txt"><b>${esc(i.en)}</b><small>p. ${esc(i.page)}</small></span>${CHEVRON}</summary>${checklistHtml(i)}${own ? `<a class="link" href="#/ex/${own.id}">Exercițiul în bibliotecă</a>` : ''}</details>`;
    }
  }
}

/** Points in a row share one list; tables and links stand between them. */
function items(list: BookItem[], section: string): string {
  let out = '', open = false;
  for (const i of list) {
    if (i.k === 'p' && !open) { out += '<ul class="bpoints">'; open = true; }
    if (i.k !== 'p' && open) { out += '</ul>'; open = false; }
    out += item(i, section);
  }
  return open ? `${out}</ul>` : out;
}

export function chapterHtml(arg: string, sectionArg?: string): string {
  const pack = library.pack;
  if (!pack) return `${hero('forest', 'Cartea')}<div class="pad">${lockHtml('Cartea e încuiată pe acest telefon')}</div>`;
  const at = pack.chapters.findIndex((c) => c.n === Number(arg));
  const c = pack.chapters[at];
  if (!c) return '<div class="pad gone"><h1>Capitolul acesta nu există.</h1><a class="primary wide" href="#/cartea">Înapoi la Cartea</a></div>';
  const open = sectionArg == null ? c.sections[0]?.i ?? 0 : Number(sectionArg);
  const prev = pack.chapters[at - 1], next = pack.chapters[at + 1];
  const photoOf = (n: number) => PHOTOS[n] ?? 'forest';
  const section = (s: BookSection) => `<details class="bsec" data-in id="s-${s.i}" data-sec="${sectionId(c.n, s.i)}" ${s.i === open ? 'open' : ''}>
      <summary><span class="txt"><b>${esc(s.t)}</b><small>${esc([s.en === s.t ? '' : s.en, /\d/.test(s.page) ? `p. ${s.page.replace('-', '–')}` : ''].filter(Boolean).join(', '))}</small></span>${CHEVRON}</summary><div class="bbody">${items(s.items, sectionId(c.n, s.i))}</div></details>`;
  return `${hero(photoOf(c.n), c.t, esc(c.en), c.n > 16 ? 'Carte bonus' : chapterRef(c.n, c.pages))}
  <div class="pad">${c.n === 15 ? '<a class="primary wide" data-in href="#/books">Deschide cele 20 de programe</a>' : ''}
    ${c.sections.length > 1 ? `<div class="row bsecs" data-in><span class="hint">${many(c.sections.length, 'secțiune', 'secțiuni')}</span><button class="link" data-openall>Deschide toate</button></div>` : ''}
    ${c.sections.map(section).join('')}
    ${next ? onward(`#/cap/${next.n}`, photoOf(next.n), next.n > 16 ? 'Urmează cartea bonus' : `Urmează capitolul ${next.n}`, next.t) : ''}
    ${prev ? `<a class="ghost wide" data-in href="#/cap/${prev.n}">Înapoi la capitolul ${prev.n}</a>` : ''}</div>`;
}

/** Marks a section as read the first time it opens. */
export function markSection(id: string): void {
  if (state.read.includes(id)) return;
  state.read = [...state.read, id];
  commit();
}

export function scrollToSection(sectionArg: string | undefined): void {
  if (sectionArg == null) return;
  document.getElementById(`s-${sectionArg}`)?.scrollIntoView({ block: 'start' });
}

/** The book's own checklist on an exercise's page, in place of the app's; empty while the book is locked. */
export function bookChecklist(exerciseId: string, extra = ''): string {
  const x = library.pack ? checklistFor(library.pack, exerciseId) : null;
  return x ? `<section class="sect" data-in><h2>Lista din carte</h2><p class="hint">${esc(x.en)}, p. ${esc(x.page)}</p>${checklistHtml(x)}${extra}</section>` : '';
}

/** A way into a chapter from the screen that applies it; nothing while the book is locked. */
export const chapterLink = (n: number, text: string) => (library.pack ? `<a class="plate booklink" data-in data-carry href="#/cap/${n}"><div class="ph">${picture(PHOTOS[n] ?? 'forest')}</div><span class="txt"><small>Din carte, ${chapterRef(n).toLowerCase()}</small><b>${esc(text)}</b></span></a>` : '');
