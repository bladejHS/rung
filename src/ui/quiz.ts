/* The questionnaire: one question group per screen, sliding sideways. The answers build the program (generator.ts),
   the progress checks and the nutrition numbers. */
import { EXERCISES, MUSCLE_NAMES, MUSCLES, type Equipment, type Muscle } from '../data/exercises.ts';
import { mondayOf } from '../logic/body.ts';
import {
  blankProfile, CARDIO_NAMES, CARDIOS, defaultWeekdays, JOBS, PAINS, GOAL_NAMES, JOB_NAMES, PAIN_NAMES,
  type CardioKind, type Goal, type Job, type Level, type Pain, type Profile, type Sex,
} from '../logic/profile.ts';
import { commit, DAY_SHORT, esc, go, parseNum, state, today } from './core.ts';

let step = 0;

const EQUIP: [Equipment, string][] = [['barbell', 'Bară olimpică și discuri'], ['db', 'Gantere'], ['cable', 'Scripeți'], ['machine', 'Aparate'], ['bench', 'Bancă reglabilă'], ['pullup', 'Bară de tracțiuni']];
const AVOID_IDS = ['back_squat', 'front_squat', 'bench', 'deadlift', 'ohp', 'dip', 'pull_up', 'chin_up', 'barbell_row', 'bulgarian', 'db_lunge', 'bb_lunge', 'good_morning', 'skull_crusher', 'nordic', 'ghr', 'hanging_leg_raise'];
const LEVELS: [Level, string, string][] = [
  ['beginner', 'Aproape la fiecare antrenament', 'Sub un an de sală serioasă. Progresezi de la o sesiune la alta.'],
  ['intermediate', 'De la o săptămână sau o lună la alta', 'Cam 2–5 ani de antrenament constant.'],
  ['advanced', 'În luni sau chiar ani', 'Peste 5 ani; fiecare kilogram vine greu.'],
];
const GOALS: [Goal, string][] = [
  ['fatloss', 'Pierzi grăsime și păstrezi tot mușchiul. Deficit de 10–20%.'],
  ['recomp', 'Slăbești și construiești în același timp, în jurul menținerii.'],
  ['muscle', 'Construiești mușchi cu un surplus mic, controlat.'],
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
    `<div class="q-intro"><span class="kicker">Chestionar · 2 minute</span><h2>Construim programul tău</h2>
      <p>Răspunsurile tale aleg împărțirea săptămânii, exercițiile, seriile, repetările, efortul și pauzele, după cele zece trepte ale scării. Totul rămâne pe telefon.</p>
      <label class="field">Cum să-ți spunem? (opțional)<input name="name" value="${esc(d.name)}" autocomplete="off"></label>
      <label class="field">De ce te antrenezi? (opțional)<input name="why" value="${esc(d.why)}" maxlength="140" autocomplete="off" placeholder="sănătate, încredere, un examen"></label></div>`,
    `<h2>Corpul tău</h2><div class="seg">${chip('sex', 'm', 'Bărbat', d.sex === 'm', 'radio')}${chip('sex', 'f', 'Femeie', d.sex === 'f', 'radio')}</div>
      <div class="grid2"><label class="field">Vârstă<input name="age" type="number" inputmode="numeric" min="14" max="90" value="${d.age}"></label>
      <label class="field">Înălțime, cm<input name="heightCm" type="number" inputmode="numeric" min="130" max="230" value="${d.heightCm}"></label>
      <label class="field">Greutate, kg<input name="weightKg" type="text" inputmode="decimal" value="${d.weightKg}"></label>
      <label class="field">Grăsime, % (estimare)<input name="bf" type="text" inputmode="decimal" value="${d.bf ?? ''}" placeholder="nu știu"></label></div>
      <label class="field">Greutatea țintă, kg (opțional)<input name="goalKg" type="text" inputmode="decimal" value="${d.goalKg ?? ''}" placeholder="—"></label>
      <p class="hint">Cu grăsime corporală mare, proteina se calculează pe greutatea țintă, nu pe cântar.</p>`,
    `<h2>Cât de repede mai crești în forță?</h2><p class="hint">Cartea definește nivelul după ritmul progresului, nu după ani.</p>
      ${LEVELS.map(([v, t, x]) => card('level', v, t, x, d.level === v)).join('')}`,
    `<h2>Ce urmărești acum?</h2>${GOALS.map(([v, x]) => card('goal', v, GOAL_NAMES[v], x, d.goal === v)).join('')}`,
    `<h2>Săptămâna ta</h2><span class="label">Câte zile de sală?</span><div class="seg">${[2, 3, 4, 5, 6].map((n) => chip('days', String(n), String(n), d.days === n, 'radio')).join('')}</div>
      <span class="label">În ce zile? <small>(alegi exact câte zile ai ales mai sus; altfel le punem noi)</small></span>
      <div class="seg days">${DAY_SHORT.map((x, i) => chip('weekdays', String(i), x, d.weekdays.includes(i))).join('')}</div>
      <span class="label">Cât durează o sesiune?</span><div class="seg">${[45, 60, 75, 90].map((n) => chip('minutes', String(n), `${n} min`, d.minutes === n, 'radio')).join('')}</div>
      <p class="hint">La 45 de minute, volumul se înjumătățește: varianta eficientă în timp a cărții.</p>`,
    `<h2>Ce ai la dispoziție?</h2><div class="chips">${EQUIP.map(([v, l]) => chip('equipment', v, l, d.equipment.includes(v))).join('')}</div>
      <label class="field">Cea mai grea ganteră, kg<input name="dbMax" type="number" inputmode="numeric" min="2" max="80" value="${d.dbMax}"></label>`,
    `<h2>Limitări</h2>
      <label class="toggle"><input type="checkbox" name="kneeSensitive" ${chk(d.kneeSensitive)}><span><b>Genunchi sensibili</b><small>Fără sărituri, fandări și genuflexiuni bulgărești.</small></span></label>
      <label class="toggle"><input type="checkbox" name="noAxial" ${chk(d.noAxial)}><span><b>Fără bară pe spate</b><small>Fără genuflexiuni cu bara, hack squat sau good morning.</small></span></label>
      <span class="label">Te doare ceva?</span><div class="chips">${PAINS.map((k) => chip('pain', k, PAIN_NAMES[k], d.pain.includes(k))).join('')}</div>
      <span class="label">Exerciții pe care nu le vrei</span><div class="chips">${AVOID_IDS.map((id) => chip('avoid', id, EXERCISES.find((e) => e.id === id)?.name ?? id, d.avoid.includes(id))).join('')}</div>`,
    `<h2>Puncte slabe</h2><p class="hint">Cel mult două. Vin primele între exercițiile de izolare și, de la intermediar, primesc cu 20–30% mai mult volum.</p>
      <div class="chips">${MUSCLES.map((m) => chip('weak', m, MUSCLE_NAMES[m], d.weak.includes(m))).join('')}</div>`,
    `<h2>Cardio și viața de zi cu zi</h2><span class="label">Ce cardio îți place?</span>
      <div class="chips">${CARDIOS.map((k) => chip('cardio', k, CARDIO_NAMES[k], d.cardio.includes(k))).join('')}</div>
      <span class="label">Cum arată o zi obișnuită?</span>${JOBS.map((k) => card('job', k, JOB_NAMES[k], '', d.job === k)).join('')}
      <label class="toggle"><input type="checkbox" name="slow" ${chk(d.slow)}><span><b>Metabolism lent</b><small>Pornesc de la capătul de jos al multiplicatorului; cântarul corectează apoi.</small></span></label>
      <label class="field">Câte ore dormi, de obicei?<input name="sleepH" type="text" inputmode="decimal" value="${d.sleepH}"></label>`,
    `<div class="q-intro"><span class="kicker">Gata</span><h2>Construim scara</h2><p>Programul începe lunea aceasta. Poți reface chestionarul oricând din Setări; jurnalul rămâne.</p>
      <button type="submit" class="primary wide">Construiește programul</button></div>`,
  ];
}

