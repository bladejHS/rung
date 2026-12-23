/* Azi: the next session on the day it really falls, today's cardio, the week, what the autopilot changed, and the way into
   every section. */
import { ALL_STEPS, RUNGS } from '../data/ladder.ts';
import { many } from '../logic/autopilot.ts';
import { linkCode } from '../logic/cloud.ts';
import type { CardioDay } from '../logic/cardio.ts';
import { addDays, daysBetween, mondayOf, weekdayOf } from '../logic/dates.ts';
import { sessionTime, type SessionPlan } from '../logic/generator.ts';
import { CARDIO_NAMES } from '../logic/profile.ts';
import type { DayPlan } from '../logic/week.ts';
import { cardioWeek, commit, currentWeek, DAY_NAMES, DAY_SHORT, esc, library, photo, program, render, ring, state, toast, today, weekPlan } from './core.ts';
import { pilotCard } from './pilot.ts';

export const logKey = (date: string, id: string) => `${date}:${id}`;

export const dayOf = (date: string) => (date === today() ? 'azi' : date === addDays(today(), 1) ? 'mâine' : (DAY_NAMES[weekdayOf(date)] ?? '').toLowerCase());

/** The next session: the first one left this week, or the first of the week to come. */
function nextSession(plan: DayPlan[]): { date: string; session: SessionPlan; moved: boolean } | null {
  const all = program()?.sessions ?? [];
  const left = plan.filter((d) => !d.done && d.date).sort((a, b) => a.date.localeCompare(b.date))[0];
  const session = all.find((s) => s.id === left?.id);
  if (left && session) return { date: left.date, session, moved: left.moved };
  const first = [...all].sort((a, b) => a.weekday - b.weekday)[0];
  return first ? { date: addDays(mondayOf(today()), 7 + first.weekday), session: first, moved: false } : null;
}

const SECTIONS: { go: string; title: string; line: string; img: string; tall?: boolean }[] = [
  { go: 'program', title: 'Program', line: 'Săptămâna, blocul, volumul', img: 'machine', tall: true },
  { go: 'ladder', title: 'Scara', line: '2 balustrade, 10 trepte', img: 'stairs' },
  { go: 'books', title: 'Programele din carte', line: 'Toate cele 20, copiate', img: 'hero' },
  { go: 'cartea', title: 'Cartea', line: 'Capitolele, punct cu punct', img: 'notebook', tall: true },
  { go: 'technique', title: 'Tehnică', line: 'Biblioteca și indicațiile', img: 'cable' },
  { go: 'progress', title: 'Progres', line: 'Forță, prezență, poze', img: 'dumbbell', tall: true },
  { go: 'recovery', title: 'Recuperare', line: 'Somn, descărcare, durere', img: 'rest', tall: true },
  { go: 'auto', title: 'Pilot automat', line: 'Ce am schimbat și de ce', img: 'stairs' },
  { go: 'settings', title: 'Setări', line: 'Chestionar, backup', img: 'dumbbell' },
];

function tip(): string {
  const points = library.pack?.chapters.flatMap((c) => c.sections.flatMap((s) => s.items.flatMap((x) => (x.k === 'p' && x.t.length > 60 && x.t.length < 260 ? [{ c, s, t: x.t }] : [])))) ?? [];
  const day = Math.floor(Date.parse(`${today()}T12:00:00Z`) / 864e5);
  // 97 is prime: neighbouring days land in different chapters
  const x = points[(day * 97) % Math.max(1, points.length)];
  if (x) return `<a class="card tip rise" href="#/cap/${x.c.n}/${x.s.i}"><span class="kicker">Din carte · ${esc(x.s.t)}</span><p>${esc(x.t)}</p></a>`;
  const all = RUNGS.flatMap((r) => r.points.map((p) => ({ r, p }))), t = all[day % all.length];
  return t ? `<a class="card tip rise" href="#/rung/${t.r.id}"><span class="kicker">Treapta ${t.r.n} · ${esc(t.r.title)}</span><p>${esc(t.p)}</p></a>` : '';
}

