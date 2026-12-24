/* Cardio, where a rung stands for five minutes. Its part of Program: the week's sessions as lanes that light up rung by
   rung, how the minutes climb through the block, and the rules in a few lines. Azi and the week use its rows and button. */
import { many, signsNow } from '../logic/autopilot.ts';
import { cardioRise, type CardioDay } from '../logic/cardio.ts';
import { weekdayOf } from '../logic/dates.ts';
import type { Program, WeekPlan } from '../logic/generator.ts';
import { CARDIO_NAMES, type Profile } from '../logic/profile.ts';
import type { DayPlan } from '../logic/week.ts';
import { chapterLink } from './book.ts';
import { commit, count, DAY_NAMES, esc, picture, render, situation, state, TICK, toast, today, weeksGone } from './core.ts';
import { haptic } from './motion.ts';

const steps = (minutes: number) => Math.max(1, Math.round(minutes / 5));
const minutesText = (n: number) => many(n, 'minut', 'minute');

export const cardioName = (c: CardioDay) => CARDIO_NAMES[c.kind];

export const cardioTick = (c: CardioDay) => `<button class="tick ${c.done ? 'on' : ''}" data-cardio="${c.done ? 0 : c.minutes}" aria-pressed="${c.done}" aria-label="${c.done ? 'Debifează cardio-ul' : 'Cardio făcut'}">${TICK}</button>`;

export const cardioButton = (c: CardioDay) => `<button class="${c.done ? 'ghost' : 'primary'} wide cta" data-cardio="${c.done ? 0 : c.minutes}" aria-pressed="${c.done}">${c.done ? 'Făcut. Atinge ca să debifezi' : 'Am făcut cardio-ul'}</button>`;

/** The minutes of a session in a row of rungs, lit one after another once it is done. */
export const minuteRungs = (c: CardioDay) => `<i class="rungs ride" aria-hidden="true">${Array.from({ length: steps(c.minutes) }, (_, i) => `<b class="${c.done ? 'on' : ''}" style="--i:${i}"></b>`).join('')}</i>`;

/** One session as a row: what, how long, and the tick on its own day. */
export function cardioRow(c: CardioDay, lifting: boolean): string {
  const text = c.done ? `Făcut, ${minutesText(c.minutes)}` : `${minutesText(c.minutes)}, ritm ușor${lifting ? ', după greutăți' : ''}`;
  return `<div class="item ride-row"><span class="txt"><b>${cardioName(c)}</b><small>${text}</small>${minuteRungs(c)}</span>${c.date === today() ? cardioTick(c) : c.done ? `<span class="end">${TICK}</span>` : ''}</div>`;
}

/** The sessions of the week as the lanes of one photo; a lane lights up from the ground when its session is done. */
function lanes(prog: Program, plan: DayPlan[], cardio: CardioDay[]): string {
  return `<div class="lanes" style="--n:${cardio.length}">${cardio.map((c, i) => {
    const lifted = prog.sessions.find((s) => s.id === plan.find((d) => d.date === c.date)?.id), n = steps(c.minutes), now = c.date === today();
    return `<figure class="lane ${c.done ? 'done' : ''} ${now ? 'now' : ''}" data-key="${c.date}" style="--i:${i}"><div class="ph">${picture('lanes')}<i class="bands">${Array.from({ length: n }, (_, k) => `<b style="--k:${n - 1 - k}"></b>`).join('')}</i><i class="line"></i></div>
      <figcaption><b>${now ? 'Azi' : DAY_NAMES[weekdayOf(c.date)]}${c.done ? TICK : ''}</b><span>${cardioName(c)}</span><small>${lifted ? `după ${esc(lifted.name.replace(/ (?=\d)/, '\u00a0'))}` : 'zi liberă'}</small></figcaption></figure>`;
  }).join('')}</div>`;
}

