/* Tehnică: the exercise library with its checklists (rung 1), the cues of rung 4, the 1RM calculator with its two tests
   (rung 7), and the pillar of the Pain-Free Performance bonus chapters: the four-step bracing sequence and the tension
   dimmer. */
import { EXERCISES, exerciseById, MUSCLE_NAMES, MUSCLES, type Pattern } from '../data/exercises.ts';
import { usable } from '../logic/generator.ts';
import { bestE1rm, e1rm, historyOf, maxTests, PCT_TABLE, type TestStep } from '../logic/progress.ts';
import { bookChecklist, chapterLink } from './book.ts';
import { esc, hero, n1, parseNum, program, state } from './core.ts';

const GROUPS: [string, Pattern[]][] = [
  ['Genuflexiune', ['squat', 'kneeExt']], ['Balans din șold', ['hinge', 'hipExt', 'kneeFlex', 'abduction']], ['Împins', ['hPush', 'vPush', 'chestIso']],
  ['Tras', ['hPull', 'vPull', 'latIso']], ['Umeri', ['sideDelt', 'rearDelt', 'traps']], ['Brațe', ['biceps', 'triceps', 'tricepsOH']], ['Gambe și abdomen', ['calf', 'abs']],
];

const PILLAR = [
  { t: 'Umerii', d: 'Strângi pieptul și dorsalii în același timp și închizi pumnii. Umărul se așază centrat în articulație.' },
  { t: 'Șoldurile', d: 'Strângi fesierii și adductorii. „Înșurubezi” tălpile în sol: degetul mare apasă, arcul se ridică, genunchii ies ușor în afară.' },
  { t: 'Respirația', d: 'O inspirație completă pe nas, în 360°: burta, coastele și spatele se umflă deodată.' },
  { t: 'Încordarea', d: 'Ții aerul și strângi trunchiul din toate părțile, ca și cum ai apropia sternul de bazin. Câteva secunde, apoi expiri și te relaxezi.' },
];

const DIMMER = [
  { t: 'Liber', part: '0%', d: 'Întinderi, mobilitate, yoga: fără greutate te îndoi și te răsucești fără griji.' },
  { t: 'Fără greutate', part: '10–20%', d: 'Cât să ții trunchiul stabil. Dacă ești odihnit și fără dureri, ajunge și când ridici ceva ușor de jos.' },
  { t: 'Greutate medie', part: '20–50%', d: 'Seriile de încălzire și greutățile moderate. La fel în treburile zilnice, când ești înțepenit sau obosit.' },
  { t: 'Greutate mare', part: '50–80%', d: 'Seriile grele. După o durere sau o accidentare, de la 50% în sus și la mișcările de zi cu zi.' },
  { t: 'Efort maxim', part: '100%', d: 'O singură repetare cât poți de greu: tot pilonul strâns, ca să protejezi coloana.' },
];

const load = (best: number, pct: number) => n1(Math.round((best * pct) / 100 / 2.5) * 2.5);

/** Table 10.1 in kilograms: the most reps possible at each weight, and the reps to train with. */
const pctTable = (best: number) => `<figure class="tbl"><div class="scroll"><table><thead><tr><th>% din maxim</th><th>Greutate</th><th>Cel mult</th><th>De lucru, RPE 7–9</th></tr></thead><tbody>${PCT_TABLE.map(([pct, most, work]) => `<tr><td>${pct}%</td><td>${load(best, pct)} kg</td><td>${most} rep.</td><td>${work === '—' ? work : `${work} rep.`}</td></tr>`).join('')}</tbody></table></div></figure>`;

export function maxText(kg: number, reps: number, rpe: number | null): string {
  const best = e1rm(kg, reps, rpe);
  if (!best) return '<p class="hint">Scrie greutatea și repetările.</p>';
  const tests = maxTests(best);
  const steps = (list: TestStep[]) => `<ol class="test">${list.map((s, i) => `<li class="${i === list.length - 1 ? 'work' : ''}"><b>${n1(s.kg)} kg</b><span>× ${s.reps}</span></li>`).join('')}</ol>`;
  return `<p class="max"><b>${n1(best)} kg</b> maxim estimat</p>${reps > 6 ? '<p class="hint">Peste 6 repetări estimarea e mai slabă. Repetă calculul cu o serie de 3–6.</p>' : ''}${pctTable(best)}
    <details class="bx"><summary><b>Testul AMRAP</b><small>cât mai multe repetări cu 90%, apoi treci rezultatul aici</small></summary>${steps(tests.amrap)}</details>
    <details class="bx"><summary><b>Maximul adevărat</b><small>doar pentru avansați; te oprești la RPE 9,5</small></summary>${steps(tests.single)}</details>
    <p class="hint">3–5 minute de pauză între seriile de încălzire ale testului. La împins, mereu cu cineva lângă tine; la genuflexiuni, cu siguranțele puse.</p>`;
}

