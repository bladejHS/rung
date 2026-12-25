/* Setări: the answers at a glance, redoing the questionnaire, the backup, a reset, and the sources. */
import { LEVEL_NAMES, GOAL_NAMES } from '../logic/profile.ts';
import { damagedSave, dropDamaged, emptyState, parseBackup, type State } from '../logic/store.ts';
import { linkCode, setLinkCode } from '../logic/cloud.ts';
import { forgetBook, lockHtml } from './book.ts';
import { cloudHtml } from './cloud.ts';
import { forgetDay } from './dayreview.ts';
import { commit, dateRo, esc, go, hero, library, n1, parseNum, program, render, state, toast, today } from './core.ts';
import { pilot } from './pilot.ts';
import { resetQuiz } from './quiz.ts';

declare const __BUILD__: string;

export function settingsHtml(): string {
  const p = state.profile, prog = program();
  if (!p || !prog) return '';
  const row = (name: string, value: string) => `<div class="item"><span class="txt">${name}</span><span class="end say"><b>${value}</b></span></div>`;
  return `${hero('rack', 'Setări', linkCode() ? 'Datele stau pe acest telefon, cu o copie în cloud sub codul tău.' : 'Totul stă pe acest telefon. Descarcă o copie de rezervă din când în când.')}
  <div class="pad">
    <section class="sect" data-in><h2>Profilul</h2>
      ${row('Nivel', LEVEL_NAMES[p.level])}${row('Obiectiv', GOAL_NAMES[p.goal])}${row('Program', `${prog.book ? `${prog.book.n} din carte, ` : ''}${esc(prog.split.name)}`)}${row('Cine alege programul', state.auto.program ? 'Aplicația' : 'Tu')}
      <form class="item kg" data-form="bodykg"><label class="txt" for="bodykg">Greutatea, kg</label><input id="bodykg" name="kg" inputmode="decimal" autocomplete="off" value="${n1(p.weightKg)}"><button class="ghost small">Păstrează</button></form>
      <p class="hint">Contează doar la exercițiile în care ridici și corpul: Pull-Up, Dip și aparatul asistat.</p>
      <button class="primary wide" data-redo>Refă chestionarul</button>
      <p class="hint">Jurnalul, greutățile și treptele citite rămân. Dacă răspunsurile cer alt program, trec singur pe el; altfel blocul continuă.</p></section>
    ${cloudHtml()}
    <section class="sect" data-in><h2>Copia de rezervă</h2><p class="hint">${state.backedUp ? `Ultima: ${esc(dateRo(state.backedUp))}.` : 'Nu ai făcut nicio copie până acum.'}</p>
      <div class="btns"><button class="primary" data-export>Descarcă</button><label class="ghost file">Încarcă una<input type="file" id="imp" accept="application/json"></label></div></section>
    ${damagedSave() ? '<section class="sect" data-in><h2>Un salvat deteriorat</h2><p class="hint">Datele de dinainte nu au putut fi citite, așa că le-am pus deoparte și aplicația a pornit de la zero. Dacă ai o copie de rezervă, încarc-o mai sus.</p><div class="btns"><button class="ghost" data-damaged="get">Descarcă salvatul</button><button class="ghost" data-damaged="drop">Șterge-l</button></div></section>' : ''}
    ${library.pack ? `<section class="sect" data-in><h2>Cartea</h2><p class="hint">Deschisă pe acest telefon: ${library.pack.chapters.length} capitole și ${library.pack.programs.length} de programe. Nu intră în copia de rezervă.</p>
      <div class="btns"><a class="ghost" href="#/cartea">Capitolele</a><a class="ghost" href="#/books">Programele</a></div><button class="link" data-forget>Șterge cartea de pe acest telefon</button></section>` : lockHtml('Cartea e încuiată pe acest telefon')}
    <section class="sect" data-in><h2>Animația de deschidere</h2><p class="hint">Se vede o dată pe zi, la prima deschidere, cu seriile, repetările, volumul și maximul din jurnalul tău. O atingere trece peste ea.</p><button class="ghost wide" data-film>Arată animația acum</button></section>
    <section class="sect" data-in><h2>Pornire de la zero</h2><p class="hint">Șterge de pe acest telefon jurnalul, somnul, răspunsurile și setările. Cartea deschisă rămâne. ${linkCode() ? 'Copia din cloud rămâne sub codul de mai sus: notează-l dacă vrei datele înapoi.' : 'Descarcă întâi o copie de rezervă.'}</p><button class="danger wide" data-reset>Șterge toate datele</button></section>
    <section class="sect src" data-in><h2>Surse</h2>
      <p>Principiile de antrenament, volumul, efortul, progresia, pauzele, periodizarea și cardio-ul: <i>The Muscle Ladder</i> (Jeff Nippard, 2024). Pilonul, secvența de încordare și variatorul de tensiune: capitolele bonus din <i>Pain-Free Performance</i> (John Rusin și Glen Cordoza, 2025). Partea publică e reformulată. Capitolele punct cu punct și cele 20 de programe copiate din tabele sunt publicate criptat, pentru uzul personal al celui care are cartea și codul.</p>
      <p>Fotografiile sunt alese de tine; drepturile rămân ale autorilor lor. Fontul e Archivo, de Omnibus-Type, sub licența SIL Open Font.</p>
      <p>Aplicația nu înlocuiește un medic sau un antrenor. Durerea care nu trece cere un specialist.</p>
      <p class="hint">Versiunea ${esc(__BUILD__)}</p></section>
  </div>`;
}

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  // Safari reads the file after the click returns: revoking at once would leave it empty
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function settingsAction(el: HTMLElement): boolean {
  const d = el.dataset;
  if (d['redo'] != null) { resetQuiz(); go('quiz'); return true; }
  if (d['export'] != null) {
    state.backedUp = today(); commit();
    download(JSON.stringify(state), `rung-${today()}.json`);
    render();
    return true;
  }
  if (d['damaged']) {
    if (d['damaged'] === 'get') { download(damagedSave(), `rung-deteriorat-${today()}.json`); return true; }
    if (d['armed'] !== '1') { d['armed'] = '1'; el.textContent = 'Apasă încă o dată ca să ștergi'; return true; }
    dropDamaged(); render();
    return true;
  }
  if (d['forget'] != null) {
    if (d['armed'] !== '1') { d['armed'] = '1'; el.textContent = 'Apasă încă o dată ca să ștergi'; return true; }
    forgetBook();
    return true;
  }
  if (d['reset'] != null) {
    if (el.dataset['armed'] !== '1') { el.dataset['armed'] = '1'; el.textContent = 'Apasă încă o dată ca să ștergi'; return true; }
    setLinkCode(null); dropDamaged(); forgetDay(); replaceState(emptyState()); commit(); go('quiz');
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
  const text = await file.text().catch(() => ''), before = structuredClone(state);
  const put = (next: State) => { replaceState(next); commit(); pilot(); go(state.profile ? 'home' : 'quiz'); };
  try {
    put(parseBackup(text));
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Fișierul nu a putut fi citit.');
    return;
  }
  toast('Copia de rezervă e încărcată.', () => { put(before); toast('Ai revenit la datele dinainte.'); });
}
