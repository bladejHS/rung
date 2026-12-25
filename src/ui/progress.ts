/* Progres: how steadily the sessions get done, a small ladder for each week; the big lifts with their estimated 1RM, each
   opening its own line over time; the records, the lifts standing still with the first question of the stall chart, and
   the guide to progress photos. */
import { exerciseById, EXERCISES, type Exercise } from '../data/exercises.ts';
import { answer, askedIn, bigLifts, many, stalls, type Situation, type Stall } from '../logic/autopilot.ts';
import { addDays, daysBetween, mondayOf } from '../logic/dates.ts';
import { bestE1rm, historyOf, strengthTrend, type Done } from '../logic/progress.ts';
import { chapterLink } from './book.ts';
import { chart, CHEVRON, commit, count, dateRo, esc, hero, n1, render, situation, state, toast, today } from './core.ts';
import { haptic } from './motion.ts';

const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('ro-RO', { maximumFractionDigits: 1 })}%`;

const WEEKS = 8;

/** Sessions done against planned, for the weeks since the first one, up to eight. */
function presence(s: Situation): string {
  const done = s.logs.filter((l) => l.done).map((l) => l.date), first = [...done].sort()[0];
  if (!first) return '<p class="hint">Apare după primul antrenament.</p>';
  const mon = mondayOf(s.today), planned = s.program.sessions.length;
  const n = Math.min(WEEKS, Math.round(daysBetween(mondayOf(first), mon) / 7) + 1);
  const weeks = Array.from({ length: n }, (_, i) => {
    const from = addDays(mon, -7 * (n - 1 - i)), to = addDays(from, 6);
    return { from, asked: from === mon ? planned : askedIn(s.auto, from, planned), count: done.filter((d) => d >= from && d <= to).length };
  });
  const past = weeks.slice(0, -1), kept = past.reduce((a, w) => a + Math.min(w.asked, w.count), 0), asked = past.reduce((a, w) => a + w.asked, 0);
  return `<div class="ladders">${weeks.map((w, i) => `<div class="${w.count >= w.asked ? 'full' : ''} ${i === n - 1 ? 'now' : ''}" role="img" aria-label="Săptămâna din ${esc(dateRo(w.from))}: ${w.count} din ${w.asked}"><i>${Array.from({ length: w.asked }, (_, j) => `<b class="${j < w.count ? 'on' : ''}" style="--i:${i + j}"></b>`).join('')}</i><small>${esc(dateRo(w.from, { day: 'numeric', month: 'numeric' }))}</small></div>`).join('')}</div>
    <p class="hint">${past.length ? `În ${past.length === 1 ? 'săptămâna trecută' : `ultimele ${many(past.length, 'săptămână', 'săptămâni')} încheiate`}: ${kept} din ${many(asked, 'antrenament', 'antrenamente')}. ` : ''}Ținta e ${many(planned, 'antrenament', 'antrenamente')} pe săptămână. Prezența e prima întrebare când ceva stagnează.</p>`;
}

/** Why these lifts stand still, and what the app does about it. */
function stallHtml(s: Situation, list: Stall[]): string {
  const v = list[0];
  if (!v) return '';
  const f = v.facts, next = answer(s, v), names = list.map((x) => exerciseById(x.x.exerciseId)?.name ?? '');
  const text = {
    consistency: `<b>Întâi prezența:</b> ${f.done} din ${many(f.planned, 'antrenament', 'antrenamente')} în ${v.weeks === 1 ? 'ultima săptămână' : `ultimele ${many(v.weeks, 'săptămână', 'săptămâni')}`}. Volumul rămâne la fel: întâi trebuie făcut.`,
    recovery: `<b>Întâi recuperarea:</b> ${f.signs >= 2 ? `ai ${f.signs} semne de oboseală` : `dormi ${n1(f.sleep ?? 0)} h în medie`}.${next ? '' : ' Volumul rămâne cum e: aici lucrează somnul și odihna.'}`,
    effort: `<b>Întâi efortul:</b> ultimele serii au ieșit la RPE ${n1(f.rpe ?? 0)}, sub ținta de ${n1(f.target)}. Mai aproape de eșec, cu același volum.`,
    volume: `${v.falling ? '<b>Forța scade</b>, deși prezența și somnul sunt în regulă.' : `Prezența, recuperarea și efortul arată bine${f.rpe == null ? ' (RPE-ul nu e notat)' : ''}.`}${next ? '' : ' Verifică tehnica: aceeași amplitudine și aceeași coborâre la fiecare repetare.'}`,
  }[v.cause];
  return `<div class="stall" data-in><b>Platou la ${esc(names.length > 1 ? many(names.length, 'exercițiu', 'exerciții') : names[0] ?? '')}</b>${names.length > 1 ? `<small>${esc(names.join(', '))}</small>` : ''}<p>${text}</p>${next ? `<p>Urmează: <b>${esc(next.text)}</b>. Schimb un singur lucru pe săptămână, ca să se vadă ce ajută.</p>` : ''}</div>`;
}

/** Missing sessions or sleep hold every lift back the same way: they are said once, for all of them. */
function stallCards(s: Situation): string {
  const groups = new Map<string, Stall[]>();
  for (const v of stalls(s)) {
    const key = (v.cause === 'consistency' || v.cause === 'recovery') && !answer(s, v) ? v.cause : v.x.slotKey;
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }
  return [...groups.values()].map((g) => stallHtml(s, g)).join('');
}

/** The best estimated 1RM of each exercise, when it came in the last weeks. */
function records(s: Situation): string {
  const from = addDays(s.today, -42);
  const list = EXERCISES.flatMap((e) => {
    const h = historyOf(e, s.logs, s.profile.weightKg);
    if (h.length < 2) return [];
    const best = h.map((d) => ({ date: d.date, max: bestE1rm(d.sets) })).reduce((a, b) => (b.max > a.max ? b : a));
    return best.max > bestE1rm(h[0]?.sets ?? []) && best.date >= from ? [{ e, ...best }] : [];
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return list.length ? `<section class="sect" data-in><h2>Recorduri recente</h2><p class="hint">Kilogramele pe care le-ai ridica o singură dată, estimate din serii.</p>${list.map((r) => `<a class="item" href="#/ex/${r.e.id}"><span class="txt"><b>${esc(r.e.name)}</b><small>${esc(dateRo(r.date))}</small></span><span class="end"><b>${count(r.max, r.max % 1 ? 1 : 0)}</b> kg</span></a>`).join('')}</section>` : '';
}

/** One lift: where it stands and which way it goes; opened, its whole line, read with the finger. */
function lift(e: Exercise, h: Done[], open: boolean): string {
  const t = strengthTrend(h), points = h.map((d) => ({ value: bestE1rm(d.sets), label: `${n1(bestE1rm(d.sets))} kg`, day: dateRo(d.date, { day: 'numeric', month: 'short' }) }));
  const now = points.at(-1)?.value ?? 0, first = points[0];
  const head = `<span class="txt"><b>${esc(e.name)}</b><small>${t != null ? `<i class="${t > 0 ? 'ok' : t < 0 ? 'bad' : ''}">${pct(t)}</i> ` : ''}${points.length > 1 ? `în ${many(points.length, 'sesiune', 'sesiuni')}` : 'prima sesiune notată'}</small></span>${chart(points, 'mini')}<span class="end"><b>${n1(now)}</b> kg</span>`;
  if (points.length < 2 || !first) return `<div class="lift item">${head}</div>`;
  return `<details class="lift" data-key="${e.id}" ${open ? 'open' : ''}><summary>${head}${CHEVRON}</summary><div class="lift-in">${chart(points)}<div class="ends"><span>${esc(first.day)}</span><span>${esc(points.at(-1)?.day ?? '')}</span></div>
    <p class="hint">Maximul estimat pentru o singură repetare${e.body || e.assisted ? ', cu tot cu greutatea corpului' : ''}. Ține degetul pe linie ca să citești fiecare zi.</p></div></details>`;
}

export function progressHtml(): string {
  const s = situation();
  if (!s) return '';
  const lifts = bigLifts(s.program).map(({ x, e }) => ({ x, e, h: historyOf(e, s.logs, s.profile.weightKg) })).filter((l) => l.h.length)
    .sort((a, b) => Number(b.x.role === 'primary') - Number(a.x.role === 'primary') || b.h.length - a.h.length);
  const lastPhoto = state.photoDates.at(-1), photoDue = !lastPhoto || daysBetween(lastPhoto, today()) >= 28;
  return `${hero('handstand', 'Progres', 'Contează tendința, nu o zi. Forța e cel mai bun indicator.')}
  <div class="pad">
    <section class="sect" data-in><h2>Prezența</h2>${presence(s)}</section>
    <section class="sect" data-in><h2>Forța pe exercițiile mari</h2>
      ${lifts.length ? lifts.map(({ e, h }, i) => lift(e, h, i === 0)).join('') : '<p class="hint">Apare după primele antrenamente notate.</p>'}
      ${lifts.length ? '<p class="hint">Săptămânile de descărcare nu intră în calcul: acolo greutățile sunt mici dinadins.</p>' : ''}</section>
    ${stallCards(s)}
    ${records(s)}
    <section class="sect" data-in><h2>Poze de progres</h2>
      <p>${photoDue ? '<b>E timpul pentru pozele lunii.</b> ' : `Ultimele: ${esc(dateRo(lastPhoto ?? today()))}. `}Același fundal și aceeași lumină, telefonul între tine și sursa de lumină, tot corpul: din față, din lateral, din spate. La început lunar, apoi la 2–3 luni.</p>
      <button class="ghost wide" data-photo aria-pressed="${lastPhoto === today()}">${lastPhoto === today() ? 'Făcute azi. Atinge ca să anulezi' : 'Am făcut pozele azi'}</button>
      <p class="hint">După prima dată îți amintesc eu, pe Azi, la patru săptămâni.</p></section>
    ${chapterLink(3, 'Mentalitatea: așteptări, obiective, obiceiuri')}
  </div>`;
}

export function markPhotos(): void {
  const now = today(), off = state.photoDates.includes(now);
  state.photoDates = off ? state.photoDates.filter((d) => d !== now) : [...state.photoDates, now];
  commit(); haptic(off ? 'light' : 'success'); toast(off ? 'Pozele de azi nu mai sunt notate.' : 'Notat. Revin peste o lună.', off ? undefined : markPhotos); render();
}
