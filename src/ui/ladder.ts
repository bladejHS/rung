/* Scara: a real ladder, climbed from the ground up. Ten rungs between two rails; a rung is solid once it is read. Each
   opens on its own screen with the principles and what the app does with them. */
import { ALL_STEPS, RAILS, RUNGS, type Rung } from '../data/ladder.ts';
import { techniquesHtml } from './advanced.ts';
import { chapterLink, onward } from './book.ts';
import { commit, esc, hero, picture, rungs, state, TICK } from './core.ts';

/** The chapter of the book behind a step: the rails are chapters 2 and 3, the rungs 4 to 13. */
const chapterOf = (r: Rung) => (r.id === 'sustain' ? 2 : r.id === 'mindset' ? 3 : r.n + 3);

const isRead = (id: string) => state.read.includes(id);
const nameOf = (r: Rung) => (r.n ? `treapta ${r.n}, ${r.title}` : `balustrada ${r.title}`);

export function ladderHtml(): string {
  const done = ALL_STEPS.filter((s) => isRead(s.id)).length, next = ALL_STEPS.find((s) => !isRead(s.id));
  const steps = [...RUNGS].reverse().map((r) => `<a class="rung ${isRead(r.id) ? 'read' : ''} ${r === next ? 'next' : ''}" data-in data-carry href="#/rung/${r.id}"><span class="num">${r.n}</span><span class="txt"><b>${esc(r.title)}</b><small>${esc(r.line)}</small></span>${isRead(r.id) ? TICK : ''}</a>`).join('');
  const rail = (r: Rung) => `<a class="tile ${isRead(r.id) ? 'read' : ''}" data-carry href="#/rung/${r.id}"><div class="ph">${picture(r.photo)}</div><b>${esc(r.title)}</b><small>${esc(r.line)}</small></a>`;
  return `${hero('turf', 'Scara', 'Zece trepte construiesc mușchiul, două balustrade te țin pe drum. O treaptă de sus nu ține fără cele de dedesubt.', done ? `${done} din ${ALL_STEPS.length} citite` : '')}
  <div class="pad">
    ${next ? `<a class="primary wide" data-in data-carry href="#/rung/${next.id}">${done ? 'Continuă cu' : 'Începe cu'} ${esc(nameOf(next))}</a>` : ''}
    <div class="ladder"><i class="rail" data-in></i><i class="rail right" data-in></i>${steps}</div>
    <section class="sect" data-in><h2>Balustradele</h2><div class="pair">${RAILS.map(rail).join('')}</div></section>
    <p class="hint" data-in>După <i>The Muscle Ladder</i>, Jeff Nippard, 2024. Capitolele întregi și cele 20 de programe sunt în <a class="link" href="#/cartea">Cartea</a>.</p></div>`;
}

export function rungHtml(id: string): string {
  const r = ALL_STEPS.find((x) => x.id === id);
  if (!r) return '<div class="pad gone"><h1>Treapta aceasta nu există.</h1><a class="primary wide" href="#/ladder">Înapoi la Scara</a></div>';
  const i = ALL_STEPS.indexOf(r), prev = ALL_STEPS[i - 1], next = ALL_STEPS[i + 1];
  return `${hero(r.photo, r.title, `${esc(r.line)}${r.n ? rungs(RUNGS.length, r.n) : ''}`, r.n ? `Treapta ${r.n} din ${RUNGS.length}` : 'Balustradă')}
  <div class="pad">
    <ul class="points">${r.points.map((p) => `<li data-in>${esc(p)}</li>`).join('')}</ul>
    ${r.id === 'advanced' ? techniquesHtml() : ''}
    <section class="plate does" data-in><h2>Ce face aplicația pentru tine</h2><p>${esc(r.app)}</p></section>
    ${chapterLink(chapterOf(r), 'Capitolul întreg, punct cu punct')}
    ${next ? onward(`#/rung/${next.id}`, next.photo, `Urmează ${next.n ? `treapta ${next.n}` : 'a doua balustradă'}`, next.title) : '<a class="primary wide" data-in href="#/ladder">Ai urcat toată scara</a>'}
    ${prev ? `<a class="ghost wide" data-in href="#/rung/${prev.id}">Înapoi la ${prev.n ? `treapta ${prev.n}` : `balustrada ${esc(prev.title)}`}</a>` : ''}
  </div>`;
}

/** A step counts as read once it is opened. */
export function markRead(id: string): void {
  if (isRead(id) || !ALL_STEPS.some((s) => s.id === id)) return;
  state.read = [...state.read, id];
  commit();
}
