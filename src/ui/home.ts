/* Azi: a poster of what to do today, the week with a day to look into, the block as a ladder, what the autopilot changed,
   a page from the book, and the way into the other sections. */
import { exerciseById } from '../data/exercises.ts';
import { ALL_STEPS, RUNGS } from '../data/ladder.ts';
import { many } from '../logic/autopilot.ts';
import { linkCode } from '../logic/cloud.ts';
import type { CardioDay } from '../logic/cardio.ts';
import { addDays, daysBetween, mondayOf, weekdayOf } from '../logic/dates.ts';
import { sessionTime, type Program, type SessionPlan } from '../logic/generator.ts';
import { CARDIO_NAMES } from '../logic/profile.ts';
import type { SessionLog } from '../logic/store.ts';
import type { DayPlan } from '../logic/week.ts';
import { cardioWeek, commit, count, currentWeek, DAY_NAMES, DAY_SHORT, dateRo, esc, heroPhoto, library, picture, program, render, state, TICK, toast, today, weekPlan, words } from './core.ts';
import { haptic } from './motion.ts';
import { pilotCard } from './pilot.ts';

export const logKey = (date: string, id: string) => `${date}:${id}`;

const dayName = (date: string) => (DAY_NAMES[weekdayOf(date)] ?? '').toLowerCase();
export const dayOf = (date: string) => (date === today() ? 'azi' : date === addDays(today(), 1) ? 'mâine' : dayName(date));

/** Sets and repetitions of a session, for the days already done; the held ones count seconds, so they stay out of the reps. */
export function doneIn(log: SessionLog | undefined): { sets: number; reps: number } {
  const all = log?.entries.flatMap((e) => e.sets.filter((s) => s.reps > 0).map((s) => (exerciseById(e.exerciseId)?.timed ? 0 : s.reps))) ?? [];
  return { sets: all.length, reps: all.reduce((n, r) => n + r, 0) };
}

/** The session after today's: the first one left this week, or the first of the week to come. */
function nextSession(plan: DayPlan[]): { date: string; session: SessionPlan; moved: boolean } | null {
  const all = program()?.sessions ?? [];
  const left = plan.filter((d) => !d.done && d.date > today()).sort((a, b) => a.date.localeCompare(b.date))[0];
  const session = all.find((s) => s.id === left?.id);
  if (left && session) return { date: left.date, session, moved: left.moved };
  const first = [...all].sort((a, b) => a.weekday - b.weekday)[0];
  return first ? { date: addDays(mondayOf(today()), 7 + first.weekday), session: first, moved: false } : null;
}

export interface Section { go: string; title: string; line: string; img: string }
export const SECTIONS: Section[] = [
  { go: 'ladder', title: 'Scara', line: 'Zece trepte, două balustrade', img: 'lanes' },
  { go: 'books', title: 'Programele din carte', line: 'Toate cele 20, copiate', img: 'gloves' },
  { go: 'cartea', title: 'Cartea', line: 'Capitolele, punct cu punct', img: 'forest' },
  { go: 'technique', title: 'Tehnică', line: 'Biblioteca și pilonul', img: 'balance' },
  { go: 'recovery', title: 'Recuperare', line: 'Somn, descărcare, durere', img: 'ridge' },
  { go: 'auto', title: 'Pilot automat', line: 'Ce am schimbat și de ce', img: 'watch' },
];

/** A section behind its photo. */
export const tile = (x: Section, i = 0) => `<a class="tile" data-carry href="#/${x.go}" style="--i:${i}"><div class="ph">${picture(x.img)}</div><b>${x.title}</b><small>${x.line}</small></a>`;

/** Lines that only make sense after the ones before them. */
const NOT_ALONE = /^(Exemplu|De exemplu|Ex\.|Tabel|Figur|Vezi|Apoi|Așa|Asta|Aceast|Acest|Ei |Ea |El |Restul|Celălalt|Cealaltă|A doua|Al doilea|Pasul|\d)|:$|;$/;

