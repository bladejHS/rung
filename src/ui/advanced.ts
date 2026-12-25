/* Rung 9 on the screen: a set drawn rep by rep, the steps of a technique on a given exercise, the section of the exercise's
   page with its one-tap choice, the block under the last set of the session, and the eight techniques on the rung's page. */
import { exerciseById, type Exercise, type Technique } from '../data/exercises.ts';
import { DROP, dropText, stepsOf, TECHNIQUE_LIST, TECHNIQUES, whyNone } from '../data/techniques.ts';
import type { PlannedExercise } from '../logic/generator.ts';
import { chosenFor, dropTo, NONE } from '../logic/techniques.ts';
import { CHEVRON, commit, esc, kilos, program, render, state, toast } from './core.ts';
import { haptic } from './motion.ts';

/** Reps in a row: how each one looks, how many come before a breath, and what to write under them. */
interface Reps { bar: string; runs: number[]; says: string; add: boolean }
const set = (says = 'seria ta', n = 8): Reps => ({ bar: 'full', runs: [n], says, add: false });
const add = (bar: string, runs: number[], says: string): Reps => ({ bar, runs, says, add: true });

const PICTURES: Record<Technique, Reps[]> = {
  lengthened: [set(), add('half', [5], '4–5 jumătăți')],
  drop: [set(), add('thin', [4], '3–5, mai ușor')],
  myo: [set('până la eșec', 7), add('full', [4, 4, 2], 'câte 4, la 3–4 secunde')],
  forced: [set(), add('help', [3], 'cu ajutor')],
  cheat: [set('curate'), add('lean', [3], 'cu elan')],
  stretch: [set(), add('hold', [1], 'ții 10–20 de secunde')],
  between: [set('o serie', 6), add('hold', [1], '20–30 de secunde'), set('următoarea', 6)],
  slow: [add('slow', [6], 'urci normal, cobori în 3–4 secunde')],
};

/** A set as its reps, in the order they are done: each as tall as the weight travels, thinner when it is lighter. What the
 *  technique adds is lit. */
function picture(t: Technique): string {
  let k = 0;
  const run = (n: number) => `<i>${Array.from({ length: n }, () => `<b style="--k:${k++}"></b>`).join('')}</i>`;
  return `<div class="setpic" role="img" aria-label="${esc(TECHNIQUES[t].line)}">${PICTURES[t].map((r) => `<span class="${r.add ? 'add' : ''}" data-bar="${r.bar}"><span>${r.runs.map(run).join('')}</span><small>${esc(r.says)}</small></span>`).join('')}</div>`;
}

/** The lighter weight of a dropset for a working weight, as its step says it. */
export function dropNow(e: Exercise, kg: number): string {
  const to = dropTo(e, kg, state.profile?.weightKg ?? 0);
  return dropText(e, to == null ? '' : kilos(to));
}

const steps = (t: Technique, e: Exercise, kg: number) => `<ol class="checks">${stepsOf(t, e).map((s) => `<li>${esc(s).replace(DROP, `<b data-drop>${dropNow(e, kg)}</b>`)}</li>`).join('')}</ol>`;

/** What the last set was done with last time, kg; 0 when it was never logged. */
function lastKg(e: Exercise): number {
  const sets = Object.values(state.logs).filter((l) => !l.light).sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((l) => [l.entries.find((x) => x.exerciseId === e.id)?.sets.filter((s) => s.reps > 0).at(-1)]);
  return sets.find((s) => s)?.kg ?? 0;
}

/** Under the sets of an exercise: what the last one gets, step by step, with the weight of the day. */
export function beyondHtml(x: PlannedExercise, e: Exercise, kg: number): string {
  if (!x.technique) return '';
  return `<section class="beyond"><h3>Pe ultima serie, ${esc(TECHNIQUES[x.technique].name.toLowerCase())}</h3>${picture(x.technique)}${steps(x.technique, e, kg)}
    <p class="hint">Notezi doar repetările dinainte de tehnică și bifezi seria după ea. Așa se vede corect dacă ai progresat.</p></section>`;
}

/** The names that suit an exercise, for the fold with its cues. */
export const suitsHtml = (e: Exercise) => (e.techniques.length ? `<p class="hint">Tehnici avansate potrivite aici: ${esc(e.techniques.map((t) => TECHNIQUES[t].name.toLowerCase()).join(', '))}. Pașii sunt în fișa exercițiului.</p>` : '');

