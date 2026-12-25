/* Tehnică: the exercise library with its checklists (rung 1), the cues of rung 4, the 1RM calculator with its two tests
   (rung 7), and the pillar of the Pain-Free Performance bonus chapters: the four-step bracing sequence and the tension
   dimmer. */
import { EXERCISES, exerciseById, isLowerAbs, MUSCLE_NAMES, MUSCLES, type Exercise, type Pattern } from '../data/exercises.ts';
import { usable } from '../logic/generator.ts';
import { bestE1rm, e1rm, historyOf, maxTests, PCT_TABLE, type TestStep } from '../logic/progress.ts';
import { many } from '../logic/words.ts';
import { techniqueSection } from './advanced.ts';
import { bookChecklist, chapterLink } from './book.ts';
import { CHEVRON, count, esc, hero, n1, parseNum, program, rungs, state } from './core.ts';
import { haptic, still, watch } from './motion.ts';

const GROUPS: [string, Pattern[]][] = [
  ['Squat', ['squat', 'kneeExt']], ['Hip Hinge', ['hinge', 'hipExt', 'kneeFlex', 'abduction']], ['Push', ['hPush', 'vPush', 'chestIso']],
  ['Pull', ['hPull', 'vPull', 'latIso']], ['Shoulders', ['sideDelt', 'rearDelt', 'traps']], ['Arms', ['biceps', 'triceps', 'tricepsOH']], ['Calves & Abs', ['calf', 'abs']],
];

const PILLAR = [
  { t: 'Umerii', d: 'Strângi pieptul și dorsalii în același timp și închizi pumnii. Umărul se așază centrat în articulație.' },
  { t: 'Șoldurile', d: 'Strângi fesierii și adductorii. „Înșurubezi” tălpile în sol: degetul mare apasă, arcul se ridică, genunchii ies ușor în afară.' },
  { t: 'Respirația', d: 'O inspirație completă pe nas, în 360°: burta, coastele și spatele se umflă deodată.' },
  { t: 'Încordarea', d: 'Ții aerul și strângi trunchiul din toate părțile, ca și cum ai apropia sternul de bazin. Câteva secunde, apoi expiri și te relaxezi.' },
];

const DIMMER = [
  { t: 'Liber', part: '0%', on: 0, d: 'Întinderi, mobilitate, yoga: fără greutate te îndoi și te răsucești fără griji.' },
  { t: 'Fără greutate', part: '10–20%', on: 2, d: 'Cât să ții trunchiul stabil. Dacă ești odihnit și fără dureri, ajunge și când ridici ceva ușor de jos.' },
  { t: 'Greutate medie', part: '20–50%', on: 5, d: 'Seriile de încălzire și greutățile moderate. La fel în treburile zilnice, când ești înțepenit sau obosit.' },
  { t: 'Greutate mare', part: '50–80%', on: 8, d: 'Seriile grele. După o durere sau o accidentare, de la 50% în sus și la mișcările de zi cu zi.' },
  { t: 'Efort maxim', part: '100%', on: 10, d: 'O singură repetare cât poți de greu: tot pilonul strâns, ca să protejezi coloana.' },
];

const load = (best: number, pct: number) => n1(Math.round((best * pct) / 100 / 2.5) * 2.5);

/** Table 10.1 in kilograms: the most reps possible at each weight, and the reps to train with. */
const pctTable = (best: number) => `<figure class="tbl"><div class="scroll"><table><thead><tr><th>Din maxim</th><th>Greutate</th><th>Cel mult</th><th>De lucru, RPE 7–9</th></tr></thead><tbody>${PCT_TABLE.map(([pct, most, work]) => `<tr><td>${pct}%</td><td>${load(best, pct)} kg</td><td>${most} rep.</td><td>${work === '—' ? work : `${work} rep.`}</td></tr>`).join('')}</tbody></table></div></figure>`;

