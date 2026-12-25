/* Motion: what moves, when, and never without a reason. A screen's photo opens rung by rung, its blocks come in as they
   are reached, numbers count, charts draw, folds and sheets follow the finger. A redraw of the same screen changes only
   what changed, so its values can move there. Everything stands still under "reduce motion". */

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(.16, 1, .3, 1)';

// ---- haptics
// Android has navigator.vibrate. iOS has no API, but flipping a native switch gives its own tick, so a hidden one is.
let flip: HTMLLabelElement | null = null;
export function haptic(kind: 'light' | 'success' = 'light'): void {
  try {
    if ('vibrate' in navigator) { navigator.vibrate(kind === 'success' ? [10, 60, 16] : 8); return; }
    if (!flip) {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-9px;top:-9px';
      box.setAttribute('aria-hidden', 'true');
      box.innerHTML = '<input type="checkbox" switch id="hx" tabindex="-1"><label for="hx"></label>';
      document.body.append(box);
      flip = box.querySelector('label');
    }
    flip?.click();
    if (kind === 'success') window.setTimeout(() => flip?.click(), 90);
  } catch { /* no haptics on this device */ }
}

// ---- numbers
const format = (v: number, digits: number) => v.toLocaleString('ro-RO', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Runs a number from one value to another; the element ends on exactly what the screen wrote. */
function run(el: HTMLElement, from: number, to: number, ms = 900): void {
  const digits = Number(el.dataset['digits'] ?? 0), last = format(to, digits), t0 = performance.now();
  if (still() || from === to) { el.textContent = last; return; }
  const step = (t: number) => {
    if (!el.isConnected) return;
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = k < 1 ? format(from + (to - from) * (1 - Math.pow(1 - k, 4)), digits) : last;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---- blocks, charts and numbers come in when they are reached
let seen: IntersectionObserver | null = null;
function observer(): IntersectionObserver {
  seen ??= new IntersectionObserver((entries, io) => {
    const now = entries.filter((x) => x.isIntersecting).map((x) => x.target);
    now.forEach((el, i) => {
      io.unobserve(el);
      if (!(el instanceof HTMLElement)) return;
      el.style.setProperty('--d', `${Math.min(i, 8) * 55}ms`);
      el.classList.add('in');
      const own = el.matches('[data-count]') ? [el] : [];
      for (const n of [...own, ...el.querySelectorAll<HTMLElement>('[data-count]')]) if (!n.dataset['ran']) { n.dataset['ran'] = '1'; run(n, 0, Number(n.dataset['count'])); }
    });
  }, { rootMargin: '0px 0px -7% 0px', threshold: 0.04 });
  return seen;
}

/** Watches the blocks of a screen that have not come in yet. */
export function watch(root: Element): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-in]:not(.in)')) observer().observe(el);
}

// ---- the photo drifts with the scroll, and the title moves into the bar
let bar: HTMLElement | null = null;
export function followScroll(): void {
  bar = document.getElementById('bar');
  let queued = false;
  const paint = () => {
    queued = false;
    const y = Math.max(0, scrollY), hero = document.querySelector<HTMLElement>('#app .hero');
    if (hero) {
      const h = hero.offsetHeight;
      if (y < h && !still()) hero.style.setProperty('--y', y.toFixed(0));
      bar?.classList.toggle('on', y > h - 96);
    } else bar?.classList.toggle('on', y > 40);
    for (const el of document.querySelectorAll<HTMLElement>('#app [data-drift]')) {
      const box = el.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight && !still()) el.style.setProperty('--k', ((box.top + box.height / 2) / innerHeight - 0.5).toFixed(3));
    }
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  paintScroll = paint;
}
let paintScroll: () => void = () => {};
export const scrolled = () => paintScroll();

// ---- from one screen to the next
export type Way = 'tab-next' | 'tab-prev' | 'in' | 'back' | 'none';

/** Whether the browser can move from one screen to the next; without it, and under the opening, the new screen simply opens. */
export const glides = (way: Way) => way !== 'none' && !still() && !document.body.classList.contains('opening') && 'startViewTransition' in document && document.visibilityState === 'visible';

/** Ten bands, the lowest first, each growing up from its own foot: the new photo opens over the old one rung by rung. */
function rungFrames(): Keyframe[] {
  const STEPS = 28, ease = (k: number) => 1 - Math.pow(1 - k, 3);
  return Array.from({ length: STEPS + 1 }, (_, s) => {
    const bands = Array.from({ length: 10 }, (_, i) => {
      const k = ease(Math.min(1, Math.max(0, (s / STEPS - i * 0.05) / 0.55))), foot = 100 - i * 10, head = foot - 10.2 * k;
      return `0% ${foot}%,0% ${head.toFixed(2)}%,100% ${head.toFixed(2)}%,100% ${foot}%,0% ${foot}%`;
    });
    return { clipPath: `polygon(${bands.join(',')})` };
  });
}

let turn = 0;
/** The new screen takes the place of the old one: the photo carries over, the rest slides the way the user went.
 *  `wipe`: a new photo opens over the old one; the same photo on both screens only changes its size. */
export function change(paint: () => void, way: Way, wipe: boolean): void {
  if (!glides(way)) { paint(); return; }
  const root = document.documentElement, mine = ++turn;
  root.dataset['way'] = way;
  delete root.dataset['drawn'];
  if (wipe) root.dataset['wipe'] = ''; else delete root.dataset['wipe'];
  // a photo already scrolled away has nothing to hand over: it would fly in from above
  const old = document.querySelector<HTMLElement>('#app .hero > .ph'), src = old?.querySelector('img')?.src;
  if (old && wipe && old.getBoundingClientRect().bottom < 80) old.style.viewTransitionName = 'none';
  const done = () => {
    // a newer move may already be under way, with its own marks
    if (mine !== turn) return;
    for (const mark of ['way', 'wipe', 'drawn']) delete root.dataset[mark];
    for (const el of document.querySelectorAll<HTMLElement>('#app .ph')) el.style.viewTransitionName = '';
  };
  // the new photo gets a moment to decode: a black box that fills in later would spoil the move
  const draw = async () => {
    paint();
    root.dataset['drawn'] = '';
    const img = document.querySelector<HTMLImageElement>('#app .hero img');
    if (img?.src === src) delete root.dataset['wipe'];
    if (img && !img.complete) await Promise.race([img.decode().catch(() => {}), new Promise((r) => { window.setTimeout(r, 160); })]);
  };
  const move = document.startViewTransition(draw);
  move.ready.then(() => {
    if (root.dataset['wipe'] != null && mine === turn && document.querySelector('#app .hero > .ph')) root.animate(rungFrames(), { duration: 640, pseudoElement: '::view-transition-new(photo)' });
  }).catch(() => { /* a second tap skips the first move: that is not an error */ });
  move.finished.then(done, done);
}

/** The tapped tile gives its photo to the screen it opens, and takes it back on return. */
export function carry(from: Element | null | undefined): boolean {
  const photo = (from?.closest('[data-lends]') ?? from)?.querySelector<HTMLElement>('.ph');
  if (!photo || still() || !('startViewTransition' in document)) return false;
  for (const el of document.querySelectorAll<HTMLElement>('#app .ph')) el.style.viewTransitionName = 'none';
  photo.style.viewTransitionName = 'photo';
  return true;
}

// ---- a redraw that keeps what is already on the screen
/** What the reader or this file set on a live node, and no markup knows: a fold left open, a block already in view. */
const OWN = ['style', 'data-ran', 'open'];
function attributes(from: Element, to: Element): void {
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name) && !OWN.includes(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) {
    if (name === 'open') continue;
    if (name === 'style' && from instanceof HTMLElement && to instanceof HTMLElement) { for (const x of to.style) from.style.setProperty(x, to.style.getPropertyValue(x)); continue; }
    const next = name === 'class' && from.classList.contains('in') ? `${value} in` : value;
    if (from.getAttribute(name) !== next) from.setAttribute(name, next);
  }
}

