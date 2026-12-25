/* What the app keeps on the phone: the answers, the log, what the autopilot decided. One key in localStorage; a copy
   leaves the device only after the user links NUTRIX (ui/cloud.ts). Parsing guards every field, so a damaged or foreign file cannot break the app. */
import { CHANGE_KINDS, freshAuto, type Ask, type Auto, type Change } from './autopilot.ts';
import type { SetLog } from './progress.ts';
import { blankProfile, type Profile } from './profile.ts';

export interface ExerciseLog { exerciseId: string; sets: SetLog[] }
/** `light`: done in a deload, with weights that say nothing about strength. */
export interface SessionLog { sessionId: string; date: string; week: number; block: number; entries: ExerciseLog[]; done: boolean; light: boolean; note: string }

export interface State {
  v: 1;
  profile: Profile | null;
  /** The Monday the first block started. */
  start: string;
  swaps: Record<string, string>;
  /** The technique the user wants on the last set of an exercise, by its id; "none" keeps the set plain. */
  techniques: Record<string, string>;
  logs: Record<string, SessionLog>;
  sleep: Record<string, number>;
  /** Minutes of cardio done, by day. */
  cardio: Record<string, number>;
  /** Deload signs ticked, by the Monday of their week. */
  signs: Record<string, number[]>;
  read: string[];
  photoDates: string[];
  backedUp: string;
  /** A deload started before the end of the block, with the block's start before it, to be able to go back. */
  early: { from: string; until: string; start: string } | null;
  /** The book program being followed: its number and its weekdays (0 = Monday). The table itself is not kept here. */
  book: { n: number; weekdays: number[] } | null;
  auto: Auto;
}

export const KEY = 'rung:v1';

export const emptyState = (): State => ({ v: 1, profile: null, start: '', swaps: {}, techniques: {}, logs: {}, sleep: {}, cardio: {}, signs: {}, read: [], photoDates: [], backedUp: '', early: null, book: null, auto: freshAuto() });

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
    out[k] = { sessionId: str(x['sessionId']), date: str(x['date']), week: num(x['week'], 1), block: num(x['block'], 1), entries, done: x['done'] === true, light: x['light'] === true, note: str(x['note']) };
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
    name: pick('name', isStr), why: pick('why', isStr), weightKg: pick('weightKg', isNum), level: pick('level', oneOf(['beginner', 'intermediate', 'advanced'])), goal: pick('goal', oneOf(['fatloss', 'muscle', 'strength'])),
    days: pick('days', isNum), weekdays: pick('weekdays', isNumList), minutes: pick('minutes', isNum),
    equipment: pick('equipment', listOf(['barbell', 'db', 'cable', 'machine', 'bodyweight', 'pullup', 'bench'])), dbMax: pick('dbMax', isNum),
    kneeSensitive: pick('kneeSensitive', isBool), noAxial: pick('noAxial', isBool), pain: pick('pain', listOf(['shoulder', 'elbow', 'lowback', 'knee', 'hip'])),
    avoid: strList(v['avoid']), weak: pick('weak', listOf(['chest', 'back', 'sideDelts', 'rearDelts', 'quads', 'hamstrings', 'glutes', 'calves', 'biceps', 'triceps', 'abs', 'traps'])),
    cardio: pick('cardio', listOf(['bike', 'rower', 'incline', 'elliptical', 'airbike', 'swim', 'walk'])), sleepH: pick('sleepH', isNum),
    job: pick('job', oneOf(['desk', 'light', 'standing', 'physical'])),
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

/** Until 2026-12-23 the splits had Romanian names, and a saved change keeps the words it was written with. */
const SPLITS: [string, string][] = [['tot corpul', 'Full Body'], ['sus / jos', 'Upper/Lower'], ['împins / tras / picioare', 'Push/Pull/Legs']];
const inEnglish = (text: string) => SPLITS.reduce((t, [ro, en]) => t.replace(ro, en), text);

/** An older save has no autopilot: a program it was already following was picked by the user, and stays. */
function parseAuto(v: unknown, book: State['book']): Auto {
  const auto = freshAuto();
  if (!isRecord(v)) return { ...auto, program: !book };
  const sets = isRecord(v['sets']) ? v['sets'] : {};
  for (const [slot, x] of Object.entries(sets)) if (isRecord(x) && num(x['by'], 0)) auto.sets[slot] = { by: Math.sign(num(x['by'], 0)), until: str(x['until']) };
  const list = Array.isArray(v['changes']) ? v['changes'].filter(isRecord) : [];
  const changes = list.flatMap((c): Change[] => {
    const kind = CHANGE_KINDS.find((k) => k === c['kind']);
    return kind && str(c['id']) && str(c['date']) ? [{ id: str(c['id']), date: str(c['date']), kind, slot: str(c['slot']), text: kind === 'program' ? inEnglish(str(c['text'])) : str(c['text']), why: str(c['why']), before: str(c['before']), after: str(c['after']), undone: c['undone'] === true }] : [];
  });
  const asks = (Array.isArray(v['asks']) ? v['asks'].filter(isRecord) : []).flatMap((a): Ask[] => { const n = num(a['n'], 0); return str(a['from']) && n >= 1 && n <= 7 ? [{ from: str(a['from']), n }] : []; });
  return { ...auto, asks, program: v['program'] !== false, food: v['food'] === 'cut' || v['food'] === 'hold' ? v['food'] : '', block: str(v['block']), since: str(v['since']), changes };
}

export function parseState(raw: unknown): State {
  if (!isRecord(raw)) throw new Error('Fișierul nu este un backup RUNG.');
  const book = parseBook(raw['book']), profile = parseProfile(raw['profile']);
  // an older save kept weigh-ins: the last one is the body weight now
  const kg = Object.entries(numMap(raw['weights'])).sort(([a], [b]) => a.localeCompare(b)).at(-1)?.[1];
  return {
    v: 1, profile: profile && kg ? { ...profile, weightKg: kg } : profile, start: str(raw['start']), swaps: strMap(raw['swaps']), techniques: strMap(raw['techniques']), logs: parseLogs(raw['logs']),
    sleep: numMap(raw['sleep']), cardio: numMap(raw['cardio']), signs: parseSigns(raw['signs']),
    read: strList(raw['read']), photoDates: strList(raw['photoDates']), backedUp: str(raw['backedUp']), early: parseEarly(raw['early']), book, auto: parseAuto(raw['auto'], book),
  };
}

/** A backup the user picked. Another app's file would pass the guards above as an empty one, and wipe the log. */
export function parseBackup(text: string): State {
  let raw: unknown = null;
  try { raw = JSON.parse(text); } catch { /* not JSON: said below */ }
  if (!isRecord(raw) || !isRecord(raw['logs']) || !isRecord(raw['swaps']) || typeof raw['start'] !== 'string') throw new Error('Fișierul acesta nu e o copie de rezervă RUNG.');
  return parseState(raw);
}

/** Where a save that cannot be read is put aside: the next one would write over the only copy. */
const DAMAGED = `${KEY}:damaged`;
export const damagedSave = (): string => { try { return localStorage.getItem(DAMAGED) ?? ''; } catch { return ''; } };
export const dropDamaged = (): void => { try { localStorage.removeItem(DAMAGED); } catch { /* storage blocked: nothing was kept */ } };

export function load(): State {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    return text ? parseState(JSON.parse(text)) : emptyState();
  } catch {
    try { if (text) localStorage.setItem(DAMAGED, text); } catch { /* no room for a second copy */ }
    return emptyState();
  }
}

/** False when the storage is full or blocked: the session still works, but only in memory. */
export function save(s: State): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