export function maxText(kg: number, reps: number, rpe: number | null): string {
  if (kg > 600 || reps > 30) return '<p class="hint">Verifică numerele: greutatea în kg și cel mult 30 de repetări.</p>';
  const best = e1rm(kg, reps, rpe);
  if (!best) return '<p class="hint">Scrie greutatea și repetările.</p>';
  const tests = maxTests(best);
  const steps = (list: TestStep[]) => `<ol class="test">${list.map((s, i) => `<li class="${i === list.length - 1 ? 'work' : ''}"><b>${n1(s.kg)} kg</b><span>× ${s.reps}</span></li>`).join('')}</ol>`;
  return `<p class="max" data-in><b>${count(best, best % 1 ? 1 : 0)}</b> kg, maximul estimat</p>${reps > 6 ? '<p class="hint">Peste 6 repetări estimarea e mai slabă. Repetă calculul cu o serie de 3–6.</p>' : ''}${pctTable(best)}
    <details class="fold"><summary><span class="txt"><b>Testul AMRAP</b><small>Cât mai multe repetări cu 90%, apoi treci rezultatul aici</small></span>${CHEVRON}</summary>${steps(tests.amrap)}</details>
    <details class="fold"><summary><span class="txt"><b>Maximul adevărat</b><small>Doar pentru avansați; te oprești la RPE 9,5</small></span>${CHEVRON}</summary>${steps(tests.single)}</details>
    <p class="hint">3–5 minute de pauză între seriile de încălzire ale testului. La Bench Press, mereu cu cineva lângă tine; la Squat, cu siguranțele puse.</p>`;
}

export function maxSubmit(form: HTMLFormElement): boolean {
  if (form.dataset['form'] !== 'rm') return false;
  const d = new FormData(form), out = document.getElementById('rm-out');
  const rpe = parseNum(d.get('rpe'));
  if (out) {
    out.innerHTML = maxText(parseNum(d.get('kg')), Math.round(parseNum(d.get('reps'))), rpe > 0 ? rpe : null);
    watch(out);
  }
  return true;
}

export function techniqueHtml(): string {
  const p = state.profile;
  const mine = new Set(program()?.sessions.flatMap((s) => s.exercises.map((x) => x.exerciseId)) ?? []);
  const groups = GROUPS.map(([name, pats]) => {
    const list = EXERCISES.filter((e) => pats.includes(e.pattern)), own = list.filter((e) => mine.has(e.id)).length;
    const about = (e: Exercise) => (mine.has(e.id) ? 'În programul tău' : p && !usable(e, p) ? 'Nu se potrivește limitărilor tale' : musclesOf(e, 0.75));
    return `<details class="fold"><summary><span class="txt"><b>${name}</b><small>${many(list.length, 'exercițiu', 'exerciții')}${own ? `, ${own} în programul tău` : ''}</small></span>${CHEVRON}</summary>
      ${list.map((e) => `<a href="#/ex/${e.id}" class="item ${p && !usable(e, p) ? 'off' : ''} ${mine.has(e.id) ? 'mine' : ''}"><span class="txt"><b>${esc(e.name)}</b><small>${esc(about(e))}</small></span></a>`).join('')}</details>`;
  }).join('');
  return `${hero('balance', 'Tehnică', 'Coborâre controlată, amplitudine completă, același standard la fiecare repetare.')}
  <div class="pad">
    <section class="sect" data-in><h2>Pilonul, înainte de fiecare serie grea</h2><p class="hint">Umerii, șoldurile și trunchiul lucrează ca o singură unitate: „încordează ce vrei să protejezi”.</p>
      <ol class="pillar">${PILLAR.map((x, i) => `<li data-step="${i}"><b>${x.t}</b><p>${x.d}</p></li>`).join('')}</ol>
      <button class="primary wide" data-pillar>Fă secvența acum</button></section>
    <section class="sect" data-in><h2>Cât de tare strângi</h2><p class="hint">Depinde de greutate, viteză, oboseală și de istoricul tău de durere. Mută cursorul.</p>
      <div class="dim-out" id="dim-out">${dimmerText(3)}</div>
      <input type="range" min="0" max="4" step="1" value="3" class="slider" style="--at:.75" data-dimmer aria-label="Nivel de tensiune"></section>
    <section class="sect" data-in><h2>Calculator de maxim</h2><p class="hint">Dintr-o serie grea recentă, de 3–6 repetări. Are rost la Squat, Bench Press, Deadlift și Overhead Press, mai ales pentru forță.</p>
      <form class="inline rm" data-form="rm"><input name="kg" inputmode="decimal" placeholder="kg" aria-label="Greutatea seriei" autocomplete="off"><input name="reps" inputmode="numeric" placeholder="rep." aria-label="Repetări" autocomplete="off"><select name="rpe" aria-label="RPE"><option value="">RPE</option>${[7, 7.5, 8, 8.5, 9, 9.5, 10].map((r) => `<option value="${r}">${n1(r)}</option>`).join('')}</select><button class="primary small">Calculează</button></form>
      <div id="rm-out"></div></section>
    <section class="sect" data-in><h2>Biblioteca</h2>${groups}</section>
    <section class="sect" data-in><h2>Zona neutră</h2><p>Neutru nu înseamnă o singură poziție, ci o zonă. Ea se îngustează cu greutatea, viteza, oboseala, durerea și lipsa de experiență. Pornești îngust și o lărgești treptat; accidentările apar mai ales în coborârile scăpate de sub control.</p>
      <p class="hint">Calitate înainte de cantitate, feedback continuu, aceeași rigoare la fiecare repetare. Înveți în trei faze: lent și cu greșeli, apoi rafinat cu indicații, apoi pe pilot automat.</p></section>
    ${chapterLink(4, 'Tehnica și listele pentru 77 de exerciții')}
  </div>`;
}

