/* RUNG ↔ NUTRIX through Supabase, without accounts: the user makes a random link code with one tap and pastes it once in
   NUTRIX. The cloud keeps one row per code and app, reachable only through sync_put / sync_get, which store the code's
   SHA-256. */
import type { Food } from './autopilot.ts';

const CLOUD_URL = 'https://djbxltgdxaxvuvxdaivx.supabase.co';
const API_KEY = 'sb_publishable_xBN03Tq9_tLZy2hNtgkEUA_jtDF0wr8';
const CODE_KEY = 'rung:link';
const SYNC_KEY = 'rung:sync';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** The table takes two names only: "hybrid" is its row for training. RUNG has codes of its own, so HYBRID's row is never
 *  touched, and `app` inside the row says whose it is. */
const ROW: Record<App, string> = { rung: 'hybrid', nutrix: 'nutrix' };
export type App = 'rung' | 'nutrix';

/** `day`: the day of the last copy. `kgDay` and `kg`: the last weigh-in taken from NUTRIX. */
export interface SyncInfo { modified: number; pushed: number; at: number; day: string; kgDay: string; kg: number }

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const dashed = (c: string) => [c.slice(0, 4), c.slice(4, 8), c.slice(8, 12), c.slice(12)].join('-');

/** XXXX-XXXX-XXXX-XXXX, or null when the text is not a link code. */
export function normalizeCode(raw: unknown): string | null {
  const c = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 16 && [...c].every((ch) => ALPHABET.includes(ch)) ? dashed(c) : null;
}

export const newCode = (): string => dashed([...crypto.getRandomValues(new Uint8Array(16))].map((b) => ALPHABET.charAt(b % 32)).join(''));

function write(key: string, value: string | null): void {
  try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* storage blocked: the link stays off */ }
}

export function linkCode(): string | null {
  try { return normalizeCode(localStorage.getItem(CODE_KEY)); } catch { return null; }
}
export function setLinkCode(code: string | null): void { write(CODE_KEY, code); write(SYNC_KEY, null); }

export function syncInfo(): SyncInfo {
  let v: unknown = null;
  try { v = JSON.parse(localStorage.getItem(SYNC_KEY) ?? 'null'); } catch { v = null; }
  const r = isRecord(v) ? v : {};
  return { modified: num(r['modified']), pushed: num(r['pushed']), at: num(r['at']), day: str(r['day']), kgDay: str(r['kgDay']), kg: num(r['kg']) };
}
export const setSyncInfo = (patch: Partial<SyncInfo>): void => write(SYNC_KEY, JSON.stringify({ ...syncInfo(), ...patch }));

async function rpc(fn: string, body: unknown): Promise<unknown> {
  const res = await fetch(`${CLOUD_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) throw new Error((isRecord(data) && str(data['message'])) || `HTTP ${res.status}`);
  return data;
}

/** What an app saved under a code, or null. */
export async function pull(app: App, code: string): Promise<Record<string, unknown> | null> {
  const rows = await rpc('sync_get', { p_key: code, p_app: ROW[app] });
  const first: unknown = Array.isArray(rows) ? rows[0] : null;
  return isRecord(first) && isRecord(first['data']) ? first['data'] : null;
}

export async function push(data: unknown, code: string): Promise<void> {
  await rpc('sync_put', { p_key: code, p_app: ROW.rung, p_data: data });
}

/** Whether the food is in a deficit, from NUTRIX's row. Its few weeks at maintenance in the middle of a cut (`holdUntil`)
 *  are a rest on the same road. */
export function foodNow(row: unknown): Food | null {
  const plan = isRecord(row) && isRecord(row['state']) ? row['state']['plan'] : null;
  if (!isRecord(plan)) return null;
  if (plan['phase'] === 'cut' || str(plan['holdUntil'])) return 'cut';
  return plan['phase'] === 'maintain' ? 'hold' : null;
}

/** The latest weigh-in in NUTRIX's row. */
export function lastWeighIn(row: unknown): { date: string; kg: number } | null {
  const weights = isRecord(row) && isRecord(row['state']) ? row['state']['weights'] : null;
  if (!isRecord(weights)) return null;
  const list = Object.entries(weights).flatMap(([date, kg]) => (/^\d{4}-\d{2}-\d{2}$/.test(date) && typeof kg === 'number' && kg >= 35 && kg <= 300 ? [{ date, kg }] : []));
  return list.sort((a, b) => a.date.localeCompare(b.date)).at(-1) ?? null;
}
