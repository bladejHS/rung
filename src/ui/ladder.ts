/* Scara: the two rails and the ten rungs, climbed one by one. Each opens on its own screen with the principles and what
   the app does with them. */
import { ALL_STEPS, RAILS, RUNGS, type Rung } from '../data/ladder.ts';
import { chapterLink } from './book.ts';
import { commit, esc, hero, photo, state } from './core.ts';

/** The chapter of the book behind a step: the rails are chapters 2 and 3, the rungs 4 to 13. */
const chapterOf = (r: Rung) => (r.id === 'sustain' ? 2 : r.id === 'mindset' ? 3 : r.n + 3);

const isRead = (id: string) => state.read.includes(id);

export function ladderHtml(): string {
  const done = ALL_STEPS.filter((s) => isRead(s.id)).length;
  const rail = (r: Rung) => `<a class="rail-card rise ${isRead(r.id) ? 'read' : ''}" href="#/rung/${r.id}" style="--img:url('${photo(r.photo)}')"><span class="kicker">Balustradă</span><b>${esc(r.title)}</b><small>${esc(r.line)}</small></a>`;
  const rungs = [...RUNGS].reverse().map((r, i) => `<a class="rung rise ${isRead(r.id) ? 'read' : ''}" href="#/rung/${r.id}" style="--i:${i}"><span class="num">${r.n}</span><span class="txt"><b>${esc(r.title)}</b><small>${esc(r.line)}</small></span><span class="dot"></span></a>`).join('');
  return `${hero('stairs', `${done} din ${ALL_STEPS.length} parcurse`, 'Scara mușchilor', 'Două balustrade te țin pe drum; zece trepte, de jos în sus, construiesc mușchiul. Urci în ordine: o treaptă de sus nu ține fără cele de dedesubt.')}
  <div class="pad"><div class="rails">${RAILS.map(rail).join('')}</div>
    <div class="ladder">${rungs}</div>
    <p class="hint center">Sursa: <i>The Muscle Ladder</i>, Jeff Nippard, 2024. Capitolele întregi și cele 20 de programe sunt în <a href="#/cartea"><u>Cartea</u></a>.</p></div>`;
}

export function rungHtml(id: string): string {
  const r = ALL_STEPS.find((x) => x.id === id);
  if (!r) return '<div class="pad"><p>Treapta nu există.</p></div>';
  const i = ALL_STEPS.indexOf(r);
  const prev = ALL_STEPS[i - 1], next = ALL_STEPS[i + 1];
  return `${hero(r.photo, r.n ? `Treapta ${r.n}` : 'Balustradă', r.title, esc(r.line))}
  <div class="pad">
    <ol class="points">${r.points.map((p, j) => `<li class="rise" style="--i:${j}">${esc(p)}</li>`).join('')}</ol>
    <section class="card app-does rise"><span class="kicker">Ce face aplicația pentru tine</span><p>${esc(r.app)}</p></section>
    ${chapterLink(chapterOf(r), 'Capitolul întreg, punct cu punct')}
    <button class="${isRead(r.id) ? 'ghost' : 'primary'} wide" data-read="${r.id}">${isRead(r.id) ? 'Parcursă ✓' : 'Am parcurs treapta'}</button>
    <div class="pager">${prev ? `<a href="#/rung/${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#/rung/${next.id}">${esc(next.title)} →</a>` : '<span></span>'}</div>
  </div>`;
}

export function toggleRead(id: string): void {
  state.read = isRead(id) ? state.read.filter((x) => x !== id) : [...state.read, id];
  commit();
}
