/* The questionnaire: one question group per screen, sliding sideways. The answers pick the book program, or build one
   while the book is locked, and set the cardio and the progress checks. */
import { EXERCISES, MUSCLE_NAMES, MUSCLES, type Equipment, type Muscle } from '../data/exercises.ts';
import { mondayOf } from '../logic/dates.ts';
import {
  blankProfile, CARDIO_NAMES, CARDIOS, defaultWeekdays, JOBS, PAINS, GOAL_NAMES, JOB_NAMES, PAIN_NAMES,
  type CardioKind, type Goal, type Job, type Level, type Pain, type Profile,
} from '../logic/profile.ts';
import { commit, DAY_SHORT, esc, go, heroPhoto, library, n1, parseNum, rungs, state, toast, today, words } from './core.ts';
import { cloudRestoreHtml } from './cloud.ts';
import { haptic, still } from './motion.ts';
import { runPilot } from './pilot.ts';

let step = 0;

const EQUIP: [Equipment, string][] = [['barbell', 'Bară olimpică și discuri'], ['db', 'Gantere'], ['cable', 'Scripeți'], ['machine', 'Aparate'], ['bench', 'Bancă reglabilă'], ['pullup', 'Bară de tracțiuni']];
const AVOID_IDS = ['back_squat', 'front_squat', 'bench', 'deadlift', 'ohp', 'dip', 'pull_up', 'chin_up', 'barbell_row', 'bulgarian', 'db_lunge', 'bb_lunge', 'good_morning', 'skull_crusher', 'nordic', 'ghr', 'hanging_leg_raise'];
const LEVELS: [Level, string, string][] = [
  ['beginner', 'Aproape la fiecare antrenament', 'Sub un an de sală serioasă. Progresezi de la o sesiune la alta.'],
  ['intermediate', 'De la o săptămână sau o lună la alta', 'Cam 2–5 ani de antrenament constant.'],
  ['advanced', 'În luni sau chiar ani', 'Peste 5 ani; fiecare kilogram vine greu.'],
];
const GOALS: [Goal, string][] = [
  ['fatloss', 'Antrenamentul rămâne greu, ca mușchiul să nu plece. Mai mult cardio ușor.'],
  ['muscle', 'Cele mai multe serii la 6–15 repetări, aproape de eșec.'],
  ['strength', 'Mai multe serii grele, la 1–5 repetări, pe exercițiile mari.'],
];

const p = (): Profile => state.profile ?? blankProfile();
const chk = (on: boolean) => (on ? 'checked' : '');
const chip = (name: string, value: string, label: string, on: boolean, type: 'checkbox' | 'radio' = 'checkbox') =>
  `<label class="chip"><input type="${type}" name="${name}" value="${esc(value)}" ${chk(on)}><span>${esc(label)}</span></label>`;
const card = (name: string, value: string, title: string, text: string, on: boolean) =>
  `<label class="opt"><input type="radio" name="${name}" value="${value}" ${chk(on)}><span><b>${esc(title)}</b><small>${esc(text)}</small></span></label>`;