export function maxSubmit(form: HTMLFormElement): boolean {
  if (form.dataset['form'] !== 'rm') return false;
  const d = new FormData(form), out = document.getElementById('rm-out');
  const rpe = parseNum(d.get('rpe'));
  if (out) out.innerHTML = maxText(parseNum(d.get('kg')), Math.round(parseNum(d.get('reps'))), rpe > 0 ? rpe : null);
  return true;
}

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
    <section class="card rise"><h2>Pilonul: patru pași înainte de fiecare serie grea</h2><p class="hint">Umerii, șoldurile și trunchiul lucrează ca o singură unitate: „încordează ce vrei să protejezi”. Atinge pașii pe rând.</p>
      <div class="pillar">${PILLAR.map((x, i) => `<button class="pstep" data-pillar="${i}" style="--i:${i}"><span>${i + 1}</span><b>${x.t}</b><small>${x.d}</small></button>`).join('')}</div></section>
    <section class="card rise"><h2>Variatorul de tensiune</h2><p class="hint">Cât de mult strângi depinde de greutate, viteză, oboseală și de istoricul tău de durere.</p>
      <input type="range" min="0" max="4" step="1" value="3" class="dimmer" data-dimmer aria-label="Nivel de tensiune">
      <div class="dim-out" id="dim-out">${dimmerText(3)}</div></section>
    <section class="card rise"><h2>Zona neutră</h2><p>Neutru nu înseamnă o singură poziție, ci o zonă. Ea se îngustează cu greutatea, viteza, oboseala, durerea și lipsa de experiență. Pornești îngust și o lărgești treptat; accidentările apar mai ales în coborârile scăpate de sub control.</p>
      <p class="hint">Mentalitatea de stăpânire: calitate înainte de cantitate, feedback continuu, aceeași rigoare la fiecare repetare. Înveți în trei faze: lent și cu greșeli, apoi rafinat cu indicații, apoi pe pilot automat.</p></section>
    <section class="card rise"><h2>Calculator de maxim (1RM)</h2><p class="hint">Dintr-o serie grea recentă, de 3–6 repetări. Are rost la genuflexiuni, împins la bancă, îndreptări și presă, mai ales pentru forță.</p>
      <form class="inline rm" data-form="rm"><input name="kg" inputmode="decimal" placeholder="kg" aria-label="Greutatea seriei"><input name="reps" inputmode="numeric" placeholder="rep." aria-label="Repetări"><select name="rpe" aria-label="RPE"><option value="">RPE</option>${[7, 7.5, 8, 8.5, 9, 9.5, 10].map((r) => `<option value="${r}">${n1(r)}</option>`).join('')}</select><button class="primary small">Calculează</button></form>
      <div id="rm-out"></div></section>
    ${chapterLink(4, 'Tehnica și listele pentru 77 de exerciții')}
    ${groups}
  </div>`;
}

export function dimmerText(level: number): string {
  const x = DIMMER[level];
  return x ? `<b>${x.t} · ${x.part}</b><p>${x.d}</p>` : '';
}

export function exerciseHtml(id: string): string {
  const e = exerciseById(id);
  if (!e) return '<div class="pad"><p>Exercițiul nu există.</p></div>';
  // with the body in the load, shares of the maximum say nothing about the plates
  const last = e.body || e.assisted ? undefined : historyOf(e, Object.values(state.logs), 0).at(-1);
  const best = last ? bestE1rm(last.sets) : 0;
  const subs = EXERCISES.filter((x) => x.pattern === e.pattern && x.id !== e.id).slice(0, 4);
  const tempo = `${e.focus ? `<p class="focus">${esc(e.focus)}</p>` : ''}<p class="hint">${e.timed ? 'Respiri scurt, fără să pierzi tensiunea din trunchi.' : 'Inspiri la coborâre, expiri la urcare. Coborârea controlată, 1–3 secunde; aceeași amplitudine la orice greutate.'}</p>`;
  return `${hero(e.equipment.includes('machine') ? 'machine' : e.equipment.includes('cable') ? 'cable' : 'dumbbell', MUSCLES.filter((m) => (e.targets[m] ?? 0) > 0).map((m) => MUSCLE_NAMES[m]).join(' · '), e.name)}
  <div class="pad">
    ${bookChecklist(e.id, tempo) || `<section class="card rise"><h2>Lista de verificare</h2><ol class="checks">${e.cues.map((c, i) => `<li style="--i:${i}">${esc(c)}</li>`).join('')}</ol>${tempo}</section>`}
    ${best ? `<section class="card rise"><h2>1RM estimat: ${n1(best)} kg</h2><div class="pct">${PCT_TABLE.map(([pct, reps]) => `<div><b>${pct}%</b><span>${load(best, pct)} kg</span><small>${reps} rep.</small></div>`).join('')}</div>
      <p class="hint">Din ultima sesiune notată. Procentele sunt pentru exercițiile mari; la izolare contează repetările și RPE-ul.</p></section>` : ''}
    ${subs.length ? `<section class="card rise"><h2>Același tipar</h2><ul class="lib">${subs.map((x) => `<li><a href="#/ex/${x.id}"><b>${esc(x.name)}</b><small>${esc(x.cues[0] ?? '')}</small></a></li>`).join('')}</ul></section>` : ''}
  </div>`;
}
