/* The twenty programs of chapter 15: the list with its filters, each program with its printed tables, and following one. */
import { TECHNIQUES } from '../data/techniques.ts';
import type { BookDay, BookProgram, BookRow } from '../logic/book.ts';
import { follow, many } from '../logic/autopilot.ts';
import { bookWeekdays, choices, dayName, goalName, isShort, levelName, programByNumber, recommend, show, slotOf, splitName, TECH } from '../logic/bookprogram.ts';
import { lockHtml, onward } from './book.ts';
import { CHEVRON, commit, DAY_SHORT, esc, go, hero, library, render, state, toast, today } from './core.ts';
import { haptic } from './motion.ts';
import { effort } from './program.ts';

/** The technique of a row: its name in the app, and as printed. */
function techOf(r: BookRow): { ro: string; en: string } | null {
  const t = TECH[r.tech];
  return t ? { ro: TECHNIQUES[t].name.toLowerCase(), en: t === 'lengthened' ? 'Lengthened Partials (Extended Set)' : TECHNIQUES[t].en } : null;
}

const filter = { days: 0, level: '', short: '' };

const locked = () => `${hero('boxer', 'Programele din carte')}<div class="pad">${lockHtml('Programele sunt încuiate pe acest telefon')}</div>`;

function fits(b: BookProgram): boolean {
  if (filter.days && b.days.length !== filter.days) return false;
  if (filter.short && isShort(b) !== (filter.short === 'da')) return false;
  return !filter.level || b.level === 'All levels' || (filter.level === 'beginner' ? b.level === 'Beginner' : b.level !== 'Beginner');
}

const chip = (key: string, value: string, label: string, on: boolean) => `<button class="fchip ${on ? 'on' : ''}" data-bf="${key}:${value}" aria-pressed="${on}">${label}</button>`;

function programCard(b: BookProgram, tag: string): string {
  return `<a class="chap ${tag === 'activ' ? 'read' : ''}" data-key="${b.n}" data-carry href="#/bp/${b.n}"><span class="num">${b.n}</span><span class="txt"><b>${esc(splitName(b))}</b><small>${levelName(b)}, ${show(b.time)} min</small></span>${tag ? `<span class="tag">${tag === 'activ' ? 'Al tău' : 'Potrivit'}</span>` : ''}</a>`;
}

export function programsHtml(): string {
  const pack = library.pack, p = state.profile;
  if (!pack || !p) return locked();
  const best = recommend(p);
  const first = programByNumber(pack, best[0] ?? 0);
  const active = state.book?.n;
  const list = pack.programs.filter(fits);
  return `${hero('boxer', 'Programele din carte', 'Toate cele 20, cu fiecare rând din tabel: serii, repetări, RPE, pauze și înlocuiri.')}
  <div class="pad">
    ${first ? `${onward(`#/bp/${first.n}`, 'barbell', state.auto.program ? 'Ales după răspunsurile tale' : 'Potrivit cu răspunsurile tale', `Programul ${first.n}: ${splitName(first)}`)}<p class="hint" data-in>${p.days} zile, ${levelName(first).toLowerCase()}, ${show(first.time)} de minute${best[1] ? `. Alternativa e programul ${best[1]}` : ''}.</p>` : ''}
    <section class="sect" data-in data-key="filters"><h2>Toate programele</h2><div class="seg" role="group" aria-label="Zile pe săptămână">${chip('days', '0', 'Toate', !filter.days)}${[2, 3, 4, 5, 6].map((n) => chip('days', String(n), `${n}`, filter.days === n)).join('')}</div>
      <div class="chips">${chip('level', 'beginner', 'Începător', filter.level === 'beginner')}${chip('level', 'more', 'Intermediar și avansat', filter.level === 'more')}${chip('short', 'da', '45–60 min', filter.short === 'da')}${chip('short', 'nu', '60–90 min', filter.short === 'nu')}</div>
      <p class="hint">${filter.days ? `${filter.days} zile pe săptămână: ` : ''}${list.length === 1 ? 'un program' : many(list.length, 'program', 'programe')}</p>
      ${list.map((b) => programCard(b, b.n === active ? 'activ' : best.includes(b.n) ? 'potrivit' : '')).join('') || '<p class="aside">Niciun program cu filtrele acestea. Scoate unul.</p>'}</section></div>`;
}

