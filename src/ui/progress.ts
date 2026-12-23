/* Progres: the scale as weekly averages against the goal's rate, the waist, the main lifts, the scenario of Table 3.4,
   plateaus, and the guide to progress photos. */
import { exerciseById } from '../data/exercises.ts';
import { scenario, targetRate, waistDelta, weeklyAverages, weeklyRate } from '../logic/body.ts';
import { bestE1rm, plateau, strengthTrend, type SetLog } from '../logic/progress.ts';
import { chapterLink } from './book.ts';
import { commit, dateRo, esc, hero, n1, parseNum, program, render, spark, state, toast, today } from './core.ts';

/** Sessions per exercise, from the log. */
function history(exerciseId: string): { date: string; sets: SetLog[] }[] {
  return Object.values(state.logs)
    .map((l) => ({ date: l.date, sets: l.entries.find((e) => e.exerciseId === exerciseId)?.sets.filter((s) => s.reps > 0) ?? [] }))
    .filter((h) => h.sets.length)
    .sort((a, b) => a.date.localeCompare(b.date));
}

const pct = (v: number) => `${v > 0 ? '+' : ''}${v.toLocaleString('ro-RO', { maximumFractionDigits: 2 })}%`;

export function progressHtml(): string {
  const p = state.profile, prog = program();
  if (!p || !prog) return '';
  const weeks = weeklyAverages(state.weights);
  const rate = weeklyRate(weeks);
  const [lo, hi] = targetRate(p.goal, p.level);
  const mains = prog.sessions.flatMap((s) => s.exercises.filter((x) => x.role === 'primary').map((x) => x.exerciseId));
  const lifts = [...new Set(mains)].map((id) => ({ id, h: history(id) })).filter((x) => x.h.length);
  const trends = lifts.map((x) => strengthTrend(x.h)).filter((v): v is number => v != null);
  const strength = trends.length ? trends.reduce((a, b) => a + b, 0) / trends.length : null;
  const wd = waistDelta(state.waist);
  const sc = scenario(rate, strength, wd);
  const stuck = lifts.filter((x) => plateau(x.h));
  const lastPhoto = state.photoDates.at(-1);
  const photoDue = !lastPhoto || lastPhoto < new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10);
  const rateText = rate == null ? 'Ai nevoie de două săptămâni cu cel puțin două cântăriri fiecare.' : `Ritmul tău: ${pct(rate)} pe săptămână. Ținta: între ${pct(lo)} și ${pct(hi)}.`;
  const rateOk = rate != null && rate >= lo - 0.05 && rate <= hi + 0.05;
  return `${hero('notebook', 'Balustrada mentalității', 'Progres', 'Contează tendința, nu o zi. Forța e cel mai bun indicator.')}
  <div class="pad">
    <section class="card rise"><h2>Greutatea</h2>
      <form class="inline" data-form="weight"><input name="kg" inputmode="decimal" placeholder="kg azi" aria-label="Greutatea de azi"><button class="primary small">Notează</button></form>
      ${spark(weeks.map((w) => w.avg))}
      <div class="line"><span>Media săptămânii</span><b>${weeks.at(-1) ? `${n1(weeks.at(-1)!.avg)} kg` : '—'}</b></div>
      <p class="${rate == null ? 'hint' : rateOk ? 'coach' : 'warn'}">${rateText}</p>
      <p class="hint">Te cântărești dimineața, după toaletă, de 2–7 ori pe săptămână. Compari media unei săptămâni cu a celei dinainte.</p></section>
    <section class="card rise"><h2>Talia</h2>
      <form class="inline" data-form="waist"><input name="cm" inputmode="decimal" placeholder="cm" aria-label="Talia în centimetri"><button class="primary small">Notează</button></form>
      <div class="line"><span>Schimbare recentă</span><b>${wd == null ? '—' : `${wd > 0 ? '+' : ''}${n1(wd)} cm`}</b></div>
      <p class="hint">Departajarea când cântarul și oglinda nu se înțeleg: același loc, dimineața, înainte de masă. Peste 1 cm înseamnă probabil grăsime.</p></section>
    <section class="card scen rise ${sc ? (sc.good ? 'good' : 'bad') : ''}"><span class="kicker">Tabelul celor cinci scenarii</span>
      <h2>${sc ? `Scenariul ${sc.n}: ${esc(sc.title)}` : 'Încă strângem date'}</h2>
      <p>${sc ? esc(sc.text) : 'Scenariul apare când ai două săptămâni de cântăriri și trei sesiuni pe exercițiile principale.'}</p></section>
    <section class="card rise"><h2>Forța pe exercițiile principale</h2>
      ${lifts.length ? lifts.map((x) => {
        const e = exerciseById(x.id);
        const t = strengthTrend(x.h);
        return `<div class="lift"><div class="row"><b>${esc(e?.name ?? x.id)}</b><span>${n1(bestE1rm(x.h.at(-1)!.sets))} kg 1RM est.${t != null ? ` · ${pct(t)}` : ''}</span></div>${spark(x.h.map((h) => bestE1rm(h.sets)), 320, 50)}</div>`;
      }).join('') : '<p class="hint">Apare după primele sesiuni notate.</p>'}
      ${stuck.length ? `<p class="warn">Platou la ${stuck.map((x) => esc(exerciseById(x.id)?.name ?? x.id)).join(', ')}. Verifică întâi somnul, mâncarea și efortul real. Dacă sunt în regulă: cu 20% mai mult volum pe grupa aceea. Dacă te simți stors: mai puțin. Dacă ai făcut exercițiul 2–6 luni, rotește varianta.</p>` : ''}</section>
    <section class="card rise"><h2>Poze de progres</h2>
      <p>${photoDue ? '<b>E timpul pentru pozele lunii.</b> ' : `Ultimele: ${esc(dateRo(lastPhoto ?? today()))}. `}Același fundal și aceeași lumină, telefonul între tine și sursa de lumină, tot corpul: din față, din lateral, din spate. La început lunar, apoi la 2–3 luni.</p>
      <button class="ghost wide" data-photo>Am făcut pozele azi</button></section>
    ${chapterLink(3, 'Mentalitatea: așteptări, obiective, scenarii')}
  </div>`;
}

export function progressSubmit(form: HTMLFormElement): boolean {
  const kind = form.dataset['form'];
  const d = new FormData(form);
  if (kind === 'weight') {
    const kg = parseNum(d.get('kg'));
    if (kg < 30 || kg > 300) { toast('Greutate invalidă.'); return true; }
    state.weights[today()] = kg;
    if (state.profile) state.profile.weightKg = kg;
    commit(); toast('Greutatea e notată.'); render();
    return true;
  }
  if (kind === 'waist') {
    const cm = parseNum(d.get('cm'));
    if (cm < 40 || cm > 250) { toast('Talie invalidă.'); return true; }
    state.waist[today()] = cm;
    commit(); toast('Talia e notată.'); render();
    return true;
  }
  return false;
}

export function markPhotos(): void {
  if (!state.photoDates.includes(today())) state.photoDates.push(today());
  commit(); toast('Notat. Revin peste o lună.'); render();
}