const musclesOf = (e: Exercise, from = 0.01) => MUSCLES.filter((m) => (e.targets[m] ?? 0) >= from).map((m) => MUSCLE_NAMES[m]).join(', ');

export function dimmerText(level: number): string {
  const x = DIMMER[level];
  return x ? `<div class="row"><b>${x.t}</b><span>${x.part}</span></div>${rungs(10, x.on)}<p>${x.d}</p>` : '';
}

/** The four steps at the pace they are done under the bar: shoulders, hips, a full breath, the brace. */
const PACE = [0, 2200, 4400, 7400, 11000];
let steps: number[] = [];
export function runPillar(button: HTMLElement): void {
  const list = [...document.querySelectorAll<HTMLElement>('.pillar li')];
  // started before leaving the screen, it is over for the one drawn since
  const running = steps.length > 0 && button.textContent === 'Oprește';
  steps.forEach((t) => window.clearTimeout(t));
  steps = [];
  list.forEach((li) => li.classList.remove('lit', 'past'));
  if (running) { button.textContent = 'Fă secvența acum'; return; }
  button.textContent = 'Oprește';
  if (!still()) document.querySelector('.pillar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  PACE.forEach((at, i) => steps.push(window.setTimeout(() => {
    list.forEach((li, j) => { li.classList.toggle('lit', j === i); li.classList.toggle('past', j < i); });
    haptic(i === PACE.length - 1 ? 'success' : 'light');
    if (i === PACE.length - 1) { steps = []; button.textContent = 'Încă o dată'; }
  }, at)));
}

const LEGS: Pattern[] = ['squat', 'kneeExt', 'hinge', 'hipExt', 'kneeFlex', 'abduction', 'calf'], PULL: Pattern[] = ['hPull', 'vPull', 'latIso', 'traps', 'biceps'], PUSH: Pattern[] = ['hPush', 'vPush', 'chestIso', 'triceps', 'tricepsOH'];
const photoOf = (e: Exercise) => (LEGS.includes(e.pattern) ? 'road' : PULL.includes(e.pattern) ? 'plate' : PUSH.includes(e.pattern) ? 'balance' : 'gloves');

export function exerciseHtml(id: string): string {
  const e = exerciseById(id);
  if (!e) return '<div class="pad gone"><h1>Exercițiul acesta nu există.</h1><a class="primary wide" href="#/technique">Înapoi la Tehnică</a></div>';
  // with the body in the load, shares of the maximum say nothing about the plates
  const last = e.body || e.assisted ? undefined : historyOf(e, Object.values(state.logs), 0).at(-1);
  const best = last ? bestE1rm(last.sets) : 0;
  const subs = EXERCISES.filter((x) => x.pattern === e.pattern && x.id !== e.id).sort((a, b) => (isLowerAbs(e) ? Number(isLowerAbs(b)) - Number(isLowerAbs(a)) : 0)).slice(0, 4);
  const tempo = `${e.focus ? `<p class="focus">${esc(e.focus)}</p>` : ''}<p class="hint">${e.timed ? 'Respiri scurt, fără să pierzi tensiunea din trunchi.' : 'Inspiri la coborâre, expiri la urcare. Coborârea controlată, 1–3 secunde; aceeași amplitudine la orice greutate.'}</p>`;
  return `${hero(photoOf(e), e.name, esc(musclesOf(e)))}
  <div class="pad">
    ${bookChecklist(e.id, tempo) || `<section class="sect" data-in><h2>Lista de verificare</h2><ol class="checks">${e.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>${tempo}</section>`}
    ${techniqueSection(e)}
    ${best ? `<section class="sect" data-in><h2>Cu cât lucrezi</h2><p class="hint">Din ultima ta sesiune: maximul estimat e ${n1(best)} kg. Procentele sunt pentru exercițiile mari; la izolare contează repetările și RPE-ul.</p>${pctTable(best)}</section>` : ''}
    ${subs.length ? `<section class="sect" data-in><h2>Același tipar</h2>${subs.map((x) => `<a class="item" href="#/ex/${x.id}"><span class="txt"><b>${esc(x.name)}</b><small>${esc(x.cues[0] ?? '')}</small></span></a>`).join('')}</section>` : ''}
  </div>`;
}
