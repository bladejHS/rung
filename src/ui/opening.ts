/* The opening, once a day: a film of six seconds (src/opening) that ends in the app's own mark. Where it cannot play, or is
   not ready in time, ten rungs climb between their rails and open like slats, as before. A tap skips either. */
import { bigLifts } from '../logic/autopilot.ts';
import { factsFrom, type Mark } from '../opening/film.ts';
import type { Playing } from '../opening/play.ts';
import { program, state, today } from './core.ts';
import { markSvg } from './home.ts';
import { still } from './motion.ts';

/** How long the app may stay covered while the film gets ready, and how long its last picture stands when nothing may move. */
const PATIENCE = 2600, STANDS = 1400;

// the day's mark names the film: a new one is seen on the day it comes, not on the next. A day it was late for has one
// more try at the next launch
const KEY = 'rung:opened', day = () => `film ${new Date().toDateString()}`;
function seenToday(): boolean {
  try { return localStorage.getItem(KEY) === day(); } catch { return false; }
}
function mark(film: boolean): void {
  try { localStorage.setItem(KEY, film || localStorage.getItem(KEY) === `late ${day()}` ? day() : `late ${day()}`); } catch { /* storage blocked: it plays at every launch */ }
}

/** Where the app's mark stands: the ten lines of the end land on its rungs. */
function markOnScreen(): Mark | null {
  const box = document.querySelector('#app .mark svg')?.getBoundingClientRect();
  if (!box?.width || box.bottom < 0) return null;
  const unit = Math.min(box.width / 40, box.height / 48), x = box.left + (box.width - unit * 40) / 2, y = box.top + (box.height - unit * 48) / 2;
  return { left: x + unit * 10, right: x + unit * 30, rungs: Array.from({ length: 10 }, (_, i) => y + unit * (44 - i * 4)), thick: unit * 1.8 };
}

/** `asked`: from Setări. Then the film itself plays also where the system has its animations turned off. */
export function opening(asked = false): void {
  const body = document.body, el = document.getElementById('opening') ?? document.createElement('div');
  if (!asked && seenToday()) { el.remove(); return; }
  if (!el.isConnected) { el.id = 'opening'; el.setAttribute('aria-hidden', 'true'); body.prepend(el); }
  const calm = !asked && still();
  let now: 'waiting' | 'film' | 'ladder' | 'over' = 'waiting', film: Playing | null = null, tapped = false;
  el.className = 'dark';
  el.innerHTML = markSvg();
  body.classList.add('opening', 'covered');

  /** The app is there again, still waiting; then it plays its entrance, under what is left of the opening. */
  const draw = () => body.classList.remove('covered');
  const uncover = () => { draw(); el.classList.add('out'); body.classList.remove('opening'); };
  const end = () => {
    if (now === 'over') return;
    now = 'over';
    window.clearTimeout(late); window.clearTimeout(guard);
    uncover(); film?.stop();
    body.classList.remove('landing');
    el.remove();
  };
  const fade = () => { uncover(); el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease', fill: 'forwards' }).finished.then(end, end); };
  const ladder = () => {
    if (now !== 'waiting') return;
    mark(false);
    if (calm) { end(); return; }
    now = 'ladder';
    draw();
    el.className = 'plain';
    el.innerHTML = `${Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}"><b></b></i>`).join('')}<span class="op-rail"></span><span class="op-rail right"></span><strong>${[...'RUNG'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</strong>`;
    window.setTimeout(open, 1900);
  };
  const open = () => { if (now === 'ladder' && !el.classList.contains('out')) { uncover(); window.setTimeout(end, 1000); } };

  const late = window.setTimeout(ladder, PATIENCE);
  // whatever goes wrong, the app is not left under it
  const guard = window.setTimeout(end, 16000);
  el.addEventListener('click', () => {
    if (now === 'waiting') { mark(true); end(); } else if (now === 'ladder') open(); else if (calm) fade(); else { tapped = true; film?.skip(); }
  });

  const facts = () => { const prog = program(); return factsFrom(Object.values(state.logs), prog ? bigLifts(prog).map(({ e }) => e) : [], state.profile?.weightKg ?? 80, today()); };
  import('../opening/play.ts').then((m) => m.play(el, {
    facts: facts(), still: calm, mark: markOnScreen, settles: draw, leaves: uncover, ends: end,
    wanted: () => {
      if (now !== 'waiting') return false;
      now = 'film';
      window.clearTimeout(late);
      return true;
    },
  })).then((playing) => {
    if (!playing) return;
    film = playing;
    if (now === 'over') { playing.stop(); return; }
    mark(true);
    el.className = 'film';
    if (!calm) { body.classList.add('landing'); if (tapped) playing.skip(); return; }
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: 'ease' });
    window.setTimeout(fade, STANDS);
  }).catch(() => { if (now === 'film') now = 'waiting'; ladder(); });
}
