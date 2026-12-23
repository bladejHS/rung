/* Recuperare: sleep, the deload signs, the warm-up calculator, the way back from pain and what does and does not help
   recovery (the Sustainability rail). */
import { DELOAD_SIGNS, mondayOf } from '../logic/body.ts';
import { warmupSets } from '../logic/generator.ts';
import { commit, esc, hero, n1, parseNum, render, state, toast, today } from './core.ts';

export function recoveryHtml(): string {
  const mon = mondayOf(today());
  const ticked = state.signs[mon] ?? [];
  const nights = Object.entries(state.sleep).sort((a, b) => a[0].localeCompare(b[0])).slice(-7);
  const avg = nights.length ? nights.reduce((a, [, h]) => a + h, 0) / nights.length : null;
  return `${hero('rest', 'Balustrada sustenabilității', 'Recuperare', 'Volumul total, refacerea și tehnica țin accidentările departe.')}
  <div class="pad">
    <section class="card rise"><h2>Somnul</h2>
      <form class="inline" data-form="sleep"><input name="h" inputmode="decimal" placeholder="ore azi-noapte" aria-label="Ore de somn"><button class="primary small">Notează</button></form>
      <div class="line"><span>Media ultimelor nopți</span><b>${avg == null ? '—' : `${n1(avg)} h`}</b></div>
      <p class="${avg != null && avg < 7 ? 'warn' : 'hint'}">${avg != null && avg < 7 ? 'Sub 7 ore: orice oră în plus ajută, iar câteva nopți scurte la rând scad forța pe exercițiile mari.' : 'Ținta: 7–9 ore, poate 8–9 când te antrenezi greu.'}</p>
      <ul class="tips"><li>Aceeași oră de culcare și de trezire, și în weekend.</li><li>Dormitor întunecat, răcoros și liniștit.</li><li>Fără cafea în a doua parte a zilei și fără alcool seara.</li><li>Ecranele departe cu o oră înainte de somn.</li><li>Dacă problemele persistă, mergi la medic.</li></ul></section>
    <section class="card rise"><h2>Ai nevoie de descărcare?</h2><p class="hint">Bifează ce simți săptămâna asta. Două sau mai multe semnale la un loc: 1–2 săptămâni mai ușoare.</p>
      <div class="signs">${DELOAD_SIGNS.map((s, i) => `<label class="toggle"><input type="checkbox" data-sign="${i}" ${ticked.includes(i) ? 'checked' : ''}><span><b>${esc(s)}</b></span></label>`).join('')}</div>
      <p class="${ticked.length >= 2 ? 'warn' : 'hint'}" id="sign-out">${ticked.length >= 2 ? 'Fă o descărcare acum: cu 30–50% mai puține serii, RPE cu 1–3 mai mic, greutăți cu 5–10% mai mici, exerciții mai ușoare pentru articulații.' : 'Fără semnale serioase. Descărcarea vine oricum în ultima săptămână a blocului.'}</p></section>
    <section class="card rise"><h2>Calculator de încălzire</h2><p class="hint">Din greutatea de lucru: mai multe serii pentru greutăți mari și mulți mușchi, 0–1 pentru izolare.</p>
      <form class="inline" data-form="warm"><input name="kg" inputmode="decimal" placeholder="greutatea de lucru, kg" aria-label="Greutatea de lucru"><select name="n" aria-label="Număr de serii">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n} serii</option>`).join('')}</select><button class="primary small">Calculează</button></form>
      <div id="warm-out" class="ramps big"></div></section>
    <section class="card rise"><h2>Când doare</h2><ol class="points small">
      <li>Fără catastrofe: durerea nu înseamnă automat o leziune gravă.</li>
      <li>Răbdare: majoritatea durerilor de sală trec în câteva săptămâni.</li>
      <li>Găsește un punct nou de intrare: alt exercițiu, mai puțină greutate sau o amplitudine fără durere.</li>
      <li>Urci treptat înapoi la nivelul de dinainte.</li>
      <li>Rămâi pozitiv și mergi la un specialist dacă nu se îmbunătățește.</li></ol>
      <p class="hint">Exercițiile care te dor le scoți din chestionar (Setări → Refă chestionarul → Limitări); aplicația alege altele din același tipar.</p></section>
    <section class="card rise"><h2>Ce ajută și ce nu</h2>
      <div class="line"><span>Somnul de 7–9 ore</span><b class="ok">ajută mult</b></div>
      <div class="line"><span>Proteina, cel puțin 1,2–1,8 g/kg</span><b class="ok">ajută</b></div>
      <div class="line"><span>2–4 zile între sesiunile aceleiași grupe</span><b class="ok">ajută</b></div>
      <div class="line"><span>Sauna, masajul, rolul de spumă</span><b>dovezi slabe</b></div>
      <div class="line"><span>Baia de gheață după antrenament, peste 5–10 min</span><b class="bad">frânează creșterea</b></div>
      <div class="line"><span>Diete agresive</span><b class="bad">încetinesc refacerea</b></div></section>
  </div>`;
}

export function recoverySubmit(form: HTMLFormElement): boolean {
  const d = new FormData(form);
  if (form.dataset['form'] === 'sleep') {
    const h = parseNum(d.get('h'));
    if (h <= 0 || h > 16) { toast('Ore invalide.'); return true; }
    state.sleep[today()] = h;
    commit(); toast('Somnul e notat.'); render();
    return true;
  }
  if (form.dataset['form'] === 'warm') {
    const kg = parseNum(d.get('kg'));
    const out = document.getElementById('warm-out');
    if (out) out.innerHTML = kg > 0 ? warmupSets(kg, parseNum(d.get('n'))).map((r) => `<i>${n1(r.kg)} kg × ${r.reps}</i>`).join('') + `<i class="work">${n1(kg)} kg · lucru</i>` : '';
    return true;
  }
  return false;
}

export function toggleSign(i: number, on: boolean): void {
  const mon = mondayOf(today());
  const cur = new Set(state.signs[mon] ?? []);
  if (on) cur.add(i); else cur.delete(i);
  state.signs[mon] = [...cur];
  commit();
  render();
}