/** Today's cardio with its tick. */
function cardioCard(list: CardioDay[], lifting: boolean): string {
  const c = list.find((x) => x.date === today());
  if (!c) return '';
  return `<section class="card act ${c.done ? 'done' : ''} rise"><div><span class="kicker">Cardio · azi</span><b>${CARDIO_NAMES[c.kind]}, ${c.minutes} de minute</b><p class="hint">${c.done ? 'Făcut.' : `Ritm ușor, constant. ${lifting ? 'După greutăți, nu înainte.' : 'Azi e zi fără sală.'}`}</p></div>
    <button class="tick" data-cardio="${c.done ? 0 : c.minutes}" aria-pressed="${c.done}" aria-label="Cardio făcut">✓</button></section>`;
}

/** What only the user can do, said when it is due: the month's photos, once they started taking them, and the backup. */
function dueCard(): string {
  const card = (kicker: string, title: string, text: string, button: string) => `<section class="card act rise"><div><span class="kicker">${kicker}</span><b>${title}</b><p class="hint">${text}</p></div>${button}</section>`;
  const photo = state.photoDates.at(-1), sessions = Object.values(state.logs).filter((l) => l.done).length;
  if (photo && daysBetween(photo, today()) >= 28) return card('O dată pe lună', 'Pozele de progres', 'Din față, din lateral și din spate, în aceeași lumină.', '<button class="ghost small" data-photo>Făcute</button>');
  if (!linkCode() && sessions >= 8 && (!state.backedUp || daysBetween(state.backedUp, today()) >= 30)) return card('O dată pe lună', 'Copia de rezervă', 'Jurnalul stă doar pe telefonul acesta. Fișierul îl pui unde vrei tu.', '<button class="ghost small" data-export>Descarcă</button>');
  return '';
}

/** The sessions the week moved, or left out, by itself. */
function movedCard(plan: DayPlan[], names: Map<string, string>): string {
  const list = (days: DayPlan[], text: (d: DayPlan) => string) => days.map(text).join(', ');
  const moved = plan.filter((d) => !d.done && d.moved && d.date), out = plan.filter((d) => !d.date);
  if (!moved.length && !out.length) return '';
  const first = !Object.values(state.logs).some((l) => l.done);
  return `<section class="card moved rise"><b>${first ? 'Săptămâna asta, de azi înainte' : 'Săptămâna s-a rearanjat singură'}</b>
    ${moved.length ? `<p>${esc(list(moved, (d) => `${names.get(d.id) ?? ''} ${dayOf(d.date)}`))}.</p>` : ''}
    ${out.length ? `<p class="hint">Până duminică nu mai încape: ${esc(list(out, (d) => names.get(d.id) ?? ''))}. De luni revii la zilele tale; blocul nu se strică.</p>` : ''}</section>`;
}