/** A page from the book, another one each day. */
function tip(): string {
  const page = (href: string, text: string, from: string) => `<a class="quote" data-in data-drift href="${href}"><div class="ph">${picture('forest')}</div><blockquote>${esc(text)}</blockquote><span>${esc(from)}</span></a>`;
  const points = library.pack?.chapters.flatMap((c) => c.sections.flatMap((s) => s.items.flatMap((x) => (x.k === 'p' && x.t.length > 60 && x.t.length < 170 && !NOT_ALONE.test(x.t) ? [{ c, s, t: x.t }] : [])))) ?? [];
  const day = Math.floor(Date.parse(`${today()}T12:00:00Z`) / 864e5);
  // 97 is prime: neighbouring days land in different chapters
  const x = points[(day * 97) % Math.max(1, points.length)];
  if (x) return page(`#/cap/${x.c.n}/${x.s.i}`, x.t, `Din carte, ${x.s.t}`);
  const all = RUNGS.flatMap((r) => r.points.map((p) => ({ r, p }))), t = all[day % all.length];
  return t ? page(`#/rung/${t.r.id}`, t.p, `Treapta ${t.r.n}, ${t.r.title}`) : '';
}

const cardioText = (c: CardioDay, lifting: boolean) => `${many(c.minutes, 'minut', 'minute')}, ritm ușor${lifting ? ', după greutăți' : ''}`;
const cardioTick = (c: CardioDay) => `<button class="tick ${c.done ? 'on' : ''}" data-cardio="${c.done ? 0 : c.minutes}" aria-pressed="${c.done}" aria-label="${c.done ? 'Debifează cardio-ul' : 'Cardio făcut'}">${TICK}</button>`;

/** The poster: the one thing to do today, or the one that comes next. */
function stage(prog: Program, plan: DayPlan[], cardio: CardioDay[]): string {
  const now = plan.find((d) => d.date === today()), session = prog.sessions.find((s) => s.id === now?.id);
  const c = cardio.find((x) => x.date === today()), p = state.profile;
  const hour = new Date().getHours(), hello = hour < 11 ? 'Bună dimineața' : hour < 18 ? 'Bună ziua' : 'Bună seara';
  const facts = (list: [string, string][]) => `<p class="facts">${list.map(([b, t]) => `<span><b>${b}</b> ${t}</span>`).join('')}</p>`;
  const time = (s: SessionPlan) => facts([[String(s.exercises.length), 'exerciții'], [sessionTime(s).replace(' min', ''), 'min']]);
  const poster = (over: string, title: string, focus: string, rest: string) => `<div class="poster" data-key="${esc(title)}"><p class="over">${esc(over)}</p><h2 class="${title.length > 14 ? 'long' : ''}" aria-label="${esc(title)}">${words(title)}</h2><p class="sub">${esc(focus)}</p>${rest}</div>`;
  let img = 'ridge', body = '';
  if (now && session && !now.done) {
    img = session.photo;
    const sets = doneIn(state.logs[logKey(today(), session.id)]).sets;
    body = poster(now.moved ? `Azi, în loc de ${(DAY_NAMES[session.weekday] ?? '').toLowerCase()}` : 'Azi', session.name, session.focus,
      `${time(session)}<a class="primary wide cta" href="#/session/${session.id}/${today()}" data-carry>${sets ? 'Continuă antrenamentul' : 'Începe antrenamentul'}</a>`);
  } else if (now && session) {
    img = session.photo;
    const log = state.logs[logKey(now.date, session.id)], { sets, reps } = doneIn(log);
    body = poster('Făcut azi', session.name, session.focus, `${log ? facts([[String(sets), sets === 1 ? 'serie' : 'serii'], [String(reps), reps === 1 ? 'repetare' : 'repetări']]) : ''}${log ? `<a class="ghost wide cta" href="#/session/${session.id}/${now.date}" data-carry>Vezi ce ai notat</a>` : ''}`);
  } else if (c) {
    img = 'road';
    body = poster(c.done ? 'Făcut azi' : 'Azi, fără sală', CARDIO_NAMES[c.kind], 'Ritm ușor, constant', `${facts([[String(c.minutes), 'minute']])}
      <button class="${c.done ? 'ghost' : 'primary'} wide cta" data-cardio="${c.done ? 0 : c.minutes}" aria-pressed="${c.done}">${c.done ? 'Făcut. Atinge ca să debifezi' : 'Am făcut cardio-ul'}</button>`);
  } else {
    body = poster('Azi', 'Zi liberă', 'Mușchiul se reface între antrenamente.', state.sleep[today()] == null ? '<a class="ghost wide cta" href="#/recovery" data-carry>Notează somnul de azi-noapte</a>' : '');
  }
  return `<header class="hero stage">${heroPhoto(img)}<div class="hero-in"><div class="top"><div><p class="date">${esc(new Date().toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
      <h1>${hello}${p?.name ? `, ${esc(p.name)}` : ''}</h1>${p?.why ? `<p class="why">${esc(p.why)}</p>` : ''}</div><a class="mark" href="#/ladder" aria-label="Scara">${markSvg()}</a></div>${body}</div></header>`;
}

