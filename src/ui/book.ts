/* Cartea: the lock, the chapters point by point with the way into the screen that applies each one, and the search.
   Sections count as read when they are opened. */
import { exerciseById } from '../data/exercises.ts';
import { checklistFor, keepWhole, searchBook, type BookChapter, type BookChecklist, type BookItem, type BookSection } from '../logic/book.ts';
import { forget, refresh, unlock } from '../logic/bookstore.ts';
import { commit, esc, hero, library, render, state, toast } from './core.ts';
import { pilot } from './pilot.ts';

const PACK_URL = `${import.meta.env.BASE_URL}book.enc`;
const PHOTOS: Record<number, string> = { 1: 'stairs', 2: 'rest', 3: 'notebook', 4: 'cable', 5: 'machine', 6: 'dumbbell', 7: 'notebook', 8: 'machine', 9: 'stairs', 10: 'dumbbell', 11: 'rest', 12: 'cable', 13: 'stairs', 14: 'rest', 15: 'hero', 16: 'notebook', 17: 'hero' };
const ROUTES: Record<string, string> = { quiz: 'Chestionar', ladder: 'Scara', books: 'Programele din carte', recovery: 'Recuperare', program: 'Program', home: 'Azi', progress: 'Progres', technique: 'Tehnică', auto: 'Pilot automat' };

export const chapterRef = (n: number, page = '') => `Capitolul ${n}${page ? `, p. ${page.replace('-', '–')}` : ''}`;
const sectionId = (chapter: number, section: number) => `b${chapter}.${section}`;
const seenIn = (c: BookChapter) => c.sections.filter((s) => state.read.includes(sectionId(c.n, s.i))).length;

