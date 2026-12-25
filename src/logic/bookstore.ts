/* The opened book on this phone: the code, the fingerprint of the published pack and its content. Kept apart from the
   app's data on purpose: the backup file never carries it. */
import { cleanCode, openPack, parsePack, type BookPack } from './book.ts';

const KEY = 'rung:book';
interface Saved { code: string; hash: string; pack: BookPack }

function readSaved(): Saved | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null || !('code' in raw) || !('hash' in raw) || !('pack' in raw)) return null;
    return typeof raw.code === 'string' && typeof raw.hash === 'string' ? { code: raw.code, hash: raw.hash, pack: parsePack(raw.pack) } : null;
  } catch {
    return null;
  }
}

export const savedPack = (): BookPack | null => readSaved()?.pack ?? null;

async function download(url: string): Promise<{ file: ArrayBuffer; hash: string }> {
  // without a connection the browser throws an error of its own, in English
  const file = await fetch(url).then((res) => (res.ok ? res.arrayBuffer() : null)).catch(() => null);
  if (!file) throw new Error('Pachetul cărții nu s-a descărcat. Încearcă din nou cu internet.');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', file));
  return { file, hash: [...digest].map((b) => b.toString(16).padStart(2, '0')).join('') };
}

/** Opens the pack with the code and keeps it. False when the phone refused to store it: the book is open, but only now. */
export async function unlock(url: string, code: string): Promise<{ pack: BookPack; kept: boolean }> {
  const { file, hash } = await download(url);
  const pack = await openPack(file, code);
  let kept = true;
  try { localStorage.setItem(KEY, JSON.stringify({ code: cleanCode(code), hash, pack })); } catch { kept = false; }
  return { pack, kept };
}

/** A newer pack published since: opened with the same code. Null when nothing changed or it could not be read. */
export async function refresh(url: string): Promise<BookPack | null> {
  const saved = readSaved();
  if (!saved) return null;
  try {
    const { file, hash } = await download(url);
    if (hash === saved.hash) return null;
    const pack = await openPack(file, saved.code);
    localStorage.setItem(KEY, JSON.stringify({ code: saved.code, hash, pack }));
    return pack;
  } catch {
    return null;
  }
}

export const forget = (): void => { try { localStorage.removeItem(KEY); } catch { /* storage blocked: nothing was kept anyway */ } };