export function setFilter(value: string): void {
  const [key, v = ''] = value.split(':');
  if (key === 'days') filter.days = Number(v);
  if (key === 'level') filter.level = filter.level === v ? '' : v;
  if (key === 'short') filter.short = filter.short === v ? '' : v;
  haptic();
  render();
}

function printedTable(d: BookDay): string {
  const head = ['Exercise', 'Last Set Intensity Technique', 'Warm-Up Sets', 'Working Sets', 'Reps', 'Early Set RPE', 'Last Set RPE', 'Rest', 'Substitution Option 1', 'Substitution Option 2', 'Time Estimate'];
  const row = (r: BookRow) => [r.ss ? `Superset ${r.ss}: ${r.en}` : r.en, techOf(r)?.en ?? '', r.wu, String(r.ws), r.reps, r.early, r.last, r.rest, r.printed ?? r.s1, r.s2, r.time ? `${r.time} min` : '']
    .map((x) => `<td>${esc(show(x))}</td>`).join('');
  return `<details class="fold orig"><summary><b>Tabelul original, în engleză</b>${CHEVRON}</summary><div class="tbl"><div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${d.rows.map((r) => `<tr>${row(r)}</tr>`).join('')}</tbody></table></div></div></details>`;
}

function dayHtml(b: BookProgram, d: BookDay, i: number): string {
  const { name, focus } = dayName(d);
  const p = state.profile;
  const mine = p ? choices(d, p, (j) => (state.book?.n === b.n ? state.swaps[slotOf(b.n, i, j)] : undefined)) : [];
  const rows = d.rows.map((r, j) => {
    const m = mine[j];
    return `<li class="brow ${r.ss ? 'ss' : ''}"><a href="#/ex/${r.id}"><b>${esc(r.en)}</b>${r.ss ? `<small>Superset ${r.ss}</small>` : ''}</a>
      <span class="rx"><b>${r.ws} × ${show(r.reps)}</b><span>${effort(show(r.early), show(r.last), r.ws)}</span><span>pauză ${show(r.rest)}</span></span>
      <p class="hint">Încălzire: ${show(r.wu)} ${r.wu === '1' ? 'serie' : 'serii'}. Înlocuiri: ${esc(r.s1)} sau ${esc(r.s2)}.${r.tech ? ` Pe ultima serie: ${esc(techOf(r)?.ro ?? r.tech)}.` : ''}</p>
      ${r.printed ? `<p class="hint">În carte, la prima înlocuire e tipărit „${esc(r.printed)}”, o greșeală de tipar: grupa de mușchi e alta.</p>` : ''}
      ${m?.skip ? `<p class="mine">La tine: ${esc(m.swapped)}</p>` : m?.swapped ? `<p class="mine">La tine: ${esc(m.e.name)} (${esc(m.swapped)})</p>` : ''}</li>`;
  }).join('');
  const rest = d.rest === '0' ? '' : `<p class="restday" data-in>${d.rest === '1' ? 'O zi de pauză' : `${show(d.rest)} zile de pauză`}</p>`;
  return `<details class="plate plan" data-in ${i === 0 ? 'open' : ''}><summary><span class="num">${i + 1}</span><span class="txt"><b>${esc(name)}</b><small>${focus ? `${esc(focus)}, ` : ''}${show(d.time)} min, ${d.rows.length}\u00a0exerciții</small></span>${CHEVRON}</summary>
    <ol class="brows">${rows}</ol>${printedTable(d)}</details>${rest}`;
}

