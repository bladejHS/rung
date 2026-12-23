/* Azi: the next session, the week, the block, and the way into every section. */
import { ALL_STEPS, RUNGS } from '../data/ladder.ts';
import { addDays, mondayOf, weekdayOf, weeklyAverages } from '../logic/body.ts';
import { sessionTime, type SessionPlan } from '../logic/generator.ts';
import { commit, currentWeek, DAY_NAMES, DAY_SHORT, esc, library, n1, photo, program, render, ring, state, toast, today } from './core.ts';

export const logKey = (date: string, id: string) => `${date}:${id}`;

/** The session planned for a date, if any. */
export function sessionOn(date: string): SessionPlan | null {
  return program()?.sessions.find((s) => s.weekday === weekdayOf(date)) ?? null;
}

/** Done in the week of a date, on whatever day: a session moved to another day still counts. */
export function doneInWeek(id: string, date: string): boolean {
  const from = mondayOf(date), until = addDays(from, 6);
  return Object.values(state.logs).some((l) => l.sessionId === id && l.done && l.date >= from && l.date <= until);
}

/** Today's session if not done, otherwise the next one in the coming week. */
export function nextSession(): { date: string; session: SessionPlan } | null {
  for (let i = 0; i < 8; i++) {
    const d = addDays(today(), i);
    const s = sessionOn(d);
    if (s && !doneInWeek(s.id, d)) return { date: d, session: s };
  }
  return null;
}

const SECTIONS: { go: string; title: string; line: string; img: string; tall?: boolean }[] = [
  { go: 'program', title: 'Program', line: 'Săptămâna, blocul, volumul', img: 'machine', tall: true },
  { go: 'ladder', title: 'Scara', line: '2 balustrade, 10 trepte', img: 'stairs' },
  { go: 'books', title: 'Programele din carte', line: 'Toate cele 20, copiate', img: 'hero' },
  { go: 'cartea', title: 'Cartea', line: '17 capitole, punct cu punct', img: 'notebook', tall: true },
  { go: 'technique', title: 'Tehnică', line: 'Biblioteca și indicațiile', img: 'cable' },
  { go: 'progress', title: 'Progres', line: 'Greutate, forță, scenarii', img: 'machine', tall: true },
  { go: 'recovery', title: 'Recuperare', line: 'Somn, descărcare, durere', img: 'rest', tall: true },
  { go: 'nutrition', title: 'Nutriție', line: 'Calorii și proteine', img: 'meal' },
  { go: 'settings', title: 'Setări', line: 'Chestionar, backup', img: 'dumbbell' },
];

function tip(): string {
  const points = library.pack?.chapters.flatMap((c) => c.sections.flatMap((s, i) => s.items.flatMap((x) => (x.k === 'p' && x.t.length > 60 && x.t.length < 260 ? [{ c, s, i, t: x.t }] : [])))) ?? [];
  if (points.length) {
    // 97 is prime: neighbouring days land in different chapters
    const x = points[(Math.floor(Date.parse(`${today()}T12:00:00Z`) / 864e5) * 97) % points.length]!;
    return `<a class="card tip rise" href="#/cap/${x.c.n}/${x.i}"><span class="kicker">Din carte · ${esc(x.s.t)}</span><p>${esc(x.t)}</p></a>`;
  }
  const all = RUNGS.flatMap((r) => r.points.map((p) => ({ r, p })));
  const day = Math.floor(Date.parse(`${today()}T12:00:00Z`) / 864e5);
  const t = all[day % all.length]!;
  return `<a class="card tip rise" href="#/rung/${t.r.id}"><span class="kicker">Treapta ${t.r.n} · ${esc(t.r.title)}</span><p>${esc(t.p)}</p></a>`;
}