export function homeHtml(): string {
  const prog = program();
  const p = state.profile;
  if (!prog || !p) return '';
  const w = currentWeek(), mon = mondayOf(today()), plan = weekPlan(), cardio = cardioWeek();
  const next = nextSession(plan);
  const names = new Map(prog.sessions.map((s) => [s.id, s.name]));
  const weekDone = plan.filter((d) => d.done).length, cardioDone = cardio.filter((c) => c.done).length;
  const read = state.read.filter((id) => ALL_STEPS.some((s) => s.id === id)).length;
  const hour = new Date().getHours();
  const hello = hour < 11 ? 'Bună dimineața' : hour < 18 ? 'Bună ziua' : 'Bună seara';

  const strip = DAY_SHORT.map((d, i) => {
    const date = addDays(mon, i), s = plan.find((x) => x.date === date), c = cardio.find((x) => x.date === date);
    return `<div class="day ${s ? 'train' : ''} ${s?.done ? 'done' : ''} ${date === today() ? 'now' : ''}"><span>${d}</span><i></i><em class="${c ? (c.done ? 'made' : 'due') : ''}"></em></div>`;
  }).join('');

  const nextCard = next ? `<a class="next rise" href="#/session/${next.session.id}/${next.date}" style="--img:url('${photo(next.session.photo)}')">
        <span class="kicker">${dayOf(next.date)}${next.moved ? `, în loc de ${(DAY_NAMES[next.session.weekday] ?? '').toLowerCase()}` : ''} · ${w.deload ? 'descărcare' : prog.book ? `programul ${prog.book.n} din carte` : `săptămâna ${w.week}`}</span>
        <h2>${esc(next.session.name)}</h2><p>${esc(next.session.focus)}</p>
        <div class="meta"><span>${next.session.exercises.length} exerciții</span><span>${sessionTime(next.session)}</span></div>
        <span class="cta">${next.date === today() ? 'Începe antrenamentul' : 'Vezi antrenamentul'}</span></a>` : '';

  return `<div class="home">
    <header class="top rise"><div><span class="kicker">${esc(new Date().toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
      <h1>${hello}${p.name ? `, ${esc(p.name)}` : ''}</h1>${p.why ? `<p class="why">${esc(p.why)}</p>` : ''}</div><a class="mark" href="#/ladder" aria-label="Scara">${markSvg()}</a></header>
    ${library.pack ? '' : `<a class="card booklink rise" href="#/books"><span class="kicker">Cartea e încuiată pe acest telefon</span><b>Scrie codul o dată și trec singur pe programul din carte care ți se potrivește</b></a>`}
    ${nextCard}
    ${cardioCard(cardio, plan.some((d) => d.date === today()))}
    ${movedCard(plan, names)}
    ${pilotCard()}
    ${dueCard()}
    <section class="card week rise"><div class="row"><h3>Săptămâna asta</h3><span class="pill ${w.deload ? 'warn' : ''}">${esc(w.label)}</span></div><div class="strip">${strip}</div>
      <p class="hint legend"><span><i></i>sală</span><span><em></em>cardio</span></p></section>
    <section class="tiles rise">
      <div class="tile">${ring(w.week / prog.blockWeeks, `${w.week}/${prog.blockWeeks}`, `bloc ${w.block}`, 96)}</div>
      <div class="tile stat"><b data-count="${weekDone}">${weekDone}</b><span>din ${many(prog.sessions.length, 'antrenament', 'antrenamente')}</span></div>
      <div class="tile stat"><b data-count="${cardioDone}">${cardioDone}</b><span>din ${many(cardio.length, 'cardio', 'cardio')}</span></div>
      <div class="tile stat"><b>${read}/${ALL_STEPS.length}</b><span>trepte parcurse</span></div>
    </section>
    ${tip()}
    ${p.why ? '' : `<section class="card rise"><h3>De ce te antrenezi?</h3><p class="hint">O propoziție a ta. Rămâne aici, sus, pentru zilele grele.</p><form class="inline" data-form="why"><input name="why" maxlength="140" placeholder="sănătate, încredere, un examen" aria-label="De ce te antrenezi" autocomplete="off"><button class="primary small">Păstrează</button></form></section>`}
    <h3 class="sec-title rise">Secțiuni</h3>
    <nav class="masonry">${SECTIONS.map((x, i) => `<a class="m-tile ${x.tall ? 'tall' : ''} rise" style="--img:url('${photo(x.img)}');--i:${i}" href="#/${x.go}"><b>${x.title}</b><span>${x.line}</span></a>`).join('')}</nav>
  </div>`;
}

export function saveWhy(form: HTMLFormElement): void {
  const why = String(new FormData(form).get('why') ?? '').trim().slice(0, 140);
  if (!state.profile || !why) { toast('Scrie câteva cuvinte.'); return; }
  state.profile.why = why;
  commit(); toast('Păstrat. Îl schimbi din chestionar.'); render();
}

export function markCardio(minutes: number): void {
  if (minutes > 0) state.cardio[today()] = minutes;
  else delete state.cardio[today()];
  commit(); toast(minutes > 0 ? 'Cardio făcut.' : 'Cardio debifat.'); render();
}

/** The mark: a ladder with ten rungs, drawn one by one in the opening. */
export function markSvg(): string {
  const rungs = Array.from({ length: 10 }, (_, i) => `<line x1="10" x2="30" y1="${44 - i * 4}" y2="${44 - i * 4}" style="--i:${i}"/>`).join('');
  return `<svg class="ladder-mark" viewBox="0 0 40 48" aria-hidden="true"><line x1="10" y1="2" x2="10" y2="46" class="rail"/><line x1="30" y1="2" x2="30" y2="46" class="rail"/>${rungs}</svg>`;
}
