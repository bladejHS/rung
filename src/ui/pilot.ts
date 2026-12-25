/* Pilot automat: runs the decisions of logic/autopilot.ts, and shows what changed, why, and the way back. */
import { applyMove, canUndo, decide, many, pickProgram, undoChange, type Change } from '../logic/autopilot.ts';
import { daysBetween } from '../logic/dates.ts';
import { LEVEL_NAMES } from '../logic/profile.ts';
import { STALL_WEEKS } from '../logic/progress.ts';
import { CHEVRON, commit, currentWeek, dateRo, esc, hero, lateSession, library, program, render, situation, state, toast, today } from './core.ts';

/** A session left open on an earlier day counts as done once half of its sets are in. */
function closeOpen(): void {
  const plan = program(), late = lateSession();
  for (const l of Object.values(state.logs)) {
    if (l.done || l.date >= today() || l === late) continue;
    const sets = l.entries.reduce((n, e) => n + e.sets.filter((x) => x.reps > 0).length, 0);
    const planned = plan?.sessions.find((s) => s.id === l.sessionId)?.exercises.reduce((n, x) => n + x.sets, 0) ?? 8;
    if (sets >= (l.light ? planned * 0.6 : planned) / 2) l.done = true;
  }
}

/** Takes every decision that is due, one at a time, each from the state the one before left. Returns the new changes. */
export function runPilot(): Change[] {
  if (!state.profile) return [];
  closeOpen();
  const known = new Set(state.auto.changes.map((c) => c.id));
  for (let i = 0; i < 12; i++) {
    const s = situation();
    if (!s) break;
    const move = pickProgram(state, library.pack) ?? decide(s);
    if (!move) break;
    applyMove(state, move, today(), s.block);
  }
  commit(true);
  return state.auto.changes.filter((c) => !known.has(c.id));
}

/** The same, with the news said once. */
export function pilot(): void {
  const news = runPilot();
  if (news[0]) toast(news.length > 1 ? `Pilot automat: ${many(news.length, 'schimbare', 'schimbări')}. Le vezi pe Azi.` : `${news[0].text}.`);
}

export function changeHtml(c: Change): string {
  return `<div class="change ${c.undone ? 'off' : ''}" data-key="${esc(c.id)}"><b>${esc(c.text)}</b><p>${esc(c.why)}</p><div class="row"><small>${esc(dateRo(c.date))}${c.undone ? ', anulat de tine' : ''}</small>${canUndo(state, c, today()) ? `<button class="ghost small" data-undo="${c.id}">Anulează</button>` : ''}</div></div>`;
}

/** The last changes, for Azi; nothing when the autopilot had nothing to do. */
export function pilotCard(): string {
  const list = state.auto.changes.filter((c) => !c.undone && daysBetween(c.date, today()) < 14).slice(-2).reverse();
  return list.length ? `<section class="sect" data-in data-key="pilot"><div class="row"><h2>Schimbat singur</h2><a class="link" href="#/auto">Toate</a></div>${list.map(changeHtml).join('')}</section>` : '';
}

/** What the app does without being asked, with where things stand now. */
function duties(): [string, string][] {
  const p = state.profile, prog = program(), w = currentWeek();
  if (!p || !prog) return [];
  return [
    ['Programul', !prog.book ? 'Construit din răspunsurile tale. După ce deschizi cartea, trece singur pe programul copiat din ea.'
      : state.auto.program ? `Programul ${prog.book.n} din carte, după zilele, nivelul și timpul tău. Dacă răspunsurile se schimbă, se schimbă și el.` : `Programul ${prog.book.n} din carte, ales de tine: aici nu mă bag.`],
    ['Greutățile', 'Kilogramele și repetările pentru data viitoare, plus corecția de la o serie la alta, după RPE.'],
    ['Încălzirea și pauza', 'Rampa pornește din greutatea de lucru, iar cronometrul pornește la fiecare serie bifată.'],
    ['Zilele', 'Antrenamentul nefăcut se mută pe ziua următoare care se potrivește, în ordinea programului.'],
    ['Cardio', 'Așezat pe zile, după greutăți sau în zilele libere. La primul semn de oboseală scade el întâi.'],
    ['Seara', 'După antrenament sau de la ora 20 îți spun pe Azi ce a fost bine, ce nu a mers și ce recomandă cartea, cu pagina. Zilele trecute rămân în săptămâna de pe Azi.'],
    ['Obiectivul', 'Cu NUTRIX legat, urmează mâncarea: în deficit trece pe slăbire, cu mai mult cardio ușor, iar când ieși din deficit, pe masă musculară. Dacă ai ales forța, rămâne forța.'],
    ['Volumul', `Când un exercițiu mare stă pe loc ${many(STALL_WEEKS[p.level], 'săptămână', 'săptămâni')}, verific întâi prezența, recuperarea și efortul. Abia apoi pun o serie în plus sau scot una.`],
    ['Descărcarea', `La finalul blocului de ${prog.blockWeeks} săptămâni, sau pe loc la două semne de oboseală. Acum: săptămâna ${w.week}${w.deload ? ', descărcare' : ''}.`],
    ['Rotirea', 'La un bloc nou, cel mult două exerciții ajutătoare: cele care nu mai cresc sau au peste șase luni. Mișcările de bază rămân.'],
    ['Pull-Up', 'La aparatul cu ajutor cât timp cele libere nu ies, apoi înapoi la cele libere.'],
    ['Nivelul și numărul de zile', `La finalul blocului, din jurnal. Acum: ${LEVEL_NAMES[p.level].toLowerCase()}, ${p.days} zile pe săptămână.`],
    ['După o pauză', 'De la două săptămâni în sus, blocul reîncepe. După trei, pornești cu 10% mai puțin.'],
  ];
}

export function pilotHtml(): string {
  const list = [...state.auto.changes].reverse();
  return `${hero('night', 'Pilot automat', 'Tu notezi seriile și, dacă e cazul, ce te doare. Restul se face singur, după regulile din carte.')}
  <div class="pad">
    <section class="sect" data-in><h2>Ce am schimbat</h2>${list.length ? list.map(changeHtml).join('') : '<p class="hint">Încă nimic. Aici apare fiecare schimbare, cu motivul ei și cu drumul înapoi.</p>'}</section>
    <section class="sect" data-in><h2>Ce fac singur</h2>${duties().map(([t, d]) => `<details class="fold"><summary><b>${t}</b>${CHEVRON}</summary><p>${esc(d)}</p></details>`).join('')}</section>
  </div>`;
}

export function undo(id: string): void {
  undoChange(state, id, today());
  commit();
  runPilot();
  toast('Ai revenit la varianta dinainte.');
  render();
}

/** The app takes the choice of the program back from the user. */
export function letPilotPick(): void {
  state.auto.program = true;
  commit();
  const news = runPilot();
  toast(news[0] ? `${news[0].text}.` : 'De acum aleg eu programul.');
  render();
}