const listed = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} și ${names.at(-1) ?? ''}` : names[0] ?? '');

/** Where a planned exercise stands: what its last set gets, on which days, and who decided. */
function standing(e: Exercise, days: { name: string; technique: Technique | null }[]): string {
  const on = days.filter((d) => d.technique), chosen = chosenFor(e, state.techniques), t = on[0]?.technique;
  // a generated block eases in: its first week has none either
  const skipped = program()?.book ? 'În descărcare o sari.' : 'În prima săptămână a blocului și în descărcare o sari.';
  if (!days.length) return 'Nu e în programul tău de acum. Dacă ajunge acolo, pașii sunt aceiași.';
  if (chosen === null) return 'Ai scos tehnica de aici: ultima serie rămâne simplă.';
  if (t) return `${chosen ? 'Ales de tine' : 'În programul tău'}: ${TECHNIQUES[t].name.toLowerCase()} pe ultima serie${days.length > 1 ? `, la ${listed([...new Set(on.map((d) => d.name))])}` : ''}. ${skipped}`;
  return state.profile?.level === 'beginner' ? 'Cartea le lasă pentru după primul an sau doi. Dacă vrei să încerci una din când în când, o pui de aici pe ultima serie.'
    : 'Programul nu pune niciuna aici. Dacă exercițiul stă pe loc, alegi tu una pentru ultima serie.';
}

/** The techniques that suit an exercise, on its page. */
export function techniqueSection(e: Exercise): string {
  const title = '<h2>Tehnici avansate</h2>';
  if (!e.techniques.length) return `<section class="sect" data-in>${title}<p class="hint">${esc(whyNone(e))}</p></section>`;
  const days = program()?.sessions.flatMap((s) => s.exercises.filter((x) => x.exerciseId === e.id).map((x) => ({ name: s.name, technique: x.technique }))) ?? [];
  const open = days.find((d) => d.technique)?.technique ?? e.techniques[0], kg = lastKg(e);
  const buttons = (t: Technique) => {
    if (!days.length || !TECHNIQUES[t].last) return '';
    const on = days.filter((d) => d.technique === t).length;
    return `<div class="btns">${on < days.length ? `<button class="primary small" data-tech="${e.id}|${t}">${on ? 'Pune-o în toate zilele' : 'Pune-o pe ultima serie'}</button>` : ''}${on ? `<button class="ghost small" data-tech="${e.id}|${NONE}">Scoate-o din program</button>` : ''}</div>`;
  };
  const fold = (t: Technique) => `<details class="fold way" data-key="${t}" ${t === open ? 'open' : ''}><summary><span class="txt"><b>${esc(TECHNIQUES[t].name)}</b><small>${esc(TECHNIQUES[t].line)}</small></span>${days.some((d) => d.technique === t) ? '<span class="tag">Al tău</span>' : ''}${CHEVRON}</summary>
    <div>${picture(t)}${steps(t, e, kg)}<p class="hint">${esc(TECHNIQUES[t].why)}</p>${buttons(t)}</div></details>`;
  return `<section class="sect" data-in data-key="techniques">${title}<p class="hint">${esc(standing(e, days))}</p>${e.techniques.map(fold).join('')}
    ${state.techniques[e.id] ? `<button class="link" data-tech="${e.id}|">Revino la ce era în program</button>` : '<a class="link" href="#/rung/advanced">Toate tehnicile, la treapta 9</a>'}</section>`;
}

export function pickTechnique(value: string): void {
  const [id = '', choice = ''] = value.split('|'), e = exerciseById(id);
  if (!e) return;
  if (choice) state.techniques[id] = choice;
  else delete state.techniques[id];
  commit();
  haptic();
  const t = chosenFor(e, state.techniques);
  toast(t ? `${TECHNIQUES[t].name} pe ultima serie la ${e.name}.` : t === null ? `Ultima serie la ${e.name} rămâne simplă.` : 'Ai revenit la ce era în program.');
  render();
}

/** What each technique is shown on when the program has nothing for it. */
const EXAMPLE: Record<Technique, string> = { lengthened: 'seated_curl', drop: 'leg_ext', myo: 'cable_fly', forced: 'leg_press', cheat: 'db_curl', stretch: 'machine_press', between: 'pulldown', slow: 'leg_ext' };

/** The rung's own page: what the program holds, then all eight, each on an exercise of the program when one suits it. */
export function techniquesHtml(): string {
  const planned = program()?.sessions.flatMap((s) => s.exercises.map((x) => ({ s, x, e: exerciseById(x.exerciseId) }))) ?? [];
  const mine = planned.flatMap(({ s, x, e }) => (e && x.technique ? [`<a class="item" href="#/ex/${e.id}"><span class="txt"><b>${esc(e.name)}</b><small>${esc(s.name)}, ${esc(TECHNIQUES[x.technique].name.toLowerCase())}</small></span></a>`] : []));
  const fold = (t: Technique) => {
    const e = (planned.find((p) => p.x.technique === t) ?? planned.find((p) => p.e?.techniques.includes(t)))?.e ?? exerciseById(EXAMPLE[t]);
    return e ? `<details class="fold way" data-key="${t}"><summary><span class="txt"><b>${esc(TECHNIQUES[t].name)}</b><small>${esc(TECHNIQUES[t].line)}</small></span>${CHEVRON}</summary>
      <div>${picture(t)}<p class="hint">De exemplu, la <a class="link" href="#/ex/${e.id}">${esc(e.name)}</a>:</p>${steps(t, e, lastKg(e))}<p class="hint">${esc(TECHNIQUES[t].where)} ${esc(TECHNIQUES[t].why)} În carte: ${esc(TECHNIQUES[t].en)}.</p></div></details>` : '';
  };
  return `<section class="sect" data-in><h2>Cum se fac</h2>${TECHNIQUE_LIST.map(fold).join('')}</section>
    <section class="sect" data-in><h2>În programul tău</h2>${mine.join('') || `<p class="hint">${state.profile?.level === 'beginner' ? 'Niciuna, și e bine așa: la început progresezi fără ele.' : 'Niciuna deocamdată.'} Dacă vrei una, o pui din fișa exercițiului.</p>`}</section>`;
}
