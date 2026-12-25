/* Plays the film on a canvas inside #opening. ui/opening.ts owns the rest: on which day it plays, what is there instead
   when it cannot, and how the app takes over under it. */
import { loadArt } from './art.ts';
import { AT, REST, stageFor, type Facts, type Mark } from './film.ts';
import { fontReady } from './letters.ts';
import { makeFilm } from './scene.ts';

/** Canvas pixels to one of the screen's, and fewer of them once ten frames took longer than this many milliseconds each. */
const FINE = 2.5, COARSER: { than: number; pixels: number }[] = [{ than: 27, pixels: 1.6 }, { than: 45, pixels: 1 }];
/** Moments that have all of it between them. */
const REHEARSED = [0.12, AT.strike - 0.03, AT.strike + 0.2, AT.sets + 0.3, AT.eyes + 0.1, AT.bolt + 0.1, AT.name + 0.15, REST];
/** From here to the way out nothing moves. */
const SETTLED = 5.66;

export interface Show {
  facts: Facts;
  /** Only the last picture: under "reduce motion". */
  still: boolean;
  /** Asked once everything is ready: it may be too late, or tapped away. */
  wanted: () => boolean;
  mark: () => Mark | null;
  /** The picture stands still for a moment: the app can be drawn under it now, without a stumble in the film. */
  settles: () => void;
  /** The slats begin to open: the app plays its own entrance now. */
  leaves: () => void;
  ends: () => void;
}
/** What the film on the screen can be told: to open onto the app at once, or to give everything back. */
export interface Playing { skip: () => void; stop: () => void }

export async function play(root: HTMLElement, show: Show): Promise<Playing | null> {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('webgl');
  const free = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  let density = Math.min(devicePixelRatio || 1, FINE), at = show.still ? REST : 0, leaving = -1, over = false, mark: Mark | null = null;
  try {
    const [art] = await Promise.all([loadArt(), fontReady()]);
    if (!show.wanted()) { free(); return null; }
    const film = makeFilm(gl, art, show.facts);
    const size = () => film.size(stageFor(root.clientWidth, root.clientHeight, parseFloat(getComputedStyle(root).paddingTop) || 0), density);
    size();
    if (!show.still) {
      // everything once before anything is seen: otherwise the card gets ready in the middle of the film, and it stops
      // for a fifth of a second. Reading a pixel back, only at the end, waits for all of it
      for (const t of REHEARSED) film.draw(t, -1, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    film.draw(at, leaving, mark);
    root.replaceChildren(canvas);

    const again = () => { if (!over) { size(); film.draw(at, leaving, mark); } };
    const stop = () => { if (over) return; over = true; removeEventListener('resize', again); free(); };
    addEventListener('resize', again);
    canvas.addEventListener('webglcontextlost', () => { if (!over) { stop(); show.ends(); } });
    if (show.still) return { skip: show.ends, stop };

    let last = 0, pace = Infinity, slow = 0, settled = false, told = false;
    const leave = () => { if (leaving < 0) { leaving = 0; mark = show.mark(); } };
    const frame = (now: number) => {
      if (over) return;
      const passed = last ? now - last : 0;
      last = now;
      // an iPhone that saves its battery draws 30 frames a second however little there is to draw: that is not slowness,
      // and fewer pixels would only blur the film
      if (passed) pace = Math.min(pace, passed);
      const next = COARSER.find((c) => c.pixels < density);
      slow = next && passed > Math.max(next.than, pace * 1.3) ? slow + 1 : Math.max(0, slow - 1);
      if (next && slow > 10) { slow = 0; density = next.pixels; size(); }
      // a stop of the page does not make the film jump
      const step = Math.min(passed, 200) / 1000;
      if (leaving >= 0) leaving += step;
      // tapped away in the middle, it goes on more slowly behind the slats
      at += leaving >= 0 ? step * 0.3 : step;
      if (at >= AT.leave) leave();
      if (!settled && (at >= SETTLED || leaving >= 0)) { settled = true; show.settles(); }
      film.draw(at, leaving, mark);
      if (leaving > 0.24 && !told) { told = true; show.leaves(); }
      if (leaving >= AT.end - AT.leave) { stop(); show.ends(); return; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    return { skip: leave, stop };
  } catch (e) {
    free();
    throw e;
  }
}