/** The minutes of a session week by week: a rung more each week, and down again in the lighter one. */
function rise(list: number[], week: number, gone: number): string {
  return `<div class="rise" role="img" aria-label="Minutele unei ședințe, săptămână cu săptămână: ${list.join(', ')}">${list.map((m, i) => `<div class="${i + 1 === week ? 'now' : i < gone ? 'past' : ''}"><b class="num">${m}</b><i>${Array.from({ length: steps(m) }, (_, k) => `<b style="--k:${k};--i:${i}"></b>`).join('')}</i><small class="num">${i + 1}</small></div>`).join('')}</div>`;
}

function rules(p: Profile, top: number): [string, string][] {
  const list: [string, string][] = [
    ['Ritm', 'Ușor și constant.'],
    ['Când', 'După greutăți sau în zilele libere. Înainte de sală, doar 5–10 minute de încălzire.'],
    ['Cât', `Cu cinci minute mai mult pe săptămână, până la ${top}.`],
    ['Intervale', 'La alegerea ta: cel mult 1–2 pe săptămână, sub 30 de minute.'],
    ['Oboseală', 'Când forța, energia sau cheful scad, aplicația taie întâi de aici.'],
  ];
  if (p.kneeSensitive) list.push(['Genunchi', 'Fără alergare și sărituri: se bat cap în cap cu genunchii și cu ziua de Legs.']);
  if (p.job === 'desk') list.push(['Birou', 'Cu un job la birou, cardio-ul aduce mai mult, așa că ai o ședință în plus.']);
  if (p.job === 'physical') list.push(['Muncă', 'Cu muncă fizică grea ajunge mai puțin cardio.']);
  return list;
}

export function cardioPart(prog: Program, plan: DayPlan[], cardio: CardioDay[], w: WeekPlan, p: Profile): string {
  const now = cardio.find((c) => c.date === today()), next = cardio.find((c) => !c.done), s = situation();
  const all = cardio.reduce((n, c) => n + c.minutes, 0), done = cardio.filter((c) => c.done).reduce((n, c) => n + c.minutes, 0);
  const same = cardio.every((c) => c.minutes === cardio[0]?.minutes);
  const plainly = cardioRise(p.goal, prog.blockWeeks), list = plainly.map((m, i) => (i + 1 === w.week && next ? next.minutes : m));
  const made = Object.entries(state.cardio).filter(([date, m]) => m > 0 && date >= (s?.block ?? today()) && date <= today());
  const tired = !w.deload && s != null && signsNow(s).length > 0;
  return `<section class="sect" data-in><h2>${cardio.length === 1 ? 'O ședință' : `${cardio.length} ședințe`}${same ? ` de ${minutesText(all / Math.max(1, cardio.length))}` : ''}</h2>
      <p class="hint">${next ? `<b class="so">${count(done)}</b> din ${minutesText(all)} făcute săptămâna asta` : 'Toate făcute. Gata pentru săptămâna asta.'}</p>
      ${lanes(prog, plan, cardio)}
      ${now ? cardioButton(now) : next ? `<button class="ghost wide" data-cardio="${next.minutes}">Am făcut cardio azi</button>` : ''}
      ${tired ? '<p class="warn">Ai un semn de oboseală: săptămâna asta ai o ședință mai puțin, iar minutele coboară la 30.</p>' : ''}</section>
    <section class="sect" data-in><h2>Cum cresc minutele</h2><p class="hint">O treaptă înseamnă cinci minute. Urci una pe săptămână, iar în descărcare cobori înapoi la 30.</p>
      ${rise(list, w.week, weeksGone())}
      ${made.length ? `<p class="hint">În blocul acesta: ${many(made.length, 'ședință', 'ședințe')}, ${minutesText(made.reduce((n, [, m]) => n + m, 0))}.</p>` : ''}</section>
    <section class="sect" data-in><h2>Cum se face</h2><dl class="terms">${rules(p, Math.max(...plainly)).map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></section>
    ${chapterLink(14, 'Cât, când și ce fel de cardio')}`;
}

export function markCardio(minutes: number): void {
  if (minutes > 0) state.cardio[today()] = minutes;
  else delete state.cardio[today()];
  commit(); haptic(minutes > 0 ? 'success' : 'light'); toast(minutes > 0 ? 'Cardio făcut.' : 'Cardio debifat.'); render();
}
