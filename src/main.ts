/* RUNG: routing with the way back, the bars, the sheet, the opening, and one delegated listener for every screen. */
import './styles.css';
import { go, render, route, setRenderer, state, today } from './ui/core.ts';
import { homeHtml, pickDay, saveWhy, SECTIONS, tile } from './ui/home.ts';
import { markCardio } from './ui/cardio.ts';
import { dayHtml, markDay, reviewDue } from './ui/dayreview.ts';
import { quizBind, quizHtml } from './ui/quiz.ts';
import { pickSwap, programHtml, swapSheet } from './ui/program.ts';
import { addRest, keepAwake, rate, sessionBind, sessionHtml, stopRest } from './ui/session.ts';
import { ladderHtml, markRead, rungHtml } from './ui/ladder.ts';
import { dimmerText, exerciseHtml, maxSubmit, runPillar, techniqueHtml } from './ui/technique.ts';
import { markPhotos, progressHtml } from './ui/progress.ts';
import { hoursText, markSign, recoveryHtml, recoverySubmit, togglePain, toggleSign } from './ui/recovery.ts';
import { chapterHtml, chaptersHtml, hitsHtml, markSection, refreshBook, scrollToSection, submitUnlock } from './ui/book.ts';
import { pickTechnique } from './ui/advanced.ts';
import { bookProgramHtml, followSheet, programsHtml, setFilter, submitFollow } from './ui/bookprograms.ts';
import { cloudAction, cloudInit } from './ui/cloud.ts';
import { letPilotPick, pilot, pilotHtml, undo } from './ui/pilot.ts';
import { importBackup, saveBodyKg, settingsAction, settingsHtml } from './ui/settings.ts';
import { opening } from './ui/opening.ts';
import { carry, change, dragSheet, fold, followScroll, glides, haptic, patch, scrolled, scrub, watch, type Way } from './ui/motion.ts';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const bar = document.getElementById('bar');
const sheet = document.getElementById('sheet');

const TABS: [string, string, string][] = [
  ['home', 'Azi', '<path d="M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 5.5v3M5 9.6l1.9 1.6M19 9.6l-1.9 1.6"/>'],
  ['program', 'Program', '<path d="M6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10A2.5 2.5 0 0 1 6.5 5M8.5 3v3.5M15.5 3v3.5M8 11h8M8 15.5h5"/>'],
  ['ladder', 'Scara', '<path d="M8 3v18M16 3v18M8 7.5h8M8 12h8M8 16.5h8"/>'],
  ['progress', 'Progres', '<path d="M4 18 9.5 11.5l4 3.5L20 7M15 7h5v5"/>'],
  ['more', 'Mai mult', '<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z"/>'],
];
/** The tab a screen belongs to, and the screen above it when there is no way back. */
const TAB: Record<string, string> = { ziua: 'home', session: 'program', books: 'program', bp: 'program', rung: 'ladder', technique: 'more', recovery: 'more', auto: 'more', settings: 'more', ex: 'more', cartea: 'more', cap: 'more' };
const ABOVE: Record<string, string> = { rung: 'ladder', bp: 'books', cap: 'cartea', ex: 'technique' };
const isTab = (name: string) => TABS.some(([id]) => id === name);

