/* Tehnică: the exercise library with its checklists (rung 1), the cues of rung 4, and the pillar of the Pain-Free
   Performance bonus chapters: the four-step bracing sequence and the tension dimmer. */
import { EXERCISES, exerciseById, MUSCLE_NAMES, MUSCLES, type Pattern } from '../data/exercises.ts';
import { usable } from '../logic/generator.ts';
import { e1rm, PCT_TABLE } from '../logic/progress.ts';
import { esc, hero, n1, program, state } from './core.ts';
import { lastSets } from './session.ts';

const GROUPS: [string, Pattern[]][] = [
  ['Genuflexiune', ['squat', 'kneeExt']], ['Balans din șold', ['hinge', 'hipExt', 'kneeFlex', 'abduction']], ['Împins', ['hPush', 'vPush', 'chestIso']],
  ['Tras', ['hPull', 'vPull', 'latIso']], ['Umeri', ['sideDelt', 'rearDelt', 'traps']], ['Brațe', ['biceps', 'triceps', 'tricepsOH']], ['Gambe și abdomen', ['calf', 'abs']],
];

const PILLAR = [
  { t: 'Umerii', d: 'Strângi pieptul și dorsalii în același timp și închizi pumnii. Umărul se așază centrat în articulație.' },
  { t: 'Șoldurile', d: 'Strângi fesierii și adductorii. „Înșurubezi” tălpile în sol: degetul mare apasă, arcul se ridică, genunchii ies ușor în afară.' },
  { t: 'Respirația', d: 'O inspirație completă pe nas, în 360°: burta, coastele și spatele se umflă deodată.' },
  { t: 'Blocarea', d: 'Ții aerul și strângi trunchiul din toate părțile, ca și cum ai apropia sternul de bazin. Câteva secunde, apoi expiri și te relaxezi.' },
];

const DIMMER = [
  { v: 0, t: 'Liber', d: 'Mișcare fără greutate, yoga, mobilitate: fără tensiune intenționată.' },
  { v: 15, t: 'Ușor', d: 'Fără greutate sau sarcini zilnice: 10–20% din tensiune.' },
  { v: 50, t: 'Moderat', d: 'Greutăți moderate, sau zile cu rigiditate și oboseală.' },
  { v: 80, t: 'Greu', d: 'Seriile grele: tensiune mare, respirația o reglează.' },
  { v: 100, t: 'Maxim', d: 'Efort maxim: tot pilonul, 100%. Cu istoric de durere, mai multă tensiune chiar și la sarcini ușoare.' },
];

export function techniqueHtml(): string {
  const p = state.profile;
  const mine = new Set(program()?.sessions.flatMap((s) => s.exercises.map((x) => x.exerciseId)) ?? []);
  const groups = GROUPS.map(([name, pats]) => {
    const list = EXERCISES.filter((e) => pats.includes(e.pattern));
    return `<details class="card group rise" ${name === 'Genuflexiune' ? 'open' : ''}><summary><b>${name}</b><span class="hint">${list.length}</span></summary>
      <ul class="lib">${list.map((e) => `<li><a href="#/ex/${e.id}" class="${p && !usable(e, p) ? 'off' : ''}"><b>${esc(e.name)}</b><small>${mine.has(e.id) ? 'în programul tău' : p && !usable(e, p) ? 'nu se potrivește limitărilor tale' : Object.keys(e.targets).length ? MUSCLES.filter((m) => (e.targets[m] ?? 0) >= 0.75).map((m) => MUSCLE_NAMES[m]).join(', ') : ''}</small></a></li>`).join('')}</ul></details>`;
  }).join('');
  return `${hero('cable', 'Treapta 1 și pilonul', 'Tehnică', 'Coborâre controlată, amplitudine completă, același standard la fiecare repetare.')}
  <div class="pad">
    <section class="card rise"><h2>Pilonul: patru pași înainte de fiecare serie grea</h2><p class="hint">Umerii, șoldurile și trunchiul lucrează ca o singură unitate: „blochează ce vrei să protejezi”. Atinge pașii pe rând.</p>
      <div class="pillar">${PILLAR.map((x, i) => `<button class="pstep" data-pillar="${i}" style="--i:${i}"><span>${i + 1}</span><b>${x.t}</b><small>${x.d}</small></button>`).join('')}</div></section>
    <section class="card rise"><h2>Variatorul de tensiune</h2><p class="hint">Cât de mult strângi depinde de greutate, viteză, oboseală și de istoricul tău de durere.</p>
      <input type="range" min="0" max="4" step="1" value="3" class="dimmer" data-dimmer aria-label="Nivel de tensiune">
      <div class="dim-out" id="dim-out"><b>${DIMMER[3]!.t}</b><p>${DIMMER[3]!.d}</p></div></section>
    <section class="card rise"><h2>Zona neutră</h2><p>Neutru nu înseamnă o singură poziție, ci o zonă. Ea se îngustează cu greutatea, viteza, oboseala, durerea și lipsa de experiență. Pornești îngust și o lărgești treptat; accidentările apar mai ales în coborârile scăpate de sub control.</p>
      <p class="hint">Mentalitatea de stăpânire: calitate înainte de cantitate, feedback continuu, aceeași rigoare la fiecare repetare. Înveți în trei faze: lent și cu greșeli, apoi rafinat cu indicații, apoi pe pilot automat.</p></section>
    ${groups}
  </div>`;
}

export function dimmerText(level: number): string {
  const d = DIMMER[Math.max(0, Math.min(4, level))]!;
  return `<b>${d.t}</b><p>${d.d}</p>`;
}

export function exerciseHtml(id: string): string {
  const e = exerciseById(id);
  if (!e) return '<div class="pad"><p>Exercițiul nu există.</p></div>';
  const prev = lastSets(id, '9999-12-31');
  const best = prev ? Math.max(...prev.map((s) => e1rm(s.kg, s.reps, s.rpe))) : 0;
  const subs = EXERCISES.filter((x) => x.pattern === e.pattern && x.id !== e.id).slice(0, 4);
  return `${hero(e.equipment.includes('machine') ? 'machine' : e.equipment.includes('cable') ? 'cable' : 'dumbbell', MUSCLES.filter((m) => (e.targets[m] ?? 0) > 0).map((m) => MUSCLE_NAMES[m]).join(' · '), e.name)}
  <div class="pad">
    <section class="card rise"><h2>Lista de verificare</h2><ol class="checks">${e.cues.map((c, i) => `<li style="--i:${i}">${esc(c)}</li>`).join('')}</ol>
      ${e.focus ? `<p class="focus">${esc(e.focus)}</p>` : ''}
      <p class="hint">Inspiri la coborâre, expiri la urcare. Coborârea controlată, 1–3 secunde; aceeași amplitudine la orice greutate.</p></section>
    ${best ? `<section class="card rise"><h2>1RM estimat: ${n1(best)} kg</h2><div class="pct">${PCT_TABLE.map(([pct, reps]) => `<div><b>${pct}%</b><span>${n1(Math.round((best * pct) / 100 / 2.5) * 2.5)} kg</span><small>${reps} rep.</small></div>`).join('')}</div>
      <p class="hint">Din ultima sesiune notată. Procentele sunt pentru exercițiile mari; la izolare contează repetările și RPE-ul.</p></section>` : ''}
    ${subs.length ? `<section class="card rise"><h2>Același tipar</h2><ul class="lib">${subs.map((x) => `<li><a href="#/ex/${x.id}"><b>${esc(x.name)}</b><small>${esc(x.cues[0] ?? '')}</small></a></li>`).join('')}</ul></section>` : ''}
  </div>`;
}
