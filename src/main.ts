/* RUNG: routing, the bottom bar, the sheet, the opening, and one delegated listener for every screen. */
import './styles.css';
import { render, route, setRenderer, state, toast, today, go } from './ui/core.ts';
import { homeHtml, markCardio, markSvg, saveWhy } from './ui/home.ts';
import { quizBind, quizHtml } from './ui/quiz.ts';
import { pickSwap, programHtml, swapSheet } from './ui/program.ts';
import { addRest, keepAwake, sessionBind, sessionHtml, stopRest } from './ui/session.ts';
import { ladderHtml, markRead, rungHtml } from './ui/ladder.ts';
import { dimmerText, exerciseHtml, maxSubmit, techniqueHtml } from './ui/technique.ts';
import { markPhotos, progressHtml } from './ui/progress.ts';
import { markSign, recoveryHtml, recoverySubmit, togglePain, toggleSign } from './ui/recovery.ts';
import { chapterHtml, chaptersHtml, hitsHtml, markSection, refreshBook, scrollToSection, submitUnlock } from './ui/book.ts';
import { bookProgramHtml, followSheet, programsHtml, setFilter, submitFollow } from './ui/bookprograms.ts';
import { cloudAction, cloudInit } from './ui/cloud.ts';
import { letPilotPick, pilot, pilotHtml, undo } from './ui/pilot.ts';
import { importBackup, saveBodyKg, settingsAction, settingsHtml } from './ui/settings.ts';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const sheet = document.getElementById('sheet');

const TABS: [string, string, string][] = [
  ['home', 'Azi', '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>'],
  ['program', 'Program', '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'],
  ['ladder', 'Scara', '<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"/>'],
  ['progress', 'Progres', '<path d="M4 19 10 12l4 4 6-8"/><path d="M15 8h5v5"/>'],
  ['more', 'Mai mult', '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'],
];

const MORE: [string, string, string][] = [
  ['cartea', 'Cartea', 'Capitolele, punct cu punct'],
  ['books', 'Programele din carte', 'Toate cele 20, copiate'],
  ['technique', 'Tehnică', 'Biblioteca, pilonul, 1RM'],
  ['recovery', 'Recuperare', 'Somn, descărcare, durere'],
  ['auto', 'Pilot automat', 'Ce am schimbat și de ce'],
  ['settings', 'Setări', 'Chestionar, backup, surse'],
];