function steps(): string[] {
  const d = p();
  return [
    `${heroPhoto('runner')}<div class="q-intro"><h2 aria-label="Construim programul tău">${words('Construim programul tău')}</h2>
      <p>Opt pagini scurte, cam două minute. Din răspunsuri ies zilele, exercițiile, seriile, efortul și pauzele, după cele zece trepte ale scării.</p>
      <p class="hint">Răspunsurile rămân pe telefon până legi tu aplicația de NUTRIX.</p>${cloudRestoreHtml()}</div>`,
    `<h2>Despre tine</h2>
      <label class="field">Cum să-ți spunem? Opțional<input name="name" value="${esc(d.name)}" autocomplete="off"></label>
      <label class="field">De ce te antrenezi? Opțional<input name="why" value="${esc(d.why)}" maxlength="140" autocomplete="off" placeholder="sănătate, încredere, un examen"></label>
      <div class="grid2"><label class="field">Greutate, kg<input name="weightKg" type="text" inputmode="decimal" value="${n1(d.weightKg)}"></label>
      <label class="field">Ore de somn<input name="sleepH" type="text" inputmode="decimal" value="${n1(d.sleepH)}"></label></div>
      <p class="hint">Greutatea contează la Pull-Up, Dip și la aparatul asistat: acolo ridici și corpul. Somnul spune cât volum poți recupera.</p>`,
    `<h2>Cât de repede mai crești în forță?</h2><p class="hint">Cartea definește nivelul după ritmul progresului, nu după ani.</p>
      ${LEVELS.map(([v, t, x]) => card('level', v, t, x, d.level === v)).join('')}`,
    `<h2>Ce urmărești acum?</h2>${GOALS.map(([v, x]) => card('goal', v, GOAL_NAMES[v], x, d.goal === v)).join('')}`,
    `<h2>Săptămâna ta</h2><span class="label">Câte zile de sală?</span><div class="seg">${[2, 3, 4, 5, 6].map((n) => chip('days', String(n), String(n), d.days === n, 'radio')).join('')}</div>
      <span class="label">În ce zile? Dacă alegi alt număr decât mai sus, le punem noi.</span>
      <div class="seg days">${DAY_SHORT.map((x, i) => chip('weekdays', String(i), x, d.weekdays.includes(i))).join('')}</div>
      <span class="label">Cât durează o sesiune?</span><div class="seg">${[45, 60, 75, 90].map((n) => chip('minutes', String(n), `${n} min`, d.minutes === n, 'radio')).join('')}</div>
      <p class="hint">La 45 de minute, volumul se înjumătățește: varianta eficientă în timp a cărții.</p>`,
    `<h2>Ce ai la dispoziție?</h2><div class="chips">${EQUIP.map(([v, l]) => chip('equipment', v, l, d.equipment.includes(v))).join('')}</div>
      <label class="field">Cea mai grea ganteră, kg<input name="dbMax" type="text" inputmode="decimal" value="${n1(d.dbMax)}"></label>`,
    `<h2>Limitări</h2>
      <label class="toggle"><input type="checkbox" name="kneeSensitive" ${chk(d.kneeSensitive)}><span><b>Genunchi sensibili</b><small>Fără sărituri, Lunge și Bulgarian Split Squat.</small></span></label>
      <label class="toggle"><input type="checkbox" name="noAxial" ${chk(d.noAxial)}><span><b>Fără bară pe spate</b><small>Fără Barbell Squat, Hack Squat sau Good Morning.</small></span></label>
      <span class="label">Te doare ceva?</span><div class="chips">${PAINS.map((k) => chip('pain', k, PAIN_NAMES[k], d.pain.includes(k))).join('')}</div>
      <span class="label">Exerciții pe care nu le vrei</span><div class="chips">${AVOID_IDS.map((id) => chip('avoid', id, EXERCISES.find((e) => e.id === id)?.name ?? id, d.avoid.includes(id))).join('')}</div>`,
    `<h2>Puncte slabe</h2><p class="hint">Cel mult două. Vin primele între exercițiile de izolare și, de la intermediar, primesc cu 20–30% mai mult volum.</p>
      <div class="chips">${MUSCLES.map((m) => chip('weak', m, MUSCLE_NAMES[m], d.weak.includes(m))).join('')}</div>`,
    `<h2>Cardio și viața de zi cu zi</h2><span class="label">Ce cardio îți place?</span>
      <div class="chips">${CARDIOS.map((k) => chip('cardio', k, CARDIO_NAMES[k], d.cardio.includes(k))).join('')}</div>
      <span class="label">Cum arată o zi obișnuită?</span>${JOBS.map((k) => card('job', k, JOB_NAMES[k], '', d.job === k)).join('')}
      <p class="hint">Cardio-ul se așază singur pe zile: mai mult la birou, mai puțin dacă ești deja pe picioare.</p>`,
    `${heroPhoto('turf')}<div class="q-intro"><h2>Gata de urcat</h2><p>${library.pack ? 'Aleg din cele 20 de programe ale cărții pe cel care se potrivește răspunsurilor tale' : 'Construiesc programul din răspunsurile tale'}, îl așez pe zile și de aici îl conduc singur. Poți reface chestionarul oricând din Setări; jurnalul rămâne.</p>
      <button type="submit" class="primary wide">Construiește programul</button></div>`,
  ];
}

const navHtml = (total: number) => `${step > 0 ? '<button type="button" class="ghost" data-q="back">Înapoi</button>' : ''}${step < total - 1 ? `<button type="button" class="primary" data-q="next">${step ? 'Continuă' : 'Începe'}</button>` : ''}`;

/** The pages with questions: the cover and the last one are not counted. */
const asks = (total: number) => total - 2;
const place = (total: number) => `${Math.min(Math.max(step, 1), asks(total))} din ${asks(total)}`;

export function quizHtml(): string {
  const list = steps();
  const total = list.length;
  return `<div class="quiz"><div class="q-top ${step ? '' : 'cover'}">${rungs(asks(total), step)}<span>${place(total)}</span></div>
    <form id="quiz" novalidate><div class="q-track" style="--step:${step}">${list.map((html, i) => `<section class="q-step ${i === 0 || i === total - 1 ? 'cover' : ''} ${i === step ? 'on' : ''}" ${i === step ? '' : 'inert'}>${html}</section>`).join('')}</div>
    <div class="q-nav">${navHtml(total)}</div></form></div>`;
}

