/* Recuperare: sleep, the deload signs (two of them read from the log) with the deload that starts by itself, the warm-up
   calculator, the painful areas with what they change in the program, and what does and does not help recovery (the
   Sustainability rail). */
import { exerciseById } from '../data/exercises.ts';
import { many, signsNow } from '../logic/autopilot.ts';
import { addDays, daysBetween, mondayOf, weekdayOf } from '../logic/dates.ts';
import { warmupSets } from '../logic/generator.ts';
import { PAIN_NAMES, PAINS } from '../logic/profile.ts';
import { DELOAD_SIGNS, nightsNow } from '../logic/recovery.ts';
import { chapterLink } from './book.ts';
import { CHEVRON, commit, currentWeek, DAY_SHORT, dateRo, earlyDeloadOn, esc, hero, kilos, n1, parseNum, program, programFor, render, situation, state, toast, today } from './core.ts';
import { haptic } from './motion.ts';
import { pilot } from './pilot.ts';

/** What the painful areas change: each exercise that left the program, with the one that took its place. */
function painSwaps(): string {
  const p = state.profile, now = program();
  if (!p?.pain.length || !now) return '';
  const after = new Map(now.sessions.flatMap((s) => s.exercises.map((x) => [x.slotKey, x.exerciseId] as const)));
  const rows = programFor({ ...p, pain: [] }).sessions.flatMap((s) => s.exercises.map((x) => ({ day: s.name, from: x.exerciseId, to: after.get(x.slotKey) }))).filter((r) => r.to && r.to !== r.from);
  if (!rows.length) return '<p class="aside">Programul tău nu are exerciții care să supere zona asta.</p>';
  return `<div class="swaps">${rows.map((r) => `<div class="item"><span class="txt"><b>${esc(exerciseById(r.to ?? '')?.name ?? '')}</b><small>${esc(r.day)}, în loc de ${esc(exerciseById(r.from)?.name ?? '')}</small></span></div>`).join('')}</div>
    <p class="hint">Programul le folosește deja. Când nu te mai doare, atinge din nou zona: revii la exercițiile dinainte, cu greutăți mici, urcate treptat.</p>`;
}

function deloadHtml(signs: number): string {
  if (earlyDeloadOn()) {
    const own = state.auto.changes.filter((c) => c.kind === 'deload' && !c.undone).at(-1);
    return `<p class="aside">Descărcarea ține până ${esc(dateRo(state.early?.until ?? today(), { weekday: 'long', day: 'numeric', month: 'long' }))}: cam 40% mai puține serii, RPE cu 2 mai mic, greutăți cu 10% mai mici. Blocul nou începe a doua zi.</p>${own ? `<button class="ghost wide" data-undo="${own.id}">Renunță la descărcare</button>` : ''}`;
  }
  if (currentWeek().deload) return '<p class="aside">Ești în săptămâna de descărcare: seriile, efortul și greutățile sunt deja mai mici.</p>';
  if (signs === 1) return '<p class="hint">Un singur semn scade doar cardio-ul săptămânii. La al doilea pornește descărcarea.</p>';
  if (!signs) return '<p class="hint">Niciun semn acum. Descărcarea vine oricum în ultima săptămână a blocului.</p>';
  return '<p class="warn">Semnele sunt încă aici, după o descărcare recentă sau anulată de tine. Fă doar ce iese ușor săptămâna asta. Dacă nu trec, vorbește cu un medic.</p>';
}

/** The signs asked after a session, the ones only the lifter can feel. */
export const SIGNS_AFTER = [0, 2, 3, 4, 5];

const tickedNow = () => state.signs[mondayOf(today())] ?? [];

export const signChips = (list: number[]): string => list.map((i) => `<label class="chip"><input type="checkbox" data-sign="${i}" ${tickedNow().includes(i) ? 'checked' : ''}><span>${esc(DELOAD_SIGNS[i] ?? '')}</span></label>`).join('');