export function quizHtml(): string {
  const list = steps();
  const total = list.length;
  return `<div class="quiz"><div class="q-top"><span>${step + 1} / ${total}</span><div class="q-bar"><i style="width:${((step + 1) / total) * 100}%"></i></div></div>
    <form id="quiz" novalidate><div class="q-track" style="--step:${step}">${list.map((html, i) => `<section class="q-step ${i === step ? 'on' : ''}" aria-hidden="${i !== step}">${html}</section>`).join('')}</div>
    <div class="q-nav">${step > 0 ? '<button type="button" class="ghost" data-q="back">Înapoi</button>' : '<span></span>'}${step < total - 1 ? '<button type="button" class="primary" data-q="next">Continuă</button>' : ''}</div></form></div>`;
}

const isSex = (v: unknown): v is Sex => v === 'm' || v === 'f';
const isLevel = (v: unknown): v is Level => v === 'beginner' || v === 'intermediate' || v === 'advanced';
const isGoal = (v: unknown): v is Goal => v === 'fatloss' || v === 'recomp' || v === 'muscle' || v === 'strength';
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
  const bf = parseNum(d.get('bf')), goalKg = parseNum(d.get('goalKg'));
  const sex = d.get('sex'), level = d.get('level'), goal = d.get('goal'), job = d.get('job');
  return {
    name: String(d.get('name') ?? '').trim().slice(0, 30), why: String(d.get('why') ?? '').trim().slice(0, 140),
    sex: isSex(sex) ? sex : b.sex, age: parseNum(d.get('age')) || b.age, heightCm: parseNum(d.get('heightCm')) || b.heightCm,
    weightKg: parseNum(d.get('weightKg')) || b.weightKg, bf: bf >= 4 && bf <= 60 ? bf : null,
    level: isLevel(level) ? level : b.level, goal: isGoal(goal) ? goal : b.goal,
    days, weekdays: chosen.length === days ? chosen.sort((x, y) => x - y) : defaultWeekdays(days),
    minutes: parseNum(d.get('minutes')) || b.minutes,
    equipment: all('equipment').filter(isEquip), dbMax: parseNum(d.get('dbMax')) || b.dbMax,
    kneeSensitive: d.get('kneeSensitive') === 'on', noAxial: d.get('noAxial') === 'on',
    pain: all('pain').filter(isPain), avoid: all('avoid'), weak: all('weak').filter(isMuscle).slice(0, 2),
    cardio: all('cardio').filter(isCardio), sleepH: parseNum(d.get('sleepH')) || b.sleepH, job: isJob(job) ? job : b.job, slow: d.get('slow') === 'on',
    goalKg: goalKg > 30 && goalKg < 300 ? goalKg : null,
  };
}