export function bookProgramHtml(arg: string): string {
  const pack = library.pack;
  if (!pack) return locked();
  const b = programByNumber(pack, Number(arg));
  if (!b) return '<div class="pad gone"><h1>Programul acesta nu există.</h1><a class="primary wide" href="#/books">Înapoi la programe</a></div>';
  const active = state.book?.n === b.n;
  return `${hero('barbell', splitName(b), `${levelName(b)}, ${goalName(b).toLowerCase()}, ${show(b.time)} de minute`, `Programul ${b.n} din carte`)}
  <div class="pad">
    ${active ? `<p class="aside" data-in>Acesta e programul tău, ales de ${state.auto.program ? 'aplicație după răspunsurile din chestionar' : 'tine'}.</p><div class="btns" data-in><a class="primary" href="#/program">Vezi săptămâna</a>${state.auto.program ? '' : '<button class="ghost" data-letpick>Lasă aplicația să aleagă</button>'}</div>`
      : `<button class="primary wide" data-in data-follow="${b.n}">Urmează programul</button>${state.auto.program ? '<p class="hint" data-in>Aplicația a ales alt program, după răspunsurile tale. Dacă îl pornești pe acesta, rămâi pe el până îi dai voie să aleagă din nou.</p>' : ''}`}
    <details class="fold" data-in><summary><b>Cum se citește</b>${CHEVRON}</summary><ul class="bpoints">
      <li>RPE spune cât de greu e: la 8 mai ai două repetări în tine, la 10 niciuna. Primul număr e pentru toate seriile în afară de ultima.</li>
      <li>Tehnica scrisă la un exercițiu se face doar pe ultima serie. Pașii sunt în fișa exercițiului și la <a class="link" href="#/rung/advanced">treapta 9</a>.</li>
      <li>La un superset alternezi exercițiile cu același număr, cu pauza din tabel.</li>
      <li>Înainte de fiecare zi: 5 minute de cardio ușor și întinderi dinamice.</li>
      <li>Progresul: în fiecare săptămână adaugi o repetare sau puțină greutate, în intervalul scris.</li></ul></details>
    <section class="sect plans"><h2 data-in>${b.days.length} zile</h2>${b.days.map((d, i) => dayHtml(b, d, i)).join('')}</section></div>`;
}

export function followSheet(arg: string): string {
  const b = library.pack ? programByNumber(library.pack, Number(arg)) : null;
  if (!b) return '';
  const n = b.days.length;
  const days = state.profile?.weekdays.length === n ? state.profile.weekdays : bookWeekdays(b.days);
  return `<div class="sheet-in"><h2>Programul ${b.n}: ${esc(splitName(b))}</h2><p class="hint">Alege cele ${n} zile de sală. Ziua 1 cade în prima dintre ele.${n === 6 ? ' Lasă o zi liberă.' : ''}</p>
    <form data-form="follow" data-n="${b.n}"><div class="seg days">${DAY_SHORT.map((d, i) => `<label class="chip"><input type="checkbox" name="day" value="${i}" ${days.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
      <button class="primary wide">Urmează programul</button></form>
    <p class="hint">Pornește de luni, săptămâna aceasta. Jurnalul și greutățile rămân.</p><button class="ghost wide" data-close>Renunță</button></div>`;
}

export function submitFollow(form: HTMLFormElement): void {
  const b = library.pack ? programByNumber(library.pack, Number(form.dataset['n'])) : null;
  if (!b) return;
  const days = new FormData(form).getAll('day').map(Number).filter((d) => d >= 0 && d <= 6).sort((x, y) => x - y);
  if (days.length !== b.days.length) { toast(`Alege exact ${b.days.length} zile.`); return; }
  follow(state, { n: b.n, weekdays: days }, today());
  state.auto.program = false;
  commit();
  toast(`Urmezi programul ${b.n} din carte.`);
  go('program');
}
