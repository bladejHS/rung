/* The book, for its owner: "The Muscle Ladder" point by point and its twenty programs. The site is public, so the pack
   is published encrypted (AES-GCM, the key from PBKDF2 over a long random code); the code typed once opens it, and the
   content stays on the phone. Pure, apart from the platform's WebCrypto. */

export type BookItem =
  | { k: 'p'; t: string }
  | { k: 't'; t: string; rows: string[][] }
  | { k: 'r'; t: string; to: string }
  | BookChecklist;

/** An exercise of chapter 4: the muscles, the steps, the notes, and the library exercises it serves. Screens show the
 *  English name; `t`, the Romanian one, is there for the search. */
export interface BookChecklist { k: 'x'; t: string; en: string; page: string; m: string; steps: string[]; notes: string[]; ids: string[] }

/** `i` is the section's place in its chapter: a pack may leave some out, and links and read marks still hold. */
export interface BookSection { i: number; t: string; en: string; page: string; items: BookItem[] }
export interface BookChapter { n: number; t: string; en: string; pages: string; sections: BookSection[] }

/** One row of a program table, as printed. `ss` is the superset's number or empty; `printed` is a misprint kept for the record. */
export interface BookRow {
  ss: string; en: string; id: string; tech: string; wu: string; ws: number; reps: string; early: string; last: string; rest: string;
  s1: string; s1id: string; s2: string; s2id: string; time: string; printed?: string;
}
/** `rest` is the number of rest days the book suggests after this day ("0", "1", "1-2", "2-3"). */
export interface BookDay { name: string; time: string; rest: string; rows: BookRow[] }
export interface BookProgram { n: number; split: string; level: string; goal: string; time: string; days: BookDay[] }

export interface BookPack { v: 1; built: string; chapters: BookChapter[]; programs: BookProgram[] }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const records = (v: unknown) => (Array.isArray(v) ? v.filter(isRecord) : []);

function parseItem(x: Record<string, unknown>): BookItem | null {
  const t = str(x['t']);
  switch (x['k']) {
    case 'p': return { k: 'p', t };
    case 't': return { k: 't', t, rows: Array.isArray(x['rows']) ? x['rows'].map(strs) : [] };
    case 'r': return { k: 'r', t, to: str(x['to']) };
    case 'x': return { k: 'x', t, en: str(x['en']), page: str(x['page']), m: str(x['m']), steps: strs(x['steps']), notes: strs(x['notes']), ids: strs(x['ids']) };
    default: return null;
  }
}

function parseRow(x: Record<string, unknown>): BookRow {
  const row: BookRow = {
    ss: str(x['ss']), en: str(x['en']), id: str(x['id']), tech: str(x['tech']), wu: str(x['wu']), ws: num(x['ws']), reps: str(x['reps']),
    early: str(x['early']), last: str(x['last']), rest: str(x['rest']), s1: str(x['s1']), s1id: str(x['s1id']), s2: str(x['s2']), s2id: str(x['s2id']), time: str(x['time']),
  };
  return typeof x['printed'] === 'string' ? { ...row, printed: x['printed'] } : row;
}

export function parsePack(raw: unknown): BookPack {
  if (!isRecord(raw) || raw['v'] !== 1 || !Array.isArray(raw['chapters']) || !Array.isArray(raw['programs'])) throw new Error('Pachetul cărții nu poate fi citit.');
  return {
    v: 1, built: str(raw['built']),
    chapters: records(raw['chapters']).map((c) => ({
      n: num(c['n']), t: str(c['t']), en: str(c['en']), pages: str(c['pages']),
      sections: records(c['sections']).map((s, at) => ({ i: typeof s['i'] === 'number' ? s['i'] : at, t: str(s['t']), en: str(s['en']), page: str(s['page']), items: records(s['items']).map(parseItem).filter((i): i is BookItem => i != null) })),
    })),
    programs: records(raw['programs']).map((p) => ({
      n: num(p['n']), split: str(p['split']), level: str(p['level']), goal: str(p['goal']), time: str(p['time']),
      days: records(p['days']).map((d) => ({ name: str(d['name']), time: str(d['time']), rest: str(d['rest']), rows: records(d['rows']).map(parseRow) })),
    })),
  };
}

/** The code as typed, without case, spaces or dashes. */
export const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

const MAGIC = 'RBK1';
const HEAD = 36;

/** Decrypts a pack: 4 bytes of magic, 4 of iterations, 16 of salt, 12 of nonce, then the ciphertext. */
export async function openPack(file: ArrayBuffer, code: string): Promise<BookPack> {
  if (file.byteLength <= HEAD || new TextDecoder().decode(file.slice(0, 4)) !== MAGIC) throw new Error('Pachetul cărții lipsește sau e stricat.');
  const iterations = new DataView(file).getUint32(4);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(cleanCode(code)), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: file.slice(8, 24), iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: file.slice(24, HEAD) }, key, file.slice(HEAD));
  } catch {
    throw new Error('Codul nu se potrivește. Verifică fiecare literă și cifră.');
  }
  const raw: unknown = JSON.parse(new TextDecoder().decode(plain));
  return parsePack(raw);
}

/** The checklist of chapter 4 for a library exercise. */
export function checklistFor(pack: BookPack, exerciseId: string): BookChecklist | null {
  for (const c of pack.chapters) for (const s of c.sections) for (const i of s.items) if (i.k === 'x' && i.ids.includes(exerciseId)) return i;
  return null;
}

/** An escaped table cell with its ranges and "sets × reps" kept whole: split at the dash, "8–10" is hard to read. */
export const keepWhole = (html: string) => html.replace(/(^|[^\d.])((?:\d{1,2} × )?\d{1,3}(?:,\d+)?–\d{1,3}(?:,\d+)?%?|\d{1,2} × \d{1,3})(?!\.?\d)/g, '$1<span class="nb">$2</span>');

/** Text without diacritics and case, for the search. */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export interface Hit { chapter: number; section: number; title: string; text: string }

const itemText = (i: BookItem): string => (i.k === 't' ? [i.t, ...i.rows.map((r) => r.filter(Boolean).join(', '))].join('; ') : i.k === 'x' ? [i.t, i.en, i.m, ...i.steps, ...i.notes].join(' ') : i.t);

/** Points that hold every word of the query, title matches first. */
export function searchBook(pack: BookPack, query: string, max = 40): Hit[] {
  const words = plain(query).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  const inTitle: Hit[] = [], inText: Hit[] = [];
  for (const c of pack.chapters) for (const s of c.sections) {
    const section = s.i, title = plain(`${s.t} ${s.en}`);
    if (words.every((w) => title.includes(w))) inTitle.push({ chapter: c.n, section, title: s.t, text: s.items[0] ? itemText(s.items[0]) : '' });
    for (const i of s.items) {
      const text = itemText(i), hay = plain(text);
      if (words.every((w) => hay.includes(w))) inText.push({ chapter: c.n, section, title: i.k === 'x' ? i.en : s.t, text: i.k === 'x' ? i.steps[0] ?? '' : text });
    }
  }
  return [...inTitle, ...inText].slice(0, max);
}