function paintBars(name: string): void {
  if (nav) {
    if (!nav.childElementCount) nav.innerHTML = `<i class="pin" aria-hidden="true"></i>${TABS.map(([id, label, icon]) => `<a href="${id === 'more' ? '#' : `#/${id}`}" ${id === 'more' ? 'data-more' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon.replace('<path', '<path pathLength="1"')}</svg><span>${label}</span></a>`).join('')}`;
    const at = TABS.findIndex(([id]) => id === (TAB[name] ?? name));
    nav.style.setProperty('--at', String(Math.max(0, at)));
    nav.querySelectorAll('a').forEach((a, i) => { a.classList.toggle('on', i === at); if (i === at) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    nav.classList.toggle('hidden', name === 'quiz' || name === 'session');
  }
  const title = bar?.querySelector('b'), h1 = app?.querySelector('h1');
  if (title) title.textContent = name === 'home' ? 'Azi' : h1?.getAttribute('aria-label') ?? h1?.textContent ?? '';
  bar?.classList.toggle('sub', !isTab(name) && name !== 'quiz');
  bar?.classList.toggle('gone', name === 'quiz');
}

/** What lies under an open sheet is out of reach of the keyboard and of a screen reader. */
const under = [app, nav, bar];
/** What had the focus before the sheet, and gets it back. */
let opener: HTMLElement | null = null;

function openSheet(html: string): void {
  if (!sheet) return;
  if (!sheet.classList.contains('on')) opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  sheet.innerHTML = `<div class="sheet-bg" data-close></div><div class="sheet-card" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  // the first frame closed, the next one open: otherwise nothing moves
  sheet.getBoundingClientRect();
  sheet.classList.add('on');
  sheet.querySelector<HTMLElement>('.sheet-card')?.focus({ preventScroll: true });
  for (const el of under) if (el) el.inert = true;
}
function closeSheet(): void {
  if (!sheet?.classList.contains('on')) return;
  sheet.classList.remove('on');
  for (const el of under) if (el) el.inert = false;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
}

// ---- the way through the app: each entry of the history knows its place and where it was scrolled
const placeOf = (): number | null => { const s: unknown = history.state; return typeof s === 'object' && s !== null && 'i' in s && typeof s.i === 'number' ? s.i : null; };
const tops: number[] = [];
let at = placeOf() ?? 0;
if (placeOf() == null) history.replaceState({ i: 0 }, '');
history.scrollRestoration = 'manual';

function back(): void { if (at > 0) history.back(); else go(ABOVE[shown] ?? 'home'); }

/** A range such as 8–10, a page number and a short name such as Pull-Up stay on one line. */
const whole = (html: string) => html.replace(/(\d)–(?=\d)/g, '$1\u2060–\u2060').replace(/\bp\. (?=\d)/g, 'p.\u00a0').replace(/\b(Pull|Push|Chin|Step|Sit|EZ|T)-(?=[A-Z])/g, '$1\u2060-\u2060');

/** The screen on show, its address, and the day it was drawn on. */
let shown = '', address = '', drawnOn = '';
/** A tile is lending its photo to the screen being opened. */
let lent = false;

const partOf = () => Number(app?.querySelector<HTMLElement>('.part')?.dataset['at'] ?? 0);
/** A new part slides in from its own side; scrolled further down, it starts right under its bar. */
function turnPart(was: number): void {
  const part = app?.querySelector<HTMLElement>('.part'), head = app?.querySelector<HTMLElement>('.hero');
  part?.style.setProperty('--dir', String(Math.sign(partOf() - was)));
  part?.classList.add('turn');
  if (head && bar) scrollTo({ top: Math.min(scrollY, head.offsetHeight - bar.offsetHeight) });
}

function view(way: Way = 'none', top = 0): void {
  if (!app) return;
  const [name = 'home', a, b] = route();
  if (!state.profile && name !== 'quiz') { location.replace('#/quiz'); return; }
  closeSheet();
  // the autopilot waits for the end of a session: nothing changes under the lifter's hands
  if (shown === 'session' && name !== 'session') pilot();
  if (name === 'rung') markRead(a ?? '');
  if (name === 'ziua') markDay(a ?? '');
  void keepAwake(name === 'session');
  const from = address, before = shown;
  shown = name; address = location.hash; drawnOn = today();
  const html: Record<string, () => string> = {
    quiz: quizHtml, home: homeHtml, program: () => programHtml(a), ladder: ladderHtml, technique: techniqueHtml,
    progress: progressHtml, recovery: recoveryHtml, auto: pilotHtml, settings: settingsHtml,
    ziua: () => dayHtml(a ?? ''), session: () => sessionHtml(a ?? '', b), rung: () => rungHtml(a ?? ''), ex: () => exerciseHtml(a ?? ''),
    cartea: chaptersHtml, cap: () => chapterHtml(a ?? '', b), books: programsHtml, bp: () => bookProgramHtml(a ?? ''),
  };
  const inner = whole((html[name] ?? homeHtml)()), live = app.firstElementChild;
  // from one part of Program to another the header stays, and only what lies under it changes
  const turned = name === 'program' && before === 'program' && from !== address;
  if (live && (from === address || turned)) {
    const was = partOf();
    patch(live, inner);
    if (turned) turnPart(was);
    paintBars(name); watch(app); scrolled();
    return;
  }
  const wipe = !lent && way !== 'back' && glides(way), kind = lent ? 'lent' : way === 'back' ? 'calm' : wipe ? 'wiped' : '';
  lent = false;
  change(() => {
    document.body.dataset['view'] = name;
    document.body.classList.remove('building');
    document.querySelector('.finale')?.remove();
    app.innerHTML = `<main class="view ${kind}" tabindex="-1">${inner}</main>`;
    paintBars(name);
    if (name === 'quiz') quizBind();
    if (name === 'session') sessionBind(a ?? '', b);
    if (before) app.querySelector('main')?.focus({ preventScroll: true });
    scrollTo({ top });
    if (name === 'cap' && way !== 'back') scrollToSection(b);
    // on the way back the photo returns to the tile it came from
    if (way === 'back') {
      const tileOf = [...app.querySelectorAll('[data-carry]')].find((x) => x.getAttribute('href') === from), box = tileOf?.getBoundingClientRect();
      if (box && box.bottom > 0 && box.top < innerHeight) carry(tileOf);
    }
    watch(app); scrolled();
  }, way, wipe);
}

setRenderer(() => view());

// Safari draws its own transition while a finger swipes back: ours on top of it would play twice
let drawn = false;
addEventListener('popstate', (ev) => { drawn = ev.hasUAVisualTransition === true; });
addEventListener('hashchange', () => {
  tops[at] = scrollY;
  const known = placeOf(), next = route()[0] ?? 'home', here = known ?? at + 1;
  if (known == null) history.replaceState({ i: here }, '');
  const order = (n: string) => TABS.findIndex(([id]) => id === n);
  const way: Way = drawn ? 'none' : isTab(shown) && isTab(next) ? (order(next) >= order(shown) ? 'tab-next' : 'tab-prev') : here < at ? 'back' : 'in';
  drawn = false; at = here;
  view(way, known == null ? 0 : tops[here] ?? 0);
});

document.addEventListener('click', (ev) => {
  // an icon is an SVGElement, not an HTMLElement: a tap right on it must count too
  const t = ev.target;
  if (!(t instanceof Element)) return;
  const box = t.closest('summary')?.parentElement;
  if (box instanceof HTMLDetailsElement) { ev.preventDefault(); fold(box); return; }
  const link = t.closest<HTMLAnchorElement>('a[data-carry]');
  if (link) lent = link.getAttribute('href') !== location.hash && carry(link);
  const el = t.closest<HTMLElement>('[data-back],[data-leave],[data-more],[data-close],[data-day],[data-swap],[data-pick],[data-tech],[data-pillar],[data-photo],[data-rest],[data-rate],[data-redo],[data-export],[data-damaged],[data-reset],[data-forget],[data-follow],[data-letpick],[data-bf],[data-openall],[data-pain],[data-undo],[data-cardio],[data-cloud],[data-part],[data-film]');
  if (!el) return;
  const d = el.dataset;
  if (d['back'] != null) { back(); return; }
  // a finished session gives its place to the review of the day: the way back does not pass through it again
  if (d['leave']) { history.replaceState({ i: at }, '', d['leave']); view('in'); return; }
  if (d['more'] != null) {
    ev.preventDefault();
    haptic();
    openSheet(`<div class="sheet-in"><h2>Secțiuni</h2><div class="pair">${[...SECTIONS.filter((x) => x.go !== 'ladder'), { go: 'settings', title: 'Setări', line: 'Profil, legături, surse', img: 'rack' }].map(tile).join('')}</div></div>`);
    return;
  }
  if (d['close'] != null) { closeSheet(); return; }
  if (d['film'] != null) { opening(true); go('home'); return; }
  if (d['part'] != null) {
    ev.preventDefault();
    const to = el.getAttribute('href');
    if (!to || to === location.hash) return;
    // the parts are one place on the way back, not three
    history.replaceState({ i: at }, '', to);
    haptic(); view();
    return;
  }
  if (d['day'] != null) { pickDay(Number(d['day'])); return; }
  if (d['swap']) { openSheet(swapSheet(d['swap'])); return; }
  if (d['pick'] != null) { pickSwap(d['pick']); return; }
  if (d['tech']) { pickTechnique(d['tech']); return; }
  if (d['follow']) { openSheet(followSheet(d['follow'])); return; }
  if (d['letpick'] != null) { letPilotPick(); return; }
  if (d['undo']) { undo(d['undo']); return; }
  if (d['cardio'] != null) { markCardio(Number(d['cardio'])); return; }
  if (d['cloud']) { cloudAction(d['cloud']); return; }
  if (d['bf']) { setFilter(d['bf']); return; }
  if (d['pain']) { togglePain(d['pain']); return; }
  if (d['openall'] != null) { app?.querySelectorAll<HTMLDetailsElement>('details.bsec:not([open])').forEach(fold); return; }
  if (d['pillar'] != null) { runPillar(el); return; }
  if (d['photo'] != null) { markPhotos(); return; }
  if (d['rate']) { rate(Number(d['rate'])); return; }
  if (d['rest'] === 'stop') { stopRest(); return; }
  if (d['rest'] === 'add') { addRest(30); return; }
  settingsAction(el);
});

document.addEventListener('submit', (ev) => {
  const f = ev.target;
  if (!(f instanceof HTMLFormElement) || !f.dataset['form']) return;
  ev.preventDefault();
  if (f.dataset['form'] === 'unlock') { void submitUnlock(f); return; }
  if (f.dataset['form'] === 'follow') { submitFollow(f); return; }
  if (f.dataset['form'] === 'why') { saveWhy(f); return; }
  if (f.dataset['form'] === 'bodykg') { saveBodyKg(f); return; }
  if (!maxSubmit(f)) recoverySubmit(f);
});

document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (!(t instanceof HTMLInputElement)) return;
  if (t.type === 'range') {
    t.style.setProperty('--at', String((Number(t.value) - Number(t.min)) / (Number(t.max) - Number(t.min))));
    haptic();
    const out = document.getElementById(t.dataset['sleep'] != null ? 'sleep-out' : 'dim-out');
    if (out) patch(out, t.dataset['sleep'] != null ? hoursText(Number(t.value)) : dimmerText(Number(t.value)));
  }
  if (t.dataset['booksearch'] != null) {
    const hits = document.getElementById('book-hits'), list = document.getElementById('book-list');
    const html = hitsHtml(t.value);
    if (hits) hits.innerHTML = html;
    list?.classList.toggle('off', html !== '');
  }
});

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t instanceof HTMLInputElement && t.dataset['sign'] != null) {
    const sign = Number(t.dataset['sign']), on = t.checked;
    haptic();
    if (shown === 'session') markSign(sign, on); else toggleSign(sign, on);
  }
  // emptied after it is read: the same file can be picked again
  if (t instanceof HTMLInputElement && t.id === 'imp' && t.files?.[0]) void importBackup(t.files[0]).then(() => { t.value = ''; });
});

// "toggle" does not bubble: caught on the way down
document.addEventListener('toggle', (ev) => {
  const t = ev.target;
  if (t instanceof HTMLDetailsElement && t.open && t.dataset['sec']) markSection(t.dataset['sec']);
}, true);

document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeSheet(); });

// left open overnight: the new day gets its own plan; opened again in the evening, Azi has the review of the day. In a
// session only the screen lock is taken back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (shown === 'session') { void keepAwake(true); return; }
  if (shown === 'quiz') return;
  if (drawnOn !== today()) { pilot(); render(); return; }
  if (shown === 'home' && reviewDue() && !app?.querySelector('.review')) render();
});

opening();
cloudInit();
followScroll();
if (sheet) dragSheet(sheet, closeSheet);
if (app) scrub(app);
if (!location.hash) location.replace(state.profile ? '#/home' : '#/quiz');
if (route()[0] !== 'session') pilot();
view('none', 0);

void refreshBook();
// the log lives only here: ask the browser not to clear it when space runs low
if (state.profile && 'storage' in navigator) void navigator.storage.persist().catch(() => false);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const worker = navigator.serviceWorker, had = worker.controller != null;
  addEventListener('load', () => { worker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* private window or blocked: only the use without a connection is lost */ }); });
  // An app on the home screen is resumed from memory, not launched again, so it would never look for a new version. It
  // asks each time it comes back to the screen, and takes the new one when nothing is in progress.
  const busy = () => shown === 'session' || shown === 'quiz' || !!sheet?.classList.contains('on') || document.querySelector('.finale, #opening, .rest.on') != null || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName ?? '');
  let waiting = false;
  const renew = () => { waiting = busy(); if (!waiting) location.reload(); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (waiting) renew();
    else void worker.getRegistration().then((r) => r?.update()).catch(() => { /* no connection: next time */ });
  });
  // A launch takes the page from the network, so after a deploy it is already the new one: nothing to reload.
  const isNewest = async (): Promise<boolean> => {
    const age = (name: string) => Number(name.split('-')[1]), [newest] = (await caches.keys()).filter((k) => k.startsWith('rung-')).sort((a, b) => age(b) - age(a));
    return newest != null && (await (await caches.open(newest)).match(import.meta.url)) != null;
  };
  worker.addEventListener('controllerchange', () => { if (had) void isNewest().catch(() => false).then((same) => { if (!same) renew(); }); });
}