export function homeHtml(): string {
  const prog = program();
  const p = state.profile;
  if (!prog || !p) return '';
  const w = currentWeek();
  const next = nextSession();
  const mon = mondayOf(today());
  const weekDone = prog.sessions.filter((s) => doneInWeek(s.id, mon)).length;
  const missed = prog.sessions.filter((s) => s.weekday < weekdayOf(today()) && !doneInWeek(s.id, mon));
  const avg = weeklyAverages(state.weights).at(-1);
  const read = state.read.filter((id) => ALL_STEPS.some((s) => s.id === id)).length;
  const hour = new Date().getHours();
  const hello = hour < 11 ? 'Bună dimineața' : hour < 18 ? 'Bună ziua' : 'Bună seara';

  const strip = DAY_SHORT.map((d, i) => {
    const date = addDays(mon, i);
    const s = prog.sessions.find((x) => x.weekday === i);
    const done = s ? doneInWeek(s.id, mon) : false;
    return `<div class="day ${s ? 'train' : ''} ${done ? 'done' : ''} ${date === today() ? 'now' : ''}"><span>${d}</span><i></i></div>`;
  }).join('');

  const nextCard = next
    ? `<a class="next rise" href="#/session/${next.session.id}/${next.date}" style="--img:url('${photo(next.session.photo)}')">
        <span class="kicker">${next.date === today() ? 'Azi' : DAY_NAMES[weekdayOf(next.date)]} · ${prog.book ? `programul ${prog.book.n} din carte` : w.deload ? 'descărcare' : `săptămâna ${w.week}`}</span>
        <h2>${esc(next.session.name)}</h2><p>${esc(next.session.focus)}</p>
        <div class="meta"><span>${next.session.exercises.length} exerciții</span><span>${sessionTime(next.session)}</span></div>
        <span class="cta">${next.date === today() ? 'Începe antrenamentul' : 'Vezi antrenamentul'}</span></a>`
    : '<div class="card rise"><h2>Săptămâna e completă</h2><p class="hint">Toate sesiunile sunt bifate. Odihnă, somn și proteine.</p></div>';

  return `<div class="home">
    <header class="top rise"><div><span class="kicker">${esc(new Date().toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
      <h1>${hello}${p.name ? `, ${esc(p.name)}` : ''}</h1>${p.why ? `<p class="why">${esc(p.why)}</p>` : ''}</div><a class="mark" href="#/ladder" aria-label="Scara">${markSvg()}</a></header>
    ${state.book && !library.pack ? `<a class="card rise" href="#/books"><span class="kicker">Programul ${state.book.n} din carte</span><p>Cartea e încuiată pe acest telefon, așa că vezi programul construit de aplicație. Scrie codul ca să revii la cel din carte.</p></a>` : ''}
    ${nextCard}
    ${missed.length ? `<section class="card missed rise"><b>Nefăcute săptămâna asta</b><p class="hint">Le poți muta azi sau într-o zi liberă; blocul nu se strică.</p><div class="btns">${missed.map((s) => `<a class="ghost small" href="#/session/${s.id}/${today()}">${esc(s.name)} · ${DAY_NAMES[s.weekday]?.toLowerCase()}</a>`).join('')}</div></section>` : ''}
    <section class="card week rise"><div class="row"><h3>Săptămâna asta</h3><span class="pill ${w.deload ? 'warn' : ''}">${esc(w.label)}</span></div><div class="strip">${strip}</div></section>
    <section class="tiles rise">
      <div class="tile">${ring(w.week / prog.blockWeeks, `${w.week}/${prog.blockWeeks}`, `bloc ${w.block}`, 96)}</div>
      <div class="tile stat"><b data-count="${weekDone}">${weekDone}</b><span>din ${prog.sessions.length} sesiuni</span></div>
      <div class="tile stat"><b>${avg ? n1(avg.avg) : '—'}</b><span>${avg ? 'kg, media săptămânii' : 'cântărește-te de 2+ ori'}</span></div>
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

/** The mark: a ladder with ten rungs, drawn one by one in the opening. */
export function markSvg(): string {
  const rungs = Array.from({ length: 10 }, (_, i) => `<line x1="10" x2="30" y1="${44 - i * 4}" y2="${44 - i * 4}" style="--i:${i}"/>`).join('');
  return `<svg class="ladder-mark" viewBox="0 0 40 48" aria-hidden="true"><line x1="10" y1="2" x2="10" y2="46" class="rail"/><line x1="30" y1="2" x2="30" y2="46" class="rail"/>${rungs}</svg>`;
}
