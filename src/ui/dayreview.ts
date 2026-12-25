/* The review of the day (logic/dayreview.ts) as a ladder: a whole rung for what went well, a broken one for what did not, an
   open one for what to step on next. On Azi it comes by itself once the day can be judged; every day behind has it on a
   screen of its own. */
import { askedIn, signsNow } from '../logic/autopilot.ts';
import { addDays, mondayOf, weekdayOf } from '../logic/dates.ts';
import { reviewDay, type DayFacts, type DayReview, type Say, type Worked } from '../logic/dayreview.ts';
import type { SessionLog } from '../logic/store.ts';
import { chapterRef } from './book.ts';
import { cardioAsked, cardioWeek, currentWeek, dateRo, esc, hero, lateSession, library, planOn, program, situation, state, today, weekPlan } from './core.ts';

/** The hour from which a day can be judged, and the later one while its session still waits. */
const EVENING = 20, LATE = 22;

const lifted = (l: SessionLog) => l.entries.some((e) => e.sets.some((s) => s.reps > 0));
/** The day the program started: what was not done before it was not missed. */
const since = () => state.auto.since || Object.values(state.logs).map((l) => l.date).sort()[0] || today();

function factsOf(date: string): DayFacts | null {
  const prog = program(), profile = state.profile, s = situation(), over = date < today();
  if (!prog || !profile || !s || date > today()) return null;
  const logs = Object.values(state.logs), monday = mondayOf(date), tomorrow = addDays(date, 1);
  const worked = logs.filter((l) => l.date === date && lifted(l)).map((log): Worked => {
    const own = prog.sessions.find((x) => x.id === log.sessionId), usualDay = own ? addDays(monday, own.weekday) : '', back = own ? addDays(usualDay, 7) : '';
    const week = back > today() ? currentWeek(back) : null;
    return { name: own?.name ?? 'antrenament', plan: own?.exercises ?? [], log, moved: usualDay !== '' && usualDay < date && usualDay >= since(), again: week ? { date: back, week: week.week, deload: week.deload } : null };
  });
  const due = worked.length || date < since() ? undefined : planOn(date).find((d) => d.date === date && !d.done);
  const open = prog.sessions.find((x) => x.id === due?.id), morning = planOn(tomorrow).filter((d) => !d.done && d.date).sort((a, b) => a.date.localeCompare(b.date));
  const first = [...prog.sessions].sort((a, b) => a.weekday - b.weekday)[0], coming = morning[0];
  const ahead = coming ? { name: prog.sessions.find((x) => x.id === coming.id)?.name ?? '', date: coming.date } : first ? { name: first.name, date: addDays(mondayOf(tomorrow), 7 + first.weekday) } : null;
  const cardio = cardioWeek(), ride = over ? cardioAsked(date) : cardio.find((c) => c.date === date), minutes = state.cardio[date] ?? 0;
  const later = over ? [] : cardio.filter((c) => !c.done && c.date > date);
  return {
    date, over, profile, sessions: prog.sessions, blockWeeks: prog.blockWeeks, logs, worked,
    missed: open ? { name: open.name, to: weekdayOf(date) < 6 ? morning.find((d) => d.id === open.id)?.date ?? '' : '' } : null,
    ahead: ahead && ahead.date >= today() ? ahead : null,
    week: { done: new Set(logs.filter((l) => l.done && l.date >= monday && l.date <= date).map((l) => l.sessionId)).size, planned: monday === mondayOf(today()) ? prog.sessions.length : askedIn(state.auto, monday, prog.sessions.length) },
    cardio: minutes > 0 ? { minutes, done: true } : ride && date >= since() ? { minutes: ride.minutes, done: false } : null,
    rides: { times: later.length, minutes: later[0]?.minutes ?? 0 }, sleep: state.sleep[date] ?? null, signs: over ? [] : signsNow(s), easing: s.week.deload,
  };
}

const reviewOf = (date: string): DayReview | null => { const f = factsOf(date); return f && reviewDay(f); };

/** After the session the day can already be told; otherwise it waits for the evening. */
export function reviewDue(): boolean {
  const now = today(), hour = new Date().getHours(), logs = Object.values(state.logs).filter((l) => l.date === now && lifted(l));
  if (logs.length && logs.every((l) => l.done)) return true;
  // the first evening with the app, with nothing logged, has nothing to tell
  if (!logs.length && since() === now) return false;
  return hour >= (logs.length || weekPlan().some((d) => d.date === now && !d.done) ? LATE : EVENING);
}

