/* Setări: the answers at a glance, redoing the questionnaire, the backup, a reset, and the sources. */
import { LEVEL_NAMES, GOAL_NAMES } from '../logic/profile.ts';
import { emptyState, parseState, type State } from '../logic/store.ts';
import { linkCode, setLinkCode } from '../logic/cloud.ts';
import { forgetBook, lockHtml } from './book.ts';
import { cloudHtml } from './cloud.ts';
import { commit, esc, go, hero, library, n1, parseNum, program, render, state, toast, today } from './core.ts';
import { pilot } from './pilot.ts';
import { resetQuiz } from './quiz.ts';

declare const __BUILD__: string;

export function settingsHtml(): string {
  const p = state.profile, prog = program();
  if (!p || !prog) return '';
  return `${hero('dumbbell', 'Setări', 'Datele tale', linkCode() ? 'Pe acest telefon, cu o copie în cloud sub codul tău.' : 'Totul stă pe acest telefon. Descarcă un backup din când în când.')}
  <div class="pad">
    <section class="card rise"><h2>Profilul</h2>
      <div class="line"><span>Nivel</span><b>${LEVEL_NAMES[p.level]}</b></div>
      <div class="line"><span>Obiectiv</span><b>${GOAL_NAMES[p.goal]}</b></div>
      <div class="line"><span>Program</span><b>${prog.book ? `${prog.book.n} din carte: ` : ''}${esc(prog.split.name)}</b></div>
      <div class="line"><span>Cine alege programul</span><b>${state.auto.program ? 'aplicația' : 'tu'}</b></div>
      <form class="inline kg" data-form="bodykg"><label for="bodykg">Greutatea corpului, kg</label><input id="bodykg" name="kg" inputmode="decimal" value="${n1(p.weightKg)}"><button class="ghost small">Păstrează</button></form>
      <p class="hint">Contează doar la exercițiile în care ridici și corpul: tracțiuni, flotări la paralele, aparatul asistat.</p>
      <button class="primary wide" data-redo>Refă chestionarul</button>
      <p class="hint">Jurnalul, greutățile și treptele parcurse rămân. Dacă răspunsurile cer alt program, trec singur pe el; altfel blocul continuă.</p></section>
    ${library.pack ? `<section class="card rise"><h2>Cartea</h2><p class="hint">Deschisă pe acest telefon: ${library.pack.chapters.length} capitole și ${library.pack.programs.length} de programe. Nu intră în backup.</p>
      <div class="btns"><a class="ghost" href="#/cartea">Capitolele</a><a class="ghost" href="#/books">Programele</a><button class="ghost" data-forget>Șterge cartea de aici</button></div></section>` : lockHtml('Cartea e încuiată pe acest telefon')}
    ${cloudHtml()}
    <section class="card rise"><h2>Backup</h2><p class="hint">${state.backedUp ? `Ultimul backup: ${esc(state.backedUp)}.` : 'Niciun backup până acum.'}</p>
      <div class="btns"><button class="primary" data-export>Descarcă backup</button><label class="ghost file">Încarcă backup<input type="file" id="imp" accept="application/json"></label></div></section>
    <section class="card rise"><h2>Pornire de la zero</h2><p class="hint">Șterge tot de pe acest telefon. ${linkCode() ? 'Copia din cloud rămâne sub codul de mai sus: notează-l dacă vrei datele înapoi.' : 'Descarcă întâi un backup.'}</p><button class="danger wide" data-reset>Șterge toate datele</button></section>
    <section class="card src rise"><h2>Surse</h2>
      <p>Principiile de antrenament, volumul, efortul, progresia, pauzele, periodizarea și cardio-ul: <i>The Muscle Ladder</i> (Jeff Nippard, 2024). Pilonul, secvența de încordare și variatorul de tensiune: capitolele bonus din <i>Pain-Free Performance</i> (John Rusin și Glen Cordoza, 2025). Partea publică e reformulată. Capitolele punct cu punct și cele 20 de programe copiate din tabele sunt publicate criptat, pentru uzul personal al celui care are cartea și codul.</p>
      <p>Fotografiile sunt generate cu inteligență artificială pentru această aplicație. Stilul vizual e inspirat din tendințele de design pentru aplicații de fitness de pe Pinterest.</p>
      <p>Aplicația nu înlocuiește un medic sau un antrenor. Durerea care nu trece cere un specialist.</p>
      <p class="hint">Versiunea ${esc(__BUILD__)}.</p></section>
  </div>`;
}

export function settingsAction(el: HTMLElement): boolean {
  const d = el.dataset;
  if (d['redo'] != null) { resetQuiz(); go('quiz'); return true; }
  if (d['export'] != null) {
    state.backedUp = today(); commit();
    const url = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `rung-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    // Safari reads the file after the click returns: revoking at once would leave it empty
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    render();
    return true;
  }
  if (d['forget'] != null) {
    if (d['armed'] !== '1') { d['armed'] = '1'; el.textContent = 'Apasă încă o dată'; return true; }
    forgetBook();
    return true;
  }
  if (d['reset'] != null) {
    if (el.dataset['armed'] !== '1') { el.dataset['armed'] = '1'; el.textContent = 'Apasă încă o dată ca să ștergi'; return true; }
    setLinkCode(null); replaceState(emptyState()); commit(); go('quiz');
    return true;
  }
  return false;
}

export function saveBodyKg(form: HTMLFormElement): void {
  const kg = parseNum(new FormData(form).get('kg'));
  if (!state.profile || kg < 35 || kg > 300) { toast('Greutate invalidă.'); return; }
  state.profile.weightKg = kg;
  commit(); toast('Păstrat.'); render();
}

function replaceState(next: State): void {
  Object.assign(state, next);
}

export async function importBackup(file: File): Promise<void> {
  try {
    replaceState(parseState(JSON.parse(await file.text())));
    commit(); toast('Backup încărcat.'); pilot(); go(state.profile ? 'home' : 'quiz');
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Fișier invalid.');
  }
}