const MOST = 10;
/** The last seven nights against the 7–9 hours the book asks for. */
function nights(): string {
  const cols = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today(), i - 6), h = state.sleep[date];
    return `<div class="${h != null && h < 7 ? 'low' : ''} ${i === 6 ? 'now' : ''}" role="img" aria-label="${esc(dateRo(date))}: ${h == null ? 'nenotat' : `${n1(h)} ore`}"><b>${h == null ? '' : n1(h)}</b><i style="--h:${h == null ? 0 : Math.min(1, h / MOST)};--i:${i}"></i><small>${DAY_SHORT[weekdayOf(date)] ?? ''}</small></div>`;
  }).join('');
  return `<div class="nights"><i class="goal" style="--from:${7 / MOST};--to:${9 / MOST}"></i>${cols}</div>`;
}

export const hoursText = (h: number) => `<b>${n1(h)}</b> ore`;

export function recoveryHtml(): string {
  const ticked = tickedNow();
  const s = situation(), signs = s ? signsNow(s) : ticked;
  const noted = Object.keys(state.sleep).filter((d) => d <= today() && daysBetween(d, today()) < 7).length;
  const avg = nightsNow(state.sleep, today());
  const usual = state.profile?.sleepH ?? 7, night = state.sleep[today()], h = Math.min(12, Math.max(3, Math.round((night ?? usual) * 2) / 2));
  const sign = (text: string, i: number) => {
    const read = signs.includes(i) && !ticked.includes(i);
    return `<label class="toggle"><input type="checkbox" data-sign="${i}" ${signs.includes(i) ? 'checked' : ''} ${read ? 'disabled' : ''}><span><b>${esc(text)}</b>${read ? '<small>Văzut în jurnal</small>' : ''}</span></label>`;
  };
  const helps = (what: string, how: string, tone = '') => `<div class="item"><span class="txt"><b>${what}</b><small class="${tone}">${how}</small></span></div>`;
  return `${hero('ridge', 'Recuperare', 'Volumul potrivit, refacerea și tehnica țin accidentările departe.')}
  <div class="pad">
    <section class="sect" data-in data-key="sleep"><h2>Cât ai dormit azi-noapte?</h2>
      <form data-form="sleep"><div class="sleep"><output id="sleep-out">${hoursText(h)}</output><button class="${night == null ? 'primary' : 'ghost'} small">${night == null ? 'Notează' : 'Schimbă'}</button></div>
        <input type="range" name="h" min="3" max="12" step="0.5" value="${h}" class="slider" style="--at:${(h - 3) / 9}" data-sleep aria-label="Ore de somn azi-noapte"></form>
      ${nights()}
      <p class="${avg != null && avg < 7 ? 'warn' : 'hint'}">${avg != null && avg < 7 ? `Media ultimelor 7 zile e ${n1(avg)} ore, sub 7. Orice oră în plus ajută, iar câteva nopți scurte la rând scad forța pe exercițiile mari. Până se reface, nu îți adaug serii.` : avg == null ? `Ținta: 7–9 ore. Ai notat ${noted} din cele 3 nopți de care am nevoie pentru o medie; până atunci mă iau după cele ${n1(usual)} ore din chestionar.` : `Media ultimelor 7 zile: ${n1(avg)} ore. Ținta e 7–9, poate 8–9 când te antrenezi greu.`}</p>
      <details class="fold"><summary><b>Cum dormi mai bine</b>${CHEVRON}</summary><ul class="bpoints"><li>Aceeași oră de culcare și de trezire, și în weekend.</li><li>Dormitor întunecat, răcoros și liniștit.</li><li>Fără cafea în a doua parte a zilei și fără alcool seara.</li><li>Ecranele departe cu o oră înainte de somn.</li><li>Dacă problemele persistă, mergi la medic.</li></ul></details></section>
    <section class="sect" data-in data-key="deload"><h2>Ai nevoie de descărcare?</h2><p class="hint">Bifezi ce simți săptămâna asta. Forța în scădere și nopțile scurte le văd singur, din jurnal. La două semne deodată, descărcarea pornește fără să o ceri.</p>
      <div class="signs">${DELOAD_SIGNS.map(sign).join('')}</div>
      ${deloadHtml(signs.length)}</section>
    <section class="sect" data-in data-key="pain"><h2>Te doare ceva?</h2><p class="hint">Atinge zona: programul trece pe variante care o menajează.</p>
      <div class="chips">${PAINS.map((k) => `<button class="fchip ${state.profile?.pain.includes(k) ? 'on' : ''}" data-pain="${k}" aria-pressed="${state.profile?.pain.includes(k) ?? false}">${PAIN_NAMES[k]}</button>`).join('')}</div>
      ${painSwaps()}
      <details class="fold"><summary><b>Cum treci peste o durere</b>${CHEVRON}</summary><ol class="checks"><li>Fără catastrofe: durerea nu înseamnă automat o leziune gravă.</li>
      <li>Răbdare: majoritatea durerilor de sală trec în câteva săptămâni.</li>
      <li>Găsește un punct nou de intrare: alt exercițiu, mai puțină greutate sau o amplitudine fără durere.</li>
      <li>Urci treptat înapoi la nivelul de dinainte.</li>
      <li>Rămâi pozitiv și mergi la un specialist dacă nu se îmbunătățește.</li></ol>
      <p class="hint">Dacă te supără un singur exercițiu, schimbă-l din Program sau scoate-l în chestionar, la Limitări.</p></details></section>
    <section class="sect" data-in data-key="warm"><h2>Calculator de încălzire</h2><p class="hint">Din greutatea de lucru: mai multe serii pentru greutăți mari și mulți mușchi, una sau niciuna pentru izolare.</p>
      <form class="inline" data-form="warm"><input name="kg" inputmode="decimal" placeholder="kg de lucru" aria-label="Greutatea de lucru, kg" autocomplete="off"><select name="n" aria-label="Număr de serii">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${many(n, 'serie', 'serii')}</option>`).join('')}</select><button class="primary small">Calculează</button></form>
      <div id="warm-out" class="ramps big"></div></section>
    <section class="sect" data-in data-key="helps"><h2>Ce ajută și ce nu</h2>
      ${helps('Somnul de 7–9 ore', 'Ajută mult', 'ok')}
      ${helps('2–4 zile între sesiunile aceleiași grupe', 'Ajută', 'ok')}
      ${helps('Sauna, masajul, rolul de spumă', 'Dovezi slabe')}
      ${helps('Baia de gheață după antrenament, peste 5–10 minute', 'Frânează creșterea', 'bad')}</section>
    ${chapterLink(2, 'Sustenabilitatea: somn, durere, recuperare')}
    ${chapterLink(17, 'Antrenament fără durere: stâlpul și zona neutră')}
  </div>`;
}

export function recoverySubmit(form: HTMLFormElement): boolean {
  const d = new FormData(form);
  if (form.dataset['form'] === 'sleep') {
    const h = parseNum(d.get('h'));
    if (h <= 0 || h > 16) { toast('Verifică orele de somn.'); return true; }
    state.sleep[today()] = h;
    commit(); haptic('success'); toast('Somnul e notat.'); pilot(); render();
    return true;
  }
  if (form.dataset['form'] === 'warm') {
    const kg = parseNum(d.get('kg'));
    const out = document.getElementById('warm-out');
    if (out) out.innerHTML = kg > 0 && kg <= 600 ? warmupSets(kg, parseNum(d.get('n'))).map((r, i) => `<i class="pop" style="--i:${i}">${kilos(r.kg)} kg × ${r.reps}</i>`).join('') + `<i class="work pop" style="--i:4">${kilos(kg)} kg, seriile de lucru</i>` : `<p class="hint">${kg > 0 ? 'Verifică greutatea.' : 'Scrie greutatea de lucru.'}</p>`;
    return true;
  }
  return false;
}

export function togglePain(value: string): void {
  const k = PAINS.find((x) => x === value);
  if (!k || !state.profile) return;
  const on = !state.profile.pain.includes(k), list = () => program()?.sessions.flatMap((s) => s.exercises.map((x) => x.exerciseId)).join() ?? '', before = list();
  state.profile.pain = on ? [...state.profile.pain, k] : state.profile.pain.filter((x) => x !== k);
  commit();
  haptic();
  const other = list() !== before;
  toast(`${PAIN_NAMES[k]}: ${on ? (other ? 'programul s-a schimbat.' : 'programul tău nu avea nimic care să o supere.') : other ? 'revii la exercițiile dinainte.' : 'scoasă. Programul rămâne la fel.'}`);
  render();
}

export function markSign(i: number, on: boolean): void {
  const cur = new Set(tickedNow());
  if (on) cur.add(i); else cur.delete(i);
  state.signs[mondayOf(today())] = [...cur];
  commit();
}

export function toggleSign(i: number, on: boolean): void {
  markSign(i, on);
  pilot();
  render();
}
