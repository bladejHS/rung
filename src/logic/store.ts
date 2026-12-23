/* What the app keeps on the phone: the answers, the log, the body data. One key in localStorage; nothing leaves the
   device. Parsing guards every field, so a damaged or foreign file cannot break the app. */
import type { SetLog } from './progress.ts';
import { blankProfile, type Profile } from './profile.ts';

export interface ExerciseLog { exerciseId: string; sets: SetLog[] }
export interface SessionLog { sessionId: string; date: string; week: number; block: number; entries: ExerciseLog[]; done: boolean; note: string }

export interface State {
  v: 1;
  profile: Profile | null;
  /** The Monday the first block started. */
  start: string;
  swaps: Record<string, string>;
  logs: Record<string, SessionLog>;
  weights: Record<string, number>;
  waist: Record<string, number>;
  sleep: Record<string, number>;
  /** Deload signs ticked, by the Monday of their week. */
  signs: Record<string, number[]>;
  read: string[];
  photoDates: string[];
  backedUp: string;
  /** A deload started before the end of the block, with the block's start before it, to be able to go back. */
  early: { from: string; until: string; start: string } | null;
  /** The book program being followed: its number and its weekdays (0 = Monday). The table itself is not kept here. */
  book: { n: number; weekdays: number[] } | null;
}

export const KEY = 'rung:v1';

export const emptyState = (): State => ({ v: 1, profile: null, start: '', swaps: {}, logs: {}, weights: {}, waist: {}, sleep: {}, signs: {}, read: [], photoDates: [], backedUp: '', early: null, book: null });

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const numList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)) : []);

function numMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (isRecord(v)) for (const [k, x] of Object.entries(v)) if (typeof x === 'number' && Number.isFinite(x)) out[k] = x;
  return out;
}

function strMap(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (isRecord(v)) for (const [k, x] of Object.entries(v)) if (typeof x === 'string') out[k] = x;
  return out;
}

function parseSets(v: unknown): SetLog[] {
  if (!Array.isArray(v)) return [];
  return v.filter(isRecord).map((x) => ({ kg: num(x['kg'], 0), reps: num(x['reps'], 0), rpe: typeof x['rpe'] === 'number' ? x['rpe'] : null }));
}

function parseLogs(v: unknown): Record<string, SessionLog> {
  const out: Record<string, SessionLog> = {};
  if (!isRecord(v)) return out;
  for (const [k, x] of Object.entries(v)) {
    if (!isRecord(x)) continue;
    const entries = Array.isArray(x['entries']) ? x['entries'].filter(isRecord).map((e) => ({ exerciseId: str(e['exerciseId']), sets: parseSets(e['sets']) })) : [];
    out[k] = { sessionId: str(x['sessionId']), date: str(x['date']), week: num(x['week'], 1), block: num(x['block'], 1), entries, done: x['done'] === true, note: str(x['note']) };
  }
  return out;
}

function parseProfile(v: unknown): Profile | null {
  if (!isRecord(v)) return null;
  const b = blankProfile();
  const pick = <K extends keyof Profile>(k: K, ok: (x: unknown) => x is Profile[K]): Profile[K] => (ok(v[k]) ? v[k] : b[k]);
  const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const isStr = (x: unknown): x is string => typeof x === 'string';
  const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
  const isNumList = (x: unknown): x is number[] => Array.isArray(x) && x.every(isNum);
  const oneOf = <T extends string>(list: readonly T[]) => (x: unknown): x is T => typeof x === 'string' && list.some((y) => y === x);
  const listOf = <T extends string>(list: readonly T[]) => (x: unknown): x is T[] => Array.isArray(x) && x.every(oneOf(list));
  return {
    name: pick('name', isStr), why: pick('why', isStr), sex: pick('sex', oneOf(['m', 'f'])), age: pick('age', isNum), heightCm: pick('heightCm', isNum), weightKg: pick('weightKg', isNum),
    bf: isNum(v['bf']) ? v['bf'] : null, level: pick('level', oneOf(['beginner', 'intermediate', 'advanced'])), goal: pick('goal', oneOf(['fatloss', 'recomp', 'muscle', 'strength'])),
    days: pick('days', isNum), weekdays: pick('weekdays', isNumList), minutes: pick('minutes', isNum),
    equipment: pick('equipment', listOf(['barbell', 'db', 'cable', 'machine', 'bodyweight', 'pullup', 'bench'])), dbMax: pick('dbMax', isNum),
    kneeSensitive: pick('kneeSensitive', isBool), noAxial: pick('noAxial', isBool), pain: pick('pain', listOf(['shoulder', 'elbow', 'lowback', 'knee', 'hip'])),
    avoid: strList(v['avoid']), weak: pick('weak', listOf(['chest', 'back', 'sideDelts', 'rearDelts', 'quads', 'hamstrings', 'glutes', 'calves', 'biceps', 'triceps', 'abs', 'traps'])),
    cardio: pick('cardio', listOf(['bike', 'rower', 'incline', 'elliptical', 'airbike', 'swim', 'walk'])), sleepH: pick('sleepH', isNum),
    job: pick('job', oneOf(['desk', 'light', 'standing', 'physical'])), slow: pick('slow', isBool), goalKg: isNum(v['goalKg']) ? v['goalKg'] : null,
  };
}

function parseSigns(v: unknown): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  if (isRecord(v)) for (const [k, x] of Object.entries(v)) out[k] = numList(x);
  return out;
}

function parseEarly(v: unknown): State['early'] {
  return isRecord(v) && str(v['from']) && str(v['until']) ? { from: str(v['from']), until: str(v['until']), start: str(v['start']) } : null;
}

function parseBook(v: unknown): State['book'] {
  if (!isRecord(v)) return null;
  const n = num(v['n'], 0);
  return n >= 1 && n <= 20 ? { n, weekdays: numList(v['weekdays']).filter((d) => d >= 0 && d <= 6) } : null;
}

export function parseState(raw: unknown): State {
  if (!isRecord(raw)) throw new Error('Fișierul nu este un backup RUNG.');
  return {
    v: 1, profile: parseProfile(raw['profile']), start: str(raw['start']), swaps: strMap(raw['swaps']), logs: parseLogs(raw['logs']),
    weights: numMap(raw['weights']), waist: numMap(raw['waist']), sleep: numMap(raw['sleep']), signs: parseSigns(raw['signs']),
    read: strList(raw['read']), photoDates: strList(raw['photoDates']), backedUp: str(raw['backedUp']), early: parseEarly(raw['early']), book: parseBook(raw['book']),
  };
}

export function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseState(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function save(s: State): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked: the session still works in memory */ }
}