// ---- the last day whose review was on the screen: a missed evening is offered the next morning
const SEEN = 'rung:day';
const lastSeen = (): string => { try { return localStorage.getItem(SEEN) ?? ''; } catch { return ''; } };
export const forgetDay = (): void => { try { localStorage.removeItem(SEEN); } catch { /* storage blocked: nothing was kept */ } };
export function markDay(date: string): void {
  try { if (date > lastSeen() && date <= today()) localStorage.setItem(SEEN, date); } catch { /* storage blocked: it is offered once more */ }
}

type Kind = 'held' | 'gave' | 'todo';

/** The numbers of an aim in the condensed figures, its words as text. */
const figures = (aim: string) => esc(aim).replace(/\d+(?:,\d+)?(?:–\d+)?\+?/g, '<b class="num">$&</b>');

function told(s: Say, kind: Kind): string {
  const [chapter, section, pages] = s.from, where = chapterRef(chapter, pages);
  const rows = s.rows?.map(([what, aim]) => `<span><span>${esc(what)}</span><span>${figures(aim)}</span></span>`).join('') ?? '';
  return `<li class="told ${kind}" data-in data-key="${s.id}"><i class="peg" aria-hidden="true"><b></b><b></b></i><b>${esc(s.fact)}</b>${rows ? `<span class="aims">${rows}</span>` : ''}
    <p>${esc(s.rule)} ${library.pack ? `<a href="#/cap/${chapter}/${section}">${where}</a>` : `<span>${where}</span>`}</p></li>`;
}

function ladder(r: DayReview): string {
  const part = (kind: Kind, name: string, list: Say[], none = '') => (list.length || none ? `<h3 data-in data-key="h-${kind}">${name}</h3>${list.length ? `<ul data-key="l-${kind}">${list.map((s) => told(s, kind)).join('')}</ul>` : `<p class="hint" data-in>${none}</p>`}` : '');
  return `<div class="tale"><i class="rails" data-in aria-hidden="true"></i>${part('held', 'Ce a fost bine', r.held, 'Nimic în jurnal.')}${part('gave', 'Ce nu a mers', r.gave, 'Nimic de reparat.')}${part('todo', 'Recomandări', r.next)}</div>
    <p class="hint" data-in>Din jurnalul tău, după regulile din The Muscle Ladder.</p>`;
}

/** The review on Azi, once it is due; in the morning, the way to yesterday's if nobody saw it. */
export function reviewCard(): string {
  const now = today(), before = addDays(now, -1);
  if (reviewDue()) {
    const r = reviewOf(now);
    if (r) markDay(now);
    return r ? `<section class="sect review" data-key="review"><h2 class="verdict" data-in>${esc(r.title)}</h2>${ladder(r)}</section>` : '';
  }
  // past midnight, with a session still open, the evening is not over
  const r = before >= since() && lastSeen() < before && !lateSession() ? reviewOf(before) : null;
  return r ? `<section class="plate due" data-in data-key="before"><div><b>Cum a fost ieri</b><p class="hint">${esc(r.title)}</p></div><a class="ghost small" href="#/ziua/${before}">Vezi</a></section>` : '';
}

/** The way to the review of a day behind, for the week on Azi. */
export function dayRow(date: string): string {
  const r = date < today() && date >= since() ? reviewOf(date) : null;
  return r ? `<a class="item" href="#/ziua/${date}"><span class="txt"><b>Cum a fost ziua</b><small>${esc(r.title)}</small></span><span class="end">Vezi</span></a>` : '';
}

export function dayHtml(date: string): string {
  const r = /^\d{4}-\d{2}-\d{2}$/.test(date) ? reviewOf(date) : null;
  if (!r) return '<div class="pad gone"><h1>Ziua aceasta nu e în jurnal.</h1><a class="primary wide" href="#/home">Înapoi la Azi</a></div>';
  const log = Object.values(state.logs).find((l) => l.date === date && lifted(l)), session = program()?.sessions.find((s) => s.id === log?.sessionId);
  const day = dateRo(date, { weekday: 'long', day: 'numeric', month: 'long' });
  return `${hero(session?.photo ?? (state.cardio[date] ? 'road' : 'ridge'), r.title, '', day.charAt(0).toUpperCase() + day.slice(1), 'slim')}
  <div class="pad"><section class="sect review" data-key="review">${ladder(r)}</section>${session ? `<a class="ghost wide" data-in href="#/session/${session.id}/${date}">Vezi ce ai notat</a>` : ''}</div>`;
}