const isLevel = (v: unknown): v is Level => v === 'beginner' || v === 'intermediate' || v === 'advanced';
const isGoal = (v: unknown): v is Goal => v === 'fatloss' || v === 'muscle' || v === 'strength';
const isJob = (v: unknown): v is Job => v === 'desk' || v === 'light' || v === 'standing' || v === 'physical';
const isEquip = (v: unknown): v is Equipment => EQUIP.some(([k]) => k === v);
const isPain = (v: unknown): v is Pain => PAINS.some((x) => x === v);
const isMuscle = (v: unknown): v is Muscle => MUSCLES.some((m) => m === v);
const isCardio = (v: unknown): v is CardioKind => CARDIOS.some((x) => x === v);

/** Reads the whole form: every step stays in the DOM, so nothing typed is lost when going back. */
function read(form: HTMLFormElement): Profile {
  const d = new FormData(form);
  const b = p();
  const all = (k: string) => d.getAll(k).map(String);
  const days = Math.min(6, Math.max(2, parseNum(d.get('days')) || b.days));
  const chosen = all('weekdays').map(Number).filter((x) => x >= 0 && x <= 6);
  const level = d.get('level'), goal = d.get('goal'), job = d.get('job');
  return {
    name: String(d.get('name') ?? '').trim().slice(0, 30), why: String(d.get('why') ?? '').trim().slice(0, 140),
    weightKg: parseNum(d.get('weightKg')) || b.weightKg,
    level: isLevel(level) ? level : b.level, goal: isGoal(goal) ? goal : b.goal,
    days, weekdays: chosen.length === days ? chosen.sort((x, y) => x - y) : defaultWeekdays(days),
    minutes: parseNum(d.get('minutes')) || b.minutes,
    equipment: all('equipment').filter(isEquip), dbMax: parseNum(d.get('dbMax')) || b.dbMax,
    kneeSensitive: d.get('kneeSensitive') === 'on', noAxial: d.get('noAxial') === 'on',
    pain: all('pain').filter(isPain), avoid: all('avoid'), weak: all('weak').filter(isMuscle).slice(0, 2),
    cardio: all('cardio').filter(isCardio), sleepH: parseNum(d.get('sleepH')) || b.sleepH, job: isJob(job) ? job : b.job,
  };
}

function check(form: HTMLFormElement): string | null {
  const x = read(form);
  if (step === 1 && (x.weightKg < 35 || x.weightKg > 300)) return 'Verifică greutatea.';
  if (step === 1 && (x.sleepH < 3 || x.sleepH > 14)) return 'Verifică orele de somn.';
  if (step === 5 && !x.equipment.length) return 'Alege cel puțin un tip de echipament.';
  if (step === 5 && x.equipment.includes('db') && (x.dbMax < 2 || x.dbMax > 80)) return 'Verifică cea mai grea ganteră: între 2 și 80 kg.';
  return null;
}

function moveTo(form: HTMLFormElement, next: number): void {
  const track = form.querySelector<HTMLElement>('.q-track');
  const list = form.querySelectorAll<HTMLElement>('.q-step');
  step = Math.max(0, Math.min(list.length - 1, next));
  track?.style.setProperty('--step', String(step));
  list.forEach((el, i) => { el.classList.toggle('on', i === step); el.inert = i !== step; });
  // what the last step complained about is behind now
  document.getElementById('toast')?.classList.remove('on');
  const top = document.querySelector<HTMLElement>('.q-top span'), nav = form.querySelector<HTMLElement>('.q-nav');
  if (top) top.textContent = place(list.length);
  top?.parentElement?.classList.toggle('cover', step === 0);
  document.querySelectorAll('.q-top .rungs b').forEach((b, i) => b.classList.toggle('on', i < step));
  if (nav) nav.innerHTML = navHtml(list.length);
  haptic();
}

export function quizBind(): void {
  const form = document.querySelector<HTMLFormElement>('#quiz');
  if (!form) return;
  const next = () => {
    const bad = check(form);
    if (bad) { toast(bad); return; }
    moveTo(form, step + 1);
  };
  form.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!(t instanceof Element)) return;
    const q = t.closest<HTMLElement>('[data-q]')?.dataset['q'];
    if (q === 'back') moveTo(form, step - 1);
    if (q === 'next') next();
  });
  form.addEventListener('change', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLInputElement) || t.name !== 'weak' || form.querySelectorAll('input[name="weak"]:checked').length <= 2) return;
    t.checked = false;
    toast('Cel mult două puncte slabe: scoate întâi unul.');
  });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    // the keyboard's return key submits the form from any step
    if (step < form.querySelectorAll('.q-step').length - 1) { next(); return; }
    const profile = read(form);
    const fresh = !state.profile;
    state.profile = profile;
    if (fresh || !state.start) state.start = mondayOf(today());
    step = 0;
    commit();
    runPilot();
    document.body.classList.add('building');
    window.setTimeout(() => { haptic('success'); go('home'); }, still() ? 50 : 2600);
  });
}

export const resetQuiz = () => { step = 0; };