const same = (a: Node, b: Node) => a.nodeType === b.nodeType && a.nodeName === b.nodeName
  && (!(a instanceof Element) || !(b instanceof Element) || (a.id === b.id && a.getAttribute('data-key') === b.getAttribute('data-key')));

/** Brings the live nodes to the new markup one by one: what stayed keeps its place, what changed moves there. */
export function morph(from: Element, to: Element): void {
  attributes(from, to);
  if (from instanceof HTMLElement && from.dataset['count'] != null && from.dataset['ran']) {
    const old = Number(from.textContent?.replace(/\./g, '').replace(',', '.') ?? 0), next = Number(from.dataset['count']);
    run(from, Number.isFinite(old) ? old : next, next, 600);
    return;
  }
  if (from instanceof HTMLInputElement && to instanceof HTMLInputElement) {
    from.checked = to.checked;
    if (document.activeElement !== from) from.value = to.value;
    return;
  }
  let at: ChildNode | null = from.firstChild;
  for (const next of [...to.childNodes]) {
    let match: ChildNode | null = at;
    while (match && !same(match, next)) match = match.nextSibling;
    if (!match) { from.insertBefore(next, at); continue; }
    while (at && at !== match) { const gone: ChildNode = at; at = at.nextSibling; gone.remove(); }
    at = match.nextSibling;
    if (match instanceof Element && next instanceof Element) morph(match, next);
    else if (match.nodeValue !== next.nodeValue) match.nodeValue = next.nodeValue;
  }
  while (at) { const gone: ChildNode = at; at = at.nextSibling; gone.remove(); }
}