function paintNav(active: string): void {
  if (!nav) return;
  const tab = ['technique', 'recovery', 'auto', 'settings', 'ex', 'cartea', 'cap'].includes(active) ? 'more' : ['session', 'books', 'bp'].includes(active) ? 'program' : active === 'rung' ? 'ladder' : active;
  nav.innerHTML = TABS.map(([id, label, icon]) => `<a href="${id === 'more' ? '#' : `#/${id}`}" ${id === 'more' ? 'data-more' : ''} class="${tab === id ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${label}</span></a>`).join('');
}

function openSheet(html: string): void {
  if (!sheet) return;
  sheet.innerHTML = `<div class="sheet-bg" data-close></div><div class="sheet-card">${html}</div>`;
  sheet.classList.add('on');
}
function closeSheet(): void { sheet?.classList.remove('on'); }

/** Numbers count up when a screen opens. */
function countUp(root: HTMLElement): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    const end = Number(el.dataset['count']);
    if (!Number.isFinite(end) || end <= 0) return;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      el.textContent = String(Math.round(end * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** The screen on show, and the day it was drawn on. */
let shown = '', drawnOn = '';

function view(): void {
  if (!app) return;
  const [name = 'home', a, b] = route();
  if (!state.profile && name !== 'quiz') { location.replace('#/quiz'); return; }
  closeSheet();
  // the autopilot waits for the end of a session: nothing changes under the lifter's hands
  if (shown === 'session' && name !== 'session') pilot();
  if (name === 'rung') markRead(a ?? '');
  void keepAwake(name === 'session');
  shown = name; drawnOn = today();
  const html: Record<string, () => string> = {
    quiz: quizHtml, home: homeHtml, program: programHtml, ladder: ladderHtml, technique: techniqueHtml,
    progress: progressHtml, recovery: recoveryHtml, auto: pilotHtml, settings: settingsHtml,
    session: () => sessionHtml(a ?? '', b), rung: () => rungHtml(a ?? ''), ex: () => exerciseHtml(a ?? ''),
    cartea: chaptersHtml, cap: () => chapterHtml(a ?? '', b), books: programsHtml, bp: () => bookProgramHtml(a ?? ''),
  };
  const make = html[name] ?? homeHtml;
  document.body.dataset['view'] = name;
  app.innerHTML = `<main class="view">${make()}</main>`;
  nav?.classList.toggle('hidden', name === 'quiz');
  paintNav(name);
  if (name === 'quiz') quizBind(toast);
  if (name === 'session') sessionBind(a ?? '', b);
  if (name === 'cap') scrollToSection(b);
  countUp(app);
  requestAnimationFrame(() => app.querySelector('.view')?.classList.add('in'));
}

setRenderer(view);

/** A change that redraws the same screen leaves the reader where they were. */
function keepPlace(change: () => void): void {
  const y = scrollY;
  change();
  scrollTo({ top: y });
}

let lastRoute = location.hash;
addEventListener('hashchange', () => {
  const same = lastRoute.split('/')[1] === location.hash.split('/')[1];
  lastRoute = location.hash;
  // before the redraw: a chapter opened at a section scrolls to it itself
  if (!same) scrollTo({ top: 0 });
  view();
});

document.addEventListener('click', (ev) => {
  // an icon is an SVGElement, not an HTMLElement: a tap right on it must count too
  const t = ev.target;
  if (!(t instanceof Element)) return;
  const el = t.closest<HTMLElement>('[data-more],[data-close],[data-swap],[data-pick],[data-pillar],[data-photo],[data-rest],[data-redo],[data-export],[data-reset],[data-forget],[data-follow],[data-letpick],[data-bf],[data-openall],[data-pain],[data-undo],[data-cardio],[data-cloud]');
  if (!el) return;
  const d = el.dataset;
  if (d['more'] != null) {
    ev.preventDefault();
    openSheet(`<div class="sheet-in"><h3>Secțiuni</h3>${MORE.map(([id, l, s]) => `<a class="opt-btn" href="#/${id}"><b>${l}</b><small>${s}</small></a>`).join('')}</div>`);
    return;
  }
  if (d['close'] != null) { closeSheet(); return; }
  if (d['swap']) { openSheet(swapSheet(d['swap'])); return; }
  if (d['pick'] != null) { pickSwap(d['pick']); return; }
  if (d['follow']) { openSheet(followSheet(d['follow'])); return; }
  if (d['letpick'] != null) { letPilotPick(); return; }
  if (d['undo']) { keepPlace(() => undo(d['undo'] ?? '')); return; }
  if (d['cardio'] != null) { keepPlace(() => markCardio(Number(d['cardio']))); return; }
  if (d['cloud']) { cloudAction(d['cloud']); return; }
  if (d['bf']) { setFilter(d['bf']); return; }
  if (d['pain']) { keepPlace(() => togglePain(d['pain'] ?? '')); return; }
  if (d['openall'] != null) { app?.querySelectorAll('details.bsec').forEach((x) => x.setAttribute('open', '')); return; }
  if (d['pillar'] != null) { el.classList.toggle('lit'); return; }
  if (d['photo'] != null) { keepPlace(markPhotos); return; }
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
  if (f.dataset['form'] === 'bodykg') { keepPlace(() => saveBodyKg(f)); return; }
  if (!maxSubmit(f)) recoverySubmit(f);
});

document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t instanceof HTMLInputElement && t.dataset['dimmer'] != null) {
    const out = document.getElementById('dim-out');
    if (out) out.innerHTML = dimmerText(Number(t.value));
  }
  if (t instanceof HTMLInputElement && t.dataset['booksearch'] != null) {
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
    if (shown === 'session') markSign(sign, on); else keepPlace(() => toggleSign(sign, on));
  }
  if (t instanceof HTMLInputElement && t.id === 'imp' && t.files?.[0]) void importBackup(t.files[0]);
});

// "toggle" does not bubble: caught on the way down
document.addEventListener('toggle', (ev) => {
  const t = ev.target;
  if (t instanceof HTMLDetailsElement && t.open && t.dataset['sec']) markSection(t.dataset['sec']);
}, true);

/** The opening: the ladder's ten rungs light up from the bottom, then the name. Once a day; short and skippable. */
function opening(): void {
  const el = document.getElementById('opening');
  if (!el) return;
  const key = 'rung:opened';
  const day = new Date().toDateString();
  let seen = false;
  try { seen = localStorage.getItem(key) === day; localStorage.setItem(key, day); } catch { seen = false; }
  if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.remove(); return; }
  el.innerHTML = `<div class="op-in">${markSvg()}<b>RUNG</b><span>treaptă cu treaptă</span></div>`;
  el.classList.add('play');
  const done = () => { el.classList.add('out'); window.setTimeout(() => el.remove(), 600); };
  el.addEventListener('click', done, { once: true });
  window.setTimeout(done, 2300);
}

// left open overnight: the new day gets its own plan. In a session only the screen lock is taken back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (shown === 'session') { void keepAwake(true); return; }
  if (shown === 'quiz' || drawnOn === today()) return;
  pilot();
  render();
});

opening();
cloudInit();
if (!location.hash) location.replace(state.profile ? '#/home' : '#/quiz');
if (route()[0] !== 'session') pilot();
view();
if (!state.profile && route()[0] !== 'quiz') go('quiz');

void refreshBook();
// the log lives only here: ask the browser not to clear it when space runs low
if (state.profile && 'storage' in navigator) void navigator.storage.persist().catch(() => false);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => { void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`); });
}
