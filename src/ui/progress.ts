/* Progres: how steadily the sessions get done, the big lifts with their estimated 1RM, the records, the lifts standing
   still with the first question of the stall chart, and the guide to progress photos. */
import { exerciseById, EXERCISES } from '../data/exercises.ts';
import { answer, bigLifts, many, stalls, type Situation, type Stall } from '../logic/autopilot.ts';
import { addDays, daysBetween, mondayOf } from '../logic/dates.ts';
import { bestE1rm, historyOf, strengthTrend } from '../logic/progress.ts';
import { chapterLink } from './book.ts';
import { commit, dateRo, esc, hero, n1, render, situation, spark, state, toast, today } from './core.ts';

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
    return { from, count: done.filter((d) => d >= from && d <= to).length };
  });
  const past = weeks.slice(0, -1), kept = past.reduce((a, w) => a + Math.min(planned, w.count), 0);
  return `<div class="bars">${weeks.map((w) => `<div class="${w.count >= planned ? 'full' : ''}"><i style="--h:${Math.min(1, w.count / planned)}"></i><b>${w.count}</b><small>${esc(dateRo(w.from, { day: 'numeric', month: 'numeric' }))}</small></div>`).join('')}</div>
    <p class="hint">${past.length ? `În ${past.length === 1 ? 'săptămâna trecută' : `ultimele ${many(past.length, 'săptămână', 'săptămâni')} încheiate`}: ${kept} din ${many(planned * past.length, 'antrenament', 'antrenamente')}. ` : ''}Ținta e ${many(planned, 'antrenament', 'antrenamente')} pe săptămână. Prezența e prima întrebare când ceva stagnează.</p>`;
}

/** Why these lifts stand still, and what the app does about it. */
function stallHtml(s: Situation, list: Stall[]): string {
  const v = list[0];
  if (!v) return '';
  const f = v.facts, next = answer(s, v), names = list.map((x) => exerciseById(x.x.exerciseId)?.name ?? '');
  const text = {
    consistency: `<b>Întâi prezența:</b> ${f.done} din ${f.planned} antrenamente în ${v.weeks === 1 ? 'ultima săptămână' : `ultimele ${v.weeks} săptămâni`}. Volumul rămâne la fel: întâi trebuie făcut.`,
    recovery: `<b>Întâi recuperarea:</b> ${f.signs >= 2 ? `ai ${f.signs} semne de oboseală` : `dormi ${n1(f.sleep ?? 0)} h în medie`}.${next ? '' : ' Volumul rămâne cum e: aici lucrează somnul și odihna.'}`,
    effort: `<b>Întâi efortul:</b> ultimele serii au ieșit la RPE ${n1(f.rpe ?? 0)}, sub ținta de ${n1(f.target)}. Mai aproape de eșec, cu același volum.`,
    volume: `${v.falling ? '<b>Forța scade</b>, deși prezența și somnul sunt în regulă.' : `Prezența, recuperarea și efortul arată bine${f.rpe == null ? ' (RPE-ul nu e notat)' : ''}.`}${next ? '' : ' Verifică tehnica: aceeași amplitudine și aceeași coborâre la fiecare repetare.'}`,
  }[v.cause];
  return `<div class="stall"><b>Platou la ${esc(names.length > 1 ? many(names.length, 'exercițiu', 'exerciții') : names[0] ?? '')}</b>${names.length > 1 ? `<small>${esc(names.join(', '))}</small>` : ''}<p>${text}</p>${next ? `<p>Urmează: <b>${esc(next.text)}</b>. Schimb un singur lucru pe săptămână, ca să se vadă ce ajută.</p>` : ''}</div>`;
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
  return list.length ? `<section class="card rise"><h2>Recorduri recente</h2><p class="hint">Kilogramele pe care le-ai ridica o singură dată, estimate din serii.</p>${list.map((r) => `<div class="line kg"><span>${esc(r.e.name)}<br><small>${esc(dateRo(r.date))}</small></span><b>${n1(r.max)} kg</b></div>`).join('')}</section>` : '';
}

export function progressHtml(): string {
  const s = situation();
  if (!s) return '';
  const lifts = bigLifts(s.program).map(({ x, e }) => ({ x, e, h: historyOf(e, s.logs, s.profile.weightKg) })).filter((l) => l.h.length)
    .sort((a, b) => Number(b.x.role === 'primary') - Number(a.x.role === 'primary') || b.h.length - a.h.length);
  const lastPhoto = state.photoDates.at(-1), photoDue = !lastPhoto || daysBetween(lastPhoto, today()) >= 28;
  return `${hero('notebook', 'Balustrada mentalității', 'Progres', 'Contează tendința, nu o zi. Forța e cel mai bun indicator.')}
  <div class="pad">
    <section class="card rise"><h2>Prezența</h2>${presence(s)}</section>
    <section class="card rise"><h2>Forța pe exercițiile mari</h2>
      ${lifts.length ? lifts.map(({ e, h }) => {
        const t = strengthTrend(h);
        return `<div class="lift"><div class="row"><b>${esc(e.name)}</b>${t != null ? `<span class="${t > 0 ? 'ok' : t < 0 ? 'bad' : ''}">${pct(t)}</span>` : ''}</div><small>${n1(bestE1rm(h.at(-1)?.sets ?? []))} kg 1RM estimat${e.body || e.assisted ? ', cu corpul' : ''}</small>${spark(h.map((d) => bestE1rm(d.sets)), 320, 50)}</div>`;
      }).join('') : '<p class="hint">Apare după primele sesiuni notate.</p>'}
      ${stallCards(s)}
      ${lifts.length ? '<p class="hint">Săptămânile de descărcare nu intră în calcul: acolo greutățile sunt mici dinadins.</p>' : ''}</section>
    ${records(s)}
    <section class="card rise"><h2>Poze de progres</h2>
      <p>${photoDue ? '<b>E timpul pentru pozele lunii.</b> ' : `Ultimele: ${esc(dateRo(lastPhoto ?? today()))}. `}Același fundal și aceeași lumină, telefonul între tine și sursa de lumină, tot corpul: din față, din lateral, din spate. La început lunar, apoi la 2–3 luni.</p>
      <button class="ghost wide" data-photo>Am făcut pozele azi</button>
      <p class="hint">După prima dată îți amintesc eu, pe Azi, la patru săptămâni.</p></section>
    ${chapterLink(3, 'Mentalitatea: așteptări, obiective, obiceiuri')}
  </div>`;
}

export function markPhotos(): void {
  if (!state.photoDates.includes(today())) state.photoDates.push(today());
  commit(); toast('Notat. Revin peste o lună.'); render();
}