/** The same for a part of the screen, from its new contents. */
export function patch(el: Element, html: string): void {
  const next = el.cloneNode(false);
  if (!(next instanceof Element)) return;
  next.innerHTML = html;
  morph(el, next);
}

// ---- folds
/** Opens or closes a <details> at the pace of the eye instead of at once. */
export function fold(box: HTMLDetailsElement): void {
  const head = box.querySelector('summary');
  if (!head || still()) { box.open = !box.open; return; }
  const from = box.offsetHeight, opening = !box.open || box.classList.contains('closing');
  box.getAnimations().forEach((a) => a.cancel());
  box.classList.toggle('closing', !opening);
  if (opening) box.open = true;
  const edges = box.offsetHeight - box.clientHeight, pad = getComputedStyle(box);
  const to = opening ? box.scrollHeight + edges : head.offsetHeight + edges + parseFloat(pad.paddingTop) + parseFloat(pad.paddingBottom);
  box.style.overflow = 'hidden';
  const move = box.animate({ height: [`${from}px`, `${to}px`] }, { duration: opening ? 420 : 280, easing: OUT });
  move.onfinish = () => { box.style.overflow = ''; if (!opening) { box.open = false; box.classList.remove('closing'); } };
  move.oncancel = () => { box.style.overflow = ''; };
}

// ---- the sheet follows the finger
export function dragSheet(sheet: HTMLElement, close: () => void): void {
  let start = 0, last = 0, speed = 0, at = 0, card: HTMLElement | null = null;
  sheet.addEventListener('pointerdown', (ev) => {
    const t = ev.target;
    const el = t instanceof Element ? t.closest<HTMLElement>('.sheet-card') : null;
    // inside a scrolled list the finger scrolls; from its top, or by the handle, it pulls the sheet
    if (!el || el.scrollTop > 0 || (t instanceof Element && t.closest('input, select, textarea'))) return;
    card = el; start = last = ev.clientY; at = ev.timeStamp; speed = 0;
  });
  sheet.addEventListener('pointermove', (ev) => {
    if (!card) return;
    const y = Math.max(0, ev.clientY - start);
    speed = (ev.clientY - last) / Math.max(1, ev.timeStamp - at);
    last = ev.clientY; at = ev.timeStamp;
    if (y < 6) return;
    card.style.transition = 'none';
    card.style.transform = `translateY(${y}px)`;
    sheet.style.setProperty('--dim', String(Math.max(0, 1 - y / 420)));
  });
  const end = () => {
    if (!card) return;
    const y = last - start, held = card;
    card = null;
    held.style.transition = ''; held.style.transform = '';
    sheet.style.removeProperty('--dim');
    if (y > 110 || (y > 24 && speed > 0.6)) close();
  };
  sheet.addEventListener('pointerup', end);
  sheet.addEventListener('pointercancel', end);
}

// ---- a chart read with the finger
export function scrub(root: HTMLElement): void {
  const move = (ev: PointerEvent) => {
    const t = ev.target;
    const box = t instanceof Element ? t.closest<HTMLElement>('[data-points]') : null;
    if (!box) return;
    const points = (box.dataset['points'] ?? '').split('|').map((x) => x.split('~'));
    const r = box.getBoundingClientRect(), i = Math.round(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * (points.length - 1));
    const [x = '0', y = '0', value = '', day = ''] = points[i] ?? [];
    box.classList.add('reading');
    box.style.setProperty('--x', `${x}%`); box.style.setProperty('--py', `${y}%`);
    const tip = box.querySelector('.tip-at');
    if (tip && tip.textContent !== `${value} ${day}`) { tip.innerHTML = `<b>${value}</b> ${day}`; haptic(); }
  };
  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerdown', move, { passive: true });
  const off = () => root.querySelectorAll('.reading').forEach((x) => x.classList.remove('reading'));
  root.addEventListener('pointerup', off); root.addEventListener('pointercancel', off); root.addEventListener('pointerleave', off);
}