function check(form: HTMLFormElement): string | null {
  const x = read(form);
  if (step === 1 && (x.weightKg < 35 || x.weightKg > 300 || x.heightCm < 130 || x.age < 14)) return 'Verifică vârsta, înălțimea și greutatea.';
  if (step === 5 && !x.equipment.length) return 'Alege cel puțin un tip de echipament.';
  return null;
}

function moveTo(form: HTMLFormElement, next: number): void {
  const track = form.querySelector<HTMLElement>('.q-track');
  const list = form.querySelectorAll<HTMLElement>('.q-step');
  step = Math.max(0, Math.min(list.length - 1, next));
  track?.style.setProperty('--step', String(step));
  list.forEach((el, i) => { el.classList.toggle('on', i === step); el.setAttribute('aria-hidden', String(i !== step)); });
  const top = document.querySelector<HTMLElement>('.q-top span');
  if (top) top.textContent = `${step + 1} / ${list.length}`;
  const bar = document.querySelector<HTMLElement>('.q-bar i');
  if (bar) bar.style.width = `${((step + 1) / list.length) * 100}%`;
  const nav = form.querySelector<HTMLElement>('.q-nav');
  if (nav) nav.innerHTML = `${step > 0 ? '<button type="button" class="ghost" data-q="back">Înapoi</button>' : '<span></span>'}${step < list.length - 1 ? '<button type="button" class="primary" data-q="next">Continuă</button>' : ''}`;
  scrollTo({ top: 0 });
}

export function quizBind(onToast: (t: string) => void): void {
  const form = document.querySelector<HTMLFormElement>('#quiz');
  if (!form) return;
  form.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!(t instanceof HTMLElement)) return;
    const q = t.closest<HTMLElement>('[data-q]')?.dataset['q'];
    if (q === 'back') moveTo(form, step - 1);
    if (q === 'next') {
      const bad = check(form);
      if (bad) { onToast(bad); return; }
      moveTo(form, step + 1);
    }
  });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const profile = read(form);
    const fresh = !state.profile;
    state.profile = profile;
    if (fresh || !state.start) state.start = mondayOf(today());
    if (!state.weights[today()]) state.weights[today()] = profile.weightKg;
    step = 0;
    commit();
    document.body.classList.add('building');
    window.setTimeout(() => { document.body.classList.remove('building'); go('home'); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 1900);
  });
}

export const resetQuiz = () => { step = 0; };
