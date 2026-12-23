/* Nutriție: the numbers of chapter 14 for the user's goal, the meals around training, water, alcohol, cardio and the
   three tiers of supplements. NUTRIX runs the same engine day by day; the link opens it. */
import { periWorkout, protein, targets } from '../logic/nutrition.ts';
import { GOAL_NAMES } from '../logic/profile.ts';
import { chapterLink } from './book.ts';
import { esc, hero, n0, NUTRIX_URL, state } from './core.ts';

export function nutritionHtml(): string {
  const p = state.profile;
  if (!p) return '';
  const t = targets(p);
  const pr = protein(p);
  const pw = periWorkout(pr.onKg);
  return `${hero('meal', GOAL_NAMES[p.goal], 'Nutriție', esc(t.label))}
  <div class="pad">
    <section class="card rise"><div class="macros"><div><b>${n0(t.kcal)}</b><span>kcal</span></div><div><b>${t.p}</b><span>g proteine</span></div><div><b>${t.c}</b><span>g carbo</span></div><div><b>${t.f}</b><span>g grăsimi</span></div></div>
      <div class="line"><span>Menținere estimată</span><b>${n0(t.maintenance)} kcal</b></div>
      <div class="line"><span>Proteine</span><b>${esc(t.proteinNote)}</b></div>
      <div class="line"><span>Grăsimi</span><b>25% din calorii (20–35%)</b></div>
      <div class="line"><span>Fibre</span><b>${t.fiber[0]}–${t.fiber[1]} g</b></div>
      <p class="hint">Mifflin-St Jeor × multiplicatorul activității (include deja sala${p.slow ? ', capătul de jos pentru metabolism lent' : ''}). Formula e doar începutul: după două săptămâni tipice, menținerea reală iese din media caloriilor și a greutății (1.100 kcal pe zi pentru fiecare kg pe săptămână).</p>
      <a class="primary wide" href="${NUTRIX_URL}" target="_blank" rel="noopener">Deschide NUTRIX: face asta automat, zi de zi</a></section>
    <section class="card rise"><h2>În jurul antrenamentului</h2>
      <div class="line"><span>Cu 1–3 ore înainte</span><b>${pw.preCarbs[0]}–${pw.preCarbs[1]} g carbo, ~${pw.preProtein} g proteine</b></div>
      <div class="line"><span>După</span><b>${pw.postProtein[0]}–${pw.postProtein[1]} g proteine, în 3–6 ore de la masa dinainte</b></div>
      <p class="hint">Înainte: orez, cartofi, ovăz, fructe; fără multe fibre, leguminoase sau mai mult de 20–25 g grăsimi. Antrenamentul pe stomacul gol e în regulă dacă ești obișnuit; atunci mănânci proteine în prima oră după. Peste 60–90 de minute sau la final de slăbire: 15–30 g carbohidrați lichizi în timpul sesiunii.</p></section>
    <section class="card rise"><h2>Toleranțe</h2>
      <div class="line"><span>Calorii</span><b>±50–100 kcal</b></div><div class="line"><span>Proteine</span><b>±10–20 g</b></div><div class="line"><span>Grăsimi</span><b>±10 g</b></div><div class="line"><span>Carbohidrați</span><b>±20–30 g</b></div>
      <p class="hint">Flexibil bate rigid. Fără să numeri: 3–5 mese clare, câte ~30 g proteine, băuturile dulci la zero, porții citite pe etichetă, atenție la uleiul de gătit.</p></section>
    <section class="card rise"><h2>Apă, alcool, micronutrienți</h2>
      <p>Bei după sete; urina ca limonada. O deshidratare de 3% scade forța. Alcoolul strică somnul și sinteza proteică: cel mult 1–2 pahare în zilele cu alcool, fără excese. Cel puțin 5 porții de fructe și legume pe zi, culori variate, pește gras de 1–2 ori pe săptămână.</p></section>
    <section class="card rise"><h2>Suplimente</h2>
      <div class="tier"><span class="kicker">Nivelul 1</span><p><b>Proteină pudră</b> (zer sau vegetală) când nu ajungi din mâncare. <b>Creatină monohidrat</b> 3–5 g pe zi, oricând, fără cicluri. <b>Cofeina</b> în doze moderate, obișnuite.</p></div>
      <div class="tier"><span class="kicker">Nivelul 2</span><p><b>Multivitamină</b> ca asigurare. <b>Ulei de pește</b>, 1–2 g EPA+DHA pe zi.</p></div>
      <div class="tier"><span class="kicker">Nivelul 3</span><p><b>L-citrulină</b> 6 g cu ~90 min înainte. <b>Melatonină</b> 3–5 mg, cu 15 min–2 ore înainte de somn.</p></div>
      <p class="hint">Restul nu e recomandat. Întreabă medicul dacă iei medicamente sau ai o afecțiune.</p></section>
    ${chapterLink(14, 'Nutriție, cardio și suplimente, punct cu punct')}
  </div>`;
}