/** The day looked into; today until another one is tapped. */
const look = { on: '', day: 0 };
export function pickDay(i: number): void {
  if (look.on === today() && look.day === i) return;
  look.on = today(); look.day = i;
  haptic();
  render();
}

/** The week: a rung for each training day, a dot for cardio, and under them the day that is looked into. */
function week(prog: Program, plan: DayPlan[], cardio: CardioDay[]): string {
  const mon = mondayOf(today());
  if (look.on !== today()) { look.on = today(); look.day = weekdayOf(today()); }
  const strip = DAY_SHORT.map((d, i) => {
    const date = addDays(mon, i), s = plan.find((x) => x.date === date), c = cardio.find((x) => x.date === date);
    const said = `${DAY_NAMES[i] ?? ''}: ${s ? `${s.done ? 'antrenament făcut' : 'antrenament'}` : 'fără sală'}${c ? `, cardio${c.done ? ' făcut' : ''}` : ''}`;
    return `<button class="day ${s ? 'train' : ''} ${s?.done ? 'done' : ''} ${date === today() ? 'now' : ''}" data-day="${i}" role="tab" aria-selected="${look.day === i}" aria-label="${said}" style="--i:${i}"><span>${d}</span><i></i><em class="${c ? (c.done ? 'made' : 'due') : ''}"></em></button>`;
  }).join('');
  const date = addDays(mon, look.day), d = plan.find((x) => x.date === date), s = prog.sessions.find((x) => x.id === d?.id), c = cardio.find((x) => x.date === date);
  const rows: string[] = [], next = nextSession(plan);
  const cardioRow = (x: CardioDay, end: string) => `<div class="item"><span class="txt"><b>${CARDIO_NAMES[x.kind]}</b><small>${x.done ? `Făcut: ${many(x.minutes, 'minut', 'minute')}` : cardioText(x, !!s)}</small></span>${end}</div>`;
  if (date === today()) {
    // the poster already shows what is on today: here only what comes along with it, and what follows
    if (c && s) rows.push(cardioRow(c, cardioTick(c)));
    if (next) rows.push(`<a class="item" href="#/session/${next.session.id}/${next.date}"><span class="txt"><b>${esc(next.session.name)}</b><small>Urmează ${dayOf(next.date)}: ${esc(next.session.focus.charAt(0).toLowerCase() + next.session.focus.slice(1))}</small></span><span class="end">${sessionTime(next.session)}</span></a>`);
  } else if (d && s) {
    const log = state.logs[logKey(date, s.id)], { sets, reps } = doneIn(log);
    const text = d.done ? (log ? `Făcut: ${many(sets, 'serie', 'serii')}${reps ? `, ${many(reps, 'repetare', 'repetări')}` : ''}` : 'Făcut din programul dinainte') : `${s.focus}${d.moved ? `. Mutat de ${(DAY_NAMES[s.weekday] ?? '').toLowerCase()}` : ''}`;
    const inside = `<span class="txt"><b>${esc(s.name)}</b><small>${esc(text)}</small></span><span class="end">${sessionTime(s)}</span>`;
    rows.push(d.done && !log ? `<div class="item">${inside}</div>` : `<a class="item" href="#/session/${s.id}/${date}">${inside}</a>`);
  }
  if (c && date !== today()) rows.push(cardioRow(c, `<span class="end">${c.done ? TICK : `${c.minutes} min`}</span>`));
  if (!rows.length && date !== today()) rows.push('<div class="item"><span class="txt"><b>Zi liberă</b><small>Fără sală și fără cardio</small></span></div>');
  const out = plan.filter((x) => !x.date).map((x) => prog.sessions.find((y) => y.id === x.id)?.name ?? '');
  return `<section class="week" data-in data-key="week"><div class="strip" role="tablist" aria-label="Zilele săptămânii" style="--at:${look.day}"><i class="pick"></i>${strip}</div>
    <div class="day-in" data-key="day${look.day}">${date === today() ? '' : `<h2>${esc(dateRo(date, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>`}${rows.join('')}</div>
    ${out.length ? `<p class="hint">Până duminică nu mai încape: ${esc(out.join(', '))}. De luni revii la zilele tale; blocul nu se strică.</p>` : ''}</section>`;
}

/** The block as a ladder: a rung for each week, the last one lighter. */
export function climb(weeks: number, at: number): string {
  return `<div class="climb" role="img" aria-label="Săptămâna ${at} din ${weeks}">${Array.from({ length: weeks }, (_, i) => `<b class="${i + 1 < at ? 'on' : i + 1 === at ? 'on now' : ''} ${i + 1 === weeks ? 'light' : ''}" style="--i:${i}"></b>`).join('')}</div>`;
}

function block(prog: Program, plan: DayPlan[], cardio: CardioDay[]): string {
  const w = currentWeek(), left = prog.blockWeeks - w.week;
  const read = state.read.filter((id) => ALL_STEPS.some((s) => s.id === id)).length;
  const row = (t: string, v: number, of: number, href: string) => `<a class="item" href="#/${href}"><span class="txt">${t}</span><span class="end"><b>${count(v)}</b> din ${of}</span></a>`;
  return `<section class="block" data-in data-key="block">${climb(prog.blockWeeks, w.week)}<div class="block-in"><h2>${w.deload ? 'Săptămână de descărcare' : `Săptămâna ${w.week} din ${prog.blockWeeks}`}</h2>
      <p class="hint">${w.deload ? 'Mai puține serii, greutăți mai mici.' : left === 1 ? 'Urmează descărcarea.' : `Descărcarea vine peste ${many(left, 'săptămână', 'săptămâni')}.`}</p>
      ${row('Antrenamente', plan.filter((d) => d.done).length, prog.sessions.length, 'program')}${cardio.length ? row('Cardio', cardio.filter((c) => c.done).length, cardio.length, 'program') : ''}${row('Trepte citite', read, ALL_STEPS.length, 'ladder')}</div></section>`;
}

/** What only the user can do, said when it is due: the month's photos, once they started taking them, and the backup. */
function dueCard(): string {
  const card = (title: string, text: string, button: string) => `<section class="plate due" data-in data-key="due"><div><b>${title}</b><p class="hint">${text}</p></div>${button}</section>`;
  const photo = state.photoDates.at(-1), sessions = Object.values(state.logs).filter((l) => l.done).length;
  if (photo && daysBetween(photo, today()) >= 28) return card('Pozele lunii', 'Din față, din lateral și din spate, în aceeași lumină.', '<button class="ghost small" data-photo>Le-am făcut</button>');
  if (!linkCode() && sessions >= 8 && (!state.backedUp || daysBetween(state.backedUp, today()) >= 30)) return card('Copia de rezervă', 'Jurnalul stă doar pe telefonul acesta. Fișierul îl pui unde vrei tu.', '<button class="ghost small" data-export>Descarcă</button>');
  return '';
}

export function homeHtml(): string {
  const prog = program(), p = state.profile;
  if (!prog || !p) return '';
  const plan = weekPlan(), cardio = cardioWeek();
  return `<div class="home">${stage(prog, plan, cardio)}<div class="pad">
    ${week(prog, plan, cardio)}
    ${library.pack ? '' : '<a class="plate locked" data-in href="#/books"><b>Cartea e încuiată pe acest telefon</b><p class="hint">Scrie codul o singură dată și trec singur pe programul din carte care ți se potrivește.</p></a>'}
    ${dueCard()}
    ${block(prog, plan, cardio)}
    ${pilotCard()}
    ${p.why ? '' : '<section class="plate" data-in data-key="why"><b>De ce te antrenezi?</b><p class="hint">O propoziție a ta. Rămâne sus, pe Azi, pentru zilele grele.</p><form class="inline" data-form="why"><input name="why" maxlength="140" placeholder="sănătate, încredere, un examen" aria-label="De ce te antrenezi" autocomplete="off"><button class="primary small">Păstrează</button></form></section>'}
    </div>${tip()}
    <nav class="shelf" data-in aria-label="Secțiuni">${SECTIONS.map(tile).join('')}</nav></div>`;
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
  commit(); haptic(minutes > 0 ? 'success' : 'light'); toast(minutes > 0 ? 'Cardio făcut.' : 'Cardio debifat.'); render();
}

/** The mark: a ladder with ten rungs, drawn one by one in the opening. */
export function markSvg(): string {
  const rungs = Array.from({ length: 10 }, (_, i) => `<line x1="10" x2="30" y1="${44 - i * 4}" y2="${44 - i * 4}" style="--i:${i}"/>`).join('');
  return `<svg class="ladder-mark" viewBox="0 0 40 48" aria-hidden="true"><line x1="10" y1="2" x2="10" y2="46" class="rail"/><line x1="30" y1="2" x2="30" y2="46" class="rail"/>${rungs}</svg>`;
}