export function lockHtml(what: string): string {
  return `<section class="card lock rise"><span class="kicker">Doar pentru tine</span><h2>${esc(what)}</h2>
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

export function chaptersHtml(): string {
  const top = hero('notebook', 'The Muscle Ladder', 'Cartea', 'Toate capitolele, punct cu punct, cu locul din aplicație în care se aplică fiecare.');
  const pack = library.pack;
  if (!pack) return `${top}<div class="pad">${lockHtml('Cartea e încuiată pe acest telefon')}</div>`;
  const all = pack.chapters.reduce((n, c) => n + c.sections.length, 0);
  const seen = pack.chapters.reduce((n, c) => n + seenIn(c), 0);
  const list = pack.chapters.map((c, i) => {
    const s = seenIn(c);
    return `<a class="chap rise ${s === c.sections.length ? 'read' : ''}" href="#/cap/${c.n}" style="--i:${Math.min(i, 8)}"><span class="num">${c.n > 16 ? '+' : c.n}</span>
      <span class="txt"><b>${esc(c.t)}</b><small>${esc(c.en)} · ${/\d/.test(c.pages) ? `p. ${c.pages.replace('-', '–')}` : 'carte bonus'}</small><i class="mini"><i style="width:${(s / c.sections.length) * 100}%"></i></i></span><span class="cnt">${s}/${c.sections.length}</span></a>`;
  }).join('');
  return `${top}<div class="pad">
    <label class="search rise"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="search" data-booksearch placeholder="Caută: pauze, femurali, descărcare" aria-label="Caută în carte" autocomplete="off"></label>
    <div id="book-hits" class="hits"></div>
    <div id="book-list"><a class="card bookprogs rise" href="#/books"><span class="kicker">Capitolul 15</span><h2>Cele 20 de programe</h2><p class="hint">Copiate din carte, rând cu rând. Aplicația îl pornește pe cel potrivit, tu poți alege altul.</p></a>
      <p class="hint center rise">${seen} din ${all} secțiuni deschise</p>${list}</div></div>`;
}

export function hitsHtml(query: string): string {
  if (!library.pack || query.trim().length < 2) return '';
  const hits = searchBook(library.pack, query);
  if (!hits.length) return '<p class="hint center">Nimic găsit. Încearcă un cuvânt mai scurt.</p>';
  return hits.map((h) => `<a class="hit" href="#/cap/${h.chapter}/${h.section}"><b>${esc(h.title)}</b><small>${chapterRef(h.chapter)}</small><p>${esc(h.text.length > 170 ? `${h.text.slice(0, 168)}…` : h.text)}</p></a>`).join('');
}

const table = (t: string, rows: string[][]) => {
  const [head = [], ...body] = rows;
  // a week at a glance: cells this short need no room of their own, so the whole row fits the phone
  const tight = head.length > 5 && rows.every((r) => r.every((x) => x.length <= 4));
  return `<figure class="tbl${tight ? ' tight' : head.length > 4 ? ' many' : ''}"><figcaption>${esc(t)}</figcaption><div class="scroll"><table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((x) => `<td>${keepWhole(esc(x))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></figure>`;
};

export function checklistHtml(x: BookChecklist): string {
  return `<p class="hint">${esc(x.m)}</p><ol class="checks">${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${x.notes.map((n) => `<p class="focus">${esc(n)}</p>`).join('')}`;
}

function item(i: BookItem): string {
  switch (i.k) {
    case 'p': return `<li>${esc(i.t)}</li>`;
    case 't': return table(i.t, i.rows);
    case 'r': return `<a class="applies" href="#/${i.to}"><span>În aplicație · ${esc(ROUTES[i.to] ?? '')}</span>${esc(i.t)}</a>`;
    case 'x': {
      const own = i.ids.map((id) => exerciseById(id)).filter((e) => e != null)[0];
      return `<details class="bx"><summary><b>${esc(i.t)}</b><small>${esc(i.en)} · p. ${esc(i.page)}</small></summary>${checklistHtml(i)}${own ? `<a class="more" href="#/ex/${own.id}">Exercițiul în bibliotecă</a>` : ''}</details>`;
    }
  }
}

/** Points in a row share one list; tables and links stand between them. */
function items(list: BookItem[]): string {
  let out = '', open = false;
  for (const i of list) {
    if (i.k === 'p' && !open) { out += '<ul class="bpoints">'; open = true; }
    if (i.k !== 'p' && open) { out += '</ul>'; open = false; }
    out += item(i);
  }
  return open ? `${out}</ul>` : out;
}

export function chapterHtml(arg: string, sectionArg?: string): string {
  const pack = library.pack;
  if (!pack) return `${hero('notebook', 'The Muscle Ladder', 'Cartea')}<div class="pad">${lockHtml('Cartea e încuiată pe acest telefon')}</div>`;
  const at = pack.chapters.findIndex((c) => c.n === Number(arg));
  const c = pack.chapters[at];
  if (!c) return '<div class="pad"><p>Capitolul nu există.</p></div>';
  const open = sectionArg == null ? c.sections[0]?.i ?? 0 : Number(sectionArg);
  const prev = pack.chapters[at - 1], next = pack.chapters[at + 1];
  const section = (s: BookSection, at: number) => `<details class="card bsec rise" id="s-${s.i}" data-sec="${sectionId(c.n, s.i)}" style="--i:${Math.min(at, 8)}" ${s.i === open ? 'open' : ''}>
      <summary><span><b>${esc(s.t)}</b><small>${esc(s.en)}${/\d/.test(s.page) ? ` · p. ${esc(s.page.replace('-', '–'))}` : ''}</small></span></summary><div class="bbody">${items(s.items)}</div></details>`;
  return `${hero(PHOTOS[c.n] ?? 'notebook', c.n > 16 ? 'Carte bonus' : chapterRef(c.n, c.pages), c.t, esc(c.en))}
  <div class="pad">${c.n === 15 ? '<a class="primary wide rise" href="#/books">Deschide cele 20 de programe</a>' : ''}
    ${c.sections.length > 1 ? `<div class="row rise"><span class="hint">${c.sections.length} secțiuni</span><button class="ghost small" data-openall>Deschide toate</button></div>` : ''}
    ${c.sections.map(section).join('')}
    <div class="pager">${prev ? `<a href="#/cap/${prev.n}">← ${esc(prev.t)}</a>` : '<span></span>'}${next ? `<a href="#/cap/${next.n}">${esc(next.t)} →</a>` : '<span></span>'}</div></div>`;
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
  return x ? `<section class="card rise"><span class="kicker">Din carte · p. ${esc(x.page)}</span><h2>${esc(x.t)}</h2>${checklistHtml(x)}${extra}</section>` : '';
}

/** A way into a chapter from the screen that applies it; nothing while the book is locked. */
export const chapterLink = (n: number, text: string) => (library.pack ? `<a class="card booklink rise" href="#/cap/${n}"><span class="kicker">Din carte · ${chapterRef(n).toLowerCase()}</span><b>${esc(text)}</b></a>` : '');
