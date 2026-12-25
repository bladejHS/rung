/* The program generator: a split from the days and the level (rung 6), exercises from what the user has and can do
   (rung 2), sets toward the weekly volume of Table 8.1 (rung 5), reps, RPE and rest from the goal (rungs 3, 7, 8),
   techniques on the last set from the intermediate level (rung 9), and a block that ends in a deload (rung 10).
   Pure: the same answers always give the same program. */
import { byHandOnly, byMuscle, EXERCISES, exerciseById, MUSCLE_NAMES, MUSCLES, type Equipment, type Exercise, type Muscle, type Technique } from '../data/exercises.ts';
import { addDays } from './dates.ts';
import { PAIN_NAMES, type Goal, type Level, type Pain, type Profile } from './profile.ts';
import { ownTechnique } from './techniques.ts';

export type Role = 'primary' | 'secondary' | 'isolation';

interface Slot { role: Role; options: string[]; sets: number; pair?: string }
interface Template { id: string; name: string; focus: string; photo: string; slots: Slot[] }

const SQUAT_A = ['back_squat', 'hack_squat', 'leg_press', 'smith_squat', 'goblet_squat', 'bulgarian'];
const SQUAT_B = ['leg_press', 'hack_squat', 'front_squat', 'bulgarian', 'db_lunge', 'goblet_squat'];
const HINGE_A = ['deadlift', 'rdl', 'db_rdl', 'back_ext'];
const HINGE_B = ['rdl', 'db_rdl', 'hip_thrust', 'machine_hip_thrust', 'back_ext'];
const GLUTE = ['hip_thrust', 'machine_hip_thrust', 'back_ext', 'db_rdl'];
const HPUSH_A = ['bench', 'db_bench', 'machine_press', 'push_up'];
const HPUSH_B = ['db_incline', 'incline_bench', 'machine_press', 'dip', 'push_up'];
const VPUSH = ['ohp', 'db_press', 'machine_shoulder'];
const VPULL_A = ['pull_up', 'pulldown', 'assisted_pull'];
const VPULL_B = ['pulldown', 'assisted_pull', 'pull_up', 'one_arm_pulldown'];
const HPULL_A = ['barbell_row', 'chest_row', 'cable_row', 'db_row'];
const HPULL_B = ['chest_row', 'cable_row', 'db_row', 'barbell_row'];
const LEGCURL = ['seated_curl', 'lying_curl', 'nordic'];
const LEGEXT = ['leg_ext', 'goblet_squat', 'bulgarian'];
const CALF_A = ['standing_calf', 'press_calf', 'seated_calf', 'db_calf'];
const CALF_B = ['seated_calf', 'press_calf', 'db_calf'];
const CHEST_ISO = ['cable_fly', 'pec_deck', 'db_fly'];
const LAT_ISO = ['pullover', 'one_arm_pulldown'];
const SIDE_A = ['cable_lateral', 'db_lateral', 'machine_lateral'];
const SIDE_B = ['db_lateral', 'machine_lateral', 'cable_lateral'];
const REAR = ['reverse_pec', 'face_pull', 'db_reverse_fly'];
const BI_A = ['bayesian_curl', 'incline_curl', 'db_curl', 'ez_curl'];
const BI_B = ['preacher_curl', 'ez_curl', 'db_curl', 'hammer_curl'];
const HAMMER = ['hammer_curl', 'db_curl'];
const TRI_OH = ['oh_cable_ext', 'db_oh_ext'];
const TRI = ['pressdown', 'kickback', 'skull_crusher', 'db_oh_ext'];
const ABS_U = ['cable_crunch', 'reverse_crunch', 'plank'];
const ABS_L = ['leg_raise', 'reverse_crunch', 'plank'];
const TRAPS = ['db_shrug'];

const s = (role: Role, options: string[], sets: number, pair?: string): Slot => (pair ? { role, options, sets, pair } : { role, options, sets });

const T: Record<string, Template> = {
  FB_A: { id: 'FB_A', name: 'Full Body 1', focus: 'Cvadricepși și piept', photo: 'boxer', slots: [s('primary', SQUAT_A, 3), s('primary', HPUSH_A, 3), s('secondary', HPULL_B, 3), s('isolation', LEGCURL, 2), s('isolation', SIDE_A, 2), s('isolation', BI_A, 2)] },
  FB_B: { id: 'FB_B', name: 'Full Body 2', focus: 'Fesieri, femurali și spate', photo: 'road', slots: [s('primary', HINGE_A, 3), s('secondary', VPULL_A, 3), s('secondary', HPUSH_B, 3), s('isolation', LEGEXT, 2), s('isolation', TRI_OH, 2), s('isolation', ABS_U, 2)] },
  FB_C: { id: 'FB_C', name: 'Full Body 3', focus: 'Umeri, spate și fesieri', photo: 'handstand', slots: [s('secondary', SQUAT_B, 3), s('secondary', VPUSH, 3), s('secondary', HPULL_A, 3), s('secondary', GLUTE, 2), s('isolation', REAR, 2), s('isolation', CALF_A, 3), s('isolation', TRI, 2)] },
  FB2_A: { id: 'FB2_A', name: 'Full Body 1', focus: 'Cvadricepși, piept și spate', photo: 'boxer', slots: [s('primary', SQUAT_A, 3), s('primary', HPUSH_A, 3), s('secondary', HPULL_B, 3), s('secondary', VPUSH, 2), s('isolation', LEGCURL, 2), s('isolation', SIDE_A, 2), s('isolation', BI_A, 2), s('isolation', CALF_A, 2)] },
  FB2_B: { id: 'FB2_B', name: 'Full Body 2', focus: 'Fesieri, spate și piept', photo: 'road', slots: [s('primary', HINGE_A, 3), s('secondary', VPULL_A, 3), s('secondary', HPUSH_B, 3), s('secondary', SQUAT_B, 2), s('isolation', REAR, 2), s('isolation', TRI_OH, 2), s('isolation', ABS_U, 2)] },
  UP1: { id: 'UP1', name: 'Upper 1', focus: 'Piept și spate', photo: 'barbell', slots: [s('primary', HPUSH_A, 3), s('secondary', HPULL_A, 3), s('isolation', SIDE_A, 2), s('secondary', VPULL_B, 3), s('isolation', CHEST_ISO, 2), s('isolation', BI_A, 2, 'arms'), s('isolation', TRI, 2, 'arms')] },
  LO1: { id: 'LO1', name: 'Lower 1', focus: 'Fesieri și femurali', photo: 'road', slots: [s('primary', HINGE_A, 3), s('secondary', SQUAT_B, 3), s('isolation', LEGCURL, 3), s('isolation', CALF_A, 3), s('isolation', ABS_U, 3)] },
  UP2: { id: 'UP2', name: 'Upper 2', focus: 'Spate și umeri', photo: 'handstand', slots: [s('primary', VPULL_A, 3), s('secondary', VPUSH, 3), s('secondary', HPULL_B, 3), s('secondary', HPUSH_B, 3), s('isolation', SIDE_B, 2), s('isolation', REAR, 2), s('isolation', TRI_OH, 2, 'arms'), s('isolation', BI_B, 2, 'arms')] },
  LO2: { id: 'LO2', name: 'Lower 2', focus: 'Cvadricepși', photo: 'turf', slots: [s('primary', SQUAT_A, 3), s('secondary', HINGE_B, 3), s('isolation', LEGEXT, 2), s('isolation', LEGCURL, 2), s('isolation', CALF_B, 3), s('isolation', ABS_L, 3)] },
  PUSH1: { id: 'PUSH1', name: 'Push 1', focus: 'Piept', photo: 'handstand', slots: [s('primary', HPUSH_A, 3), s('secondary', VPUSH, 3), s('isolation', CHEST_ISO, 2), s('isolation', SIDE_A, 3), s('isolation', TRI_OH, 3)] },
  PULL1: { id: 'PULL1', name: 'Pull 1', focus: 'Dorsali', photo: 'plate', slots: [s('primary', VPULL_A, 3), s('secondary', HPULL_B, 3), s('isolation', LAT_ISO, 2), s('isolation', REAR, 2), s('isolation', BI_A, 3)] },
  LEGS1: { id: 'LEGS1', name: 'Legs 1', focus: 'Cvadricepși', photo: 'road', slots: [s('primary', SQUAT_A, 3), s('secondary', HINGE_B, 3), s('isolation', LEGEXT, 3), s('isolation', LEGCURL, 2), s('isolation', CALF_A, 3), s('isolation', ABS_U, 2)] },
  PUSH2: { id: 'PUSH2', name: 'Push 2', focus: 'Umeri', photo: 'gloves', slots: [s('primary', VPUSH, 3), s('secondary', HPUSH_B, 3), s('isolation', SIDE_B, 3), s('isolation', CHEST_ISO, 2), s('isolation', TRI, 3)] },
  PULL2: { id: 'PULL2', name: 'Pull 2', focus: 'Mijlocul spatelui', photo: 'barbell', slots: [s('primary', HPULL_A, 3), s('secondary', VPULL_B, 3), s('isolation', REAR, 3), s('isolation', TRAPS, 2), s('isolation', BI_B, 2), s('isolation', HAMMER, 2)] },
  LEGS2: { id: 'LEGS2', name: 'Legs 2', focus: 'Fesieri și femurali', photo: 'turf', slots: [s('primary', HINGE_A, 3), s('secondary', SQUAT_B, 3), s('secondary', GLUTE, 2), s('isolation', LEGCURL, 3), s('isolation', CALF_B, 3), s('isolation', ABS_L, 2)] },
};

export interface SplitInfo { key: string; name: string; why: string; templates: string[] }

/** Rung 6 and the program list of chapter 15. Pull goes first in push/pull/legs, as the book runs it. */
export function pickSplit(days: number, level: Level): SplitInfo {
  if (days <= 2) return { key: 'FB2', name: 'Full Body, 2 zile', why: 'Două zile acoperă tot corpul de două ori pe săptămână: varianta pentru începători și oameni ocupați.', templates: ['FB2_A', 'FB2_B'] };
  if (days === 3) return { key: 'FB3', name: 'Full Body, 3 zile', why: 'Tot corpul de trei ori pe săptămână: alegerea pentru cei mai mulți începători și o variantă solidă la orice nivel.', templates: ['FB_A', 'FB_B', 'FB_C'] };
  if (days === 4) return { key: 'UL4', name: 'Upper/Lower, 4 zile', why: 'Upper/Lower în patru zile e recomandarea principală a cărții: fiecare grupă de două ori, volum bine împărțit.', templates: ['UP1', 'LO1', 'UP2', 'LO2'] };
  if (days === 5) return { key: 'ULPPL', name: 'Upper/Lower + Push/Pull/Legs, 5 zile', why: 'Hibridul de cinci zile: două zile Upper/Lower și trei zile Push/Pull/Legs.', templates: ['UP1', 'LO1', 'PUSH1', 'PULL1', 'LEGS1'] };
  return { key: 'PPL6', name: 'Pull/Push/Legs, 6 zile', why: level === 'beginner' ? 'Șase zile funcționează și la început, cu volum mic pe fiecare zi; ordinea pornește cu Pull.' : 'Șase zile Push/Pull/Legs, cu o zi liberă; ordinea pornește cu Pull.', templates: ['PULL1', 'PUSH1', 'LEGS1', 'PULL2', 'PUSH2', 'LEGS2'] };
}

/** Table 8.1: hard sets a week, by level. Arms count isolation only. */
const VOLUME: Record<Level, Record<Muscle, [number, number]>> = {
  beginner: { chest: [8, 10], back: [10, 12], sideDelts: [6, 10], rearDelts: [3, 6], quads: [8, 10], hamstrings: [6, 10], glutes: [8, 12], calves: [3, 10], biceps: [3, 6], triceps: [3, 6], abs: [3, 10], traps: [0, 6] },
  intermediate: { chest: [8, 15], back: [10, 20], sideDelts: [8, 16], rearDelts: [4, 10], quads: [10, 15], hamstrings: [8, 12], glutes: [10, 20], calves: [6, 10], biceps: [6, 10], triceps: [6, 10], abs: [6, 10], traps: [3, 10] },
  advanced: { chest: [10, 20], back: [12, 22], sideDelts: [10, 20], rearDelts: [6, 12], quads: [10, 20], hamstrings: [8, 15], glutes: [10, 20], calves: [6, 15], biceps: [8, 20], triceps: [8, 20], abs: [6, 15], traps: [3, 10] },
};

/** A short program: half of Table 8.1 (rung 5). */
export const SHORT_MINUTES = 45;

export function volumeTargets(p: Pick<Profile, 'level' | 'minutes' | 'weak'>): Record<Muscle, [number, number]> {
  const base = VOLUME[p.level];
  return byMuscle((k): [number, number] => {
    let [lo, hi] = base[k];
    if (p.minutes <= SHORT_MINUTES) { lo = Math.ceil(lo / 2); hi = Math.ceil(hi / 2); }
    if (p.weak.includes(k) && p.level !== 'beginner') { lo = Math.round(lo * 1.2); hi = Math.round(hi * 1.3); }
    return [lo, hi];
  });
}

/** Exercises a pain area pushes back (rung 2: avoid what hurts; find a new entry point). */
const PAIN_AVOID: Record<Pain, string[]> = {
  shoulder: ['ohp', 'dip', 'bench', 'incline_bench', 'skull_crusher', 'bb_upright_row', 'cable_upright_row', 'db_pullover'],
  elbow: ['skull_crusher', 'db_skull', 'ez_curl', 'bb_curl', 'db_oh_ext'],
  lowback: ['deadlift', 'barbell_row', 'pendlay_row', 'good_morning', 'back_squat', 'front_squat', 'back_ext', 'bb_lunge', 'dragon_flag'],
  knee: ['bulgarian', 'db_lunge', 'bb_lunge', 'nordic', 'ghr', 'front_squat', 'back_squat'],
  hip: ['deadlift', 'bulgarian', 'db_lunge', 'bb_lunge'],
};

type Limits = Pick<Profile, 'equipment' | 'noAxial' | 'kneeSensitive' | 'avoid' | 'pain' | 'weightKg' | 'level'>;

/** From this body weight up, the lifts that move the whole body start too heavy for almost anyone. */
const HEAVY = 100;
const WHOLE_BODY = ['pull_up', 'chin_up', 'dip', 'ghr', 'nordic', 'hanging_leg_raise', 'dragon_flag'];

/** Too heavy to start with: chapter 4 sends whoever cannot do pull-ups yet to the machine. Without machines or cables
 *  there is nothing lighter to send them to, so it stays. */
export function tooHeavy(e: Exercise, p: Limits): boolean {
  if (!p.equipment.includes('machine') && !p.equipment.includes('cable')) return false;
  return p.weightKg >= HEAVY ? WHOLE_BODY.includes(e.id) : p.level === 'beginner' && (e.id === 'pull_up' || e.id === 'chin_up');
}

/** Equipment, dislikes, joints and pain: what no training log can change. */
export function ruledOut(e: Exercise, p: Limits): string {
  const have = new Set<Equipment>([...p.equipment, 'bodyweight']);
  if (!e.equipment.every((q) => have.has(q))) return 'nu ai echipamentul';
  if (p.avoid.includes(e.id)) return 'nu îl vrei în program';
  if (p.noAxial && e.axial) return 'fără greutate pe spate';
  if (p.kneeSensitive && e.kneeHeavy) return 'genunchi sensibili';
  const pain = p.pain.find((x) => PAIN_AVOID[x].includes(e.id));
  return pain ? `durere: ${PAIN_NAMES[pain].toLowerCase()}` : '';
}

/** Why an exercise does not suit the answers, or an empty string when it does. */
export const whyNot = (e: Exercise, p: Limits): string => ruledOut(e, p) || (tooHeavy(e, p) ? 'prea greu deocamdată la greutatea ta' : '');

export const usable = (e: Exercise, p: Limits): boolean => whyNot(e, p) === '';

export interface Prescription {
  reps: [number, number];
  earlyRpe: number;
  lastRpe: number;
  rest: [number, number];
  warmups: number;
}

/** A row of a book program as printed, next to the numbers the app works with. */
export interface BookLine {
  warmups: string;
  reps: string;
  early: string;
  last: string;
  rest: string;
  time: string;
  /** Why the exercise is not the printed one; empty when it is. */
  swapped: string;
}

export interface PlannedExercise extends Prescription {
  slotKey: string;
  exerciseId: string;
  role: Role;
  sets: number;
  technique: Technique | null;
  subs: string[];
  /** Agonist–antagonist pair: done back to back, 30–60 s between (rung 8). */
  superset: string | null;
  book?: BookLine;
  /** Sets on top of the program's own, or under them: a weak point, or the autopilot after a stall. */
  shift?: number;
}

export interface SessionPlan {
  id: string; name: string; focus: string; photo: string; weekday: number; exercises: PlannedExercise[]; minutes: number;
  /** The time range printed in the book, for its programs. */
  time?: string;
}

export const sessionTime = (s: SessionPlan) => (s.time ? `${s.time} min` : `~${s.minutes} min`);

export interface Program {
  split: SplitInfo;
  sessions: SessionPlan[];
  /** Weeks in a block, the last one a deload. */
  blockWeeks: number;
  volume: Record<Muscle, { sets: number; target: [number, number] }>;
  notes: string[];
  /** Set when the program is one of the twenty in the book. */
  book?: { n: number; days: number };
}

const SMALL: Muscle[] = ['sideDelts', 'rearDelts', 'calves', 'abs', 'traps'];

/** Rungs 3, 7 and 8 for one exercise in its role. */
export function prescribe(e: Exercise, role: Role, goal: Goal, level: Level): Prescription {
  const machineLike = e.equipment.includes('machine') || e.equipment.includes('cable') || e.equipment.includes('db');
  const small = SMALL.some((m) => (e.targets[m] ?? 0) > 0);
  // the deadlift is the most draining lift: fewer reps and further from failure (chapter 15's programs)
  if (e.timed) return { reps: [15, 60], earlyRpe: 8, lastRpe: 9, rest: [1, 2], warmups: 0 };
  if (e.id === 'deadlift') return { reps: goal === 'strength' ? [3, 5] : [5, 8], earlyRpe: 6, lastRpe: 7, rest: [3, 5], warmups: 3 };
  if (role === 'primary') {
    const reps: [number, number] = goal === 'strength' ? [3, 5] : level === 'beginner' || machineLike ? [8, 10] : [6, 8];
    return { reps, earlyRpe: 7, lastRpe: 8, rest: [3, 5], warmups: e.equipment.includes('barbell') ? 3 : 2 };
  }
  if (role === 'secondary') {
    const reps: [number, number] = goal === 'strength' ? [6, 8] : machineLike ? [8, 12] : [8, 10];
    return { reps, earlyRpe: 8, lastRpe: level === 'beginner' ? 8 : 9, rest: [2, 3], warmups: 1 };
  }
  const reps: [number, number] = goal === 'strength' ? [10, 12] : small ? [12, 20] : [10, 15];
  return { reps, earlyRpe: level === 'beginner' ? 8 : 9, lastRpe: level === 'beginner' ? 9 : 10, rest: [1, 2], warmups: 0 };
}

/** Beginners start on machines and cables (chapter 15): stable, easy to learn, light on warm-ups. */
const beginnerRank = (e: Exercise) => (e.equipment.includes('machine') || e.equipment.includes('cable') ? 0 : e.equipment.includes('db') ? 1 : 2);

/** The exercise of a slot, `here` being those the session already has, and what could stand in for it, the closest first. */
function pickExercise(slot: Slot, p: Profile, used: Set<string>, here: Set<string>): { id: string; others: string[] } | null {
  const ok = slot.options.map((id) => exerciseById(id)).filter((e): e is Exercise => !!e && usable(e, p) && !here.has(e.id));
  if (p.level === 'beginner') ok.sort((a, b) => beginnerRank(a) - beginnerRank(b));
  if (!ok.length) {
    const pattern = exerciseById(slot.options[0]!)?.pattern;
    const fallback = EXERCISES.filter((e) => e.pattern === pattern && !byHandOnly(e) && usable(e, p) && !here.has(e.id));
    if (!fallback.length) return null;
    ok.push(...fallback);
  }
  // a fresh exercise only among the equally suitable ones: a beginner keeps the leg press rather than a goblet squat
  // and a goblet squat stands in for a loaded one only when nothing else is left: the dumbbells run out too soon
  const light = (e: Exercise) => (slot.role !== 'isolation' && e.pattern === 'squat' && e.equipment.includes('db') && p.dbMax < 40 ? 3 : 0);
  const rank = (e: Exercise) => (p.level === 'beginner' ? beginnerRank(e) : 0) + light(e);
  ok.sort((a, b) => light(a) - light(b));
  const best = rank(ok[0]!);
  const fresh = ok.find((e) => rank(e) === best && !used.has(e.id)) ?? ok[0]!;
  const alike = EXERCISES.filter((e) => e.pattern === fresh.pattern && !byHandOnly(e) && usable(e, p));
  return { id: fresh.id, others: [...new Set([...ok, ...alike].map((e) => e.id))].filter((id) => id !== fresh.id) };
}

/** A rest as it is said: under a minute in seconds, as between the halves of a superset. */
export function restOf(x: PlannedExercise): { value: string; unit: 'min' | 's' } {
  const [lo, hi] = x.rest, printed = /^(.*?) ?(min|s)$/.exec(x.book?.rest ?? '');
  if (x.book) return { value: printed?.[1] ?? x.book.rest, unit: printed?.[2] === 's' ? 's' : 'min' };
  return hi <= 1 ? { value: `${lo * 60}–${hi * 60}`, unit: 's' } : { value: `${lo}–${hi}`, unit: 'min' };
}

/** Most sets end up near the short end of the rest range; the long end is for the hardest ones. */
const restTypical = (r: [number, number]) => r[0] + (r[1] - r[0]) * 0.25;

/** Minutes for a session: a 5-minute general warm-up, ramp sets, and work plus rest (supersets share their rest). */
export function sessionMinutes(list: PlannedExercise[]): number {
  let m = 5;
  for (const x of list) {
    const rest = x.superset ? 0.75 : restTypical(x.rest);
    m += x.warmups * 1 + x.sets * (0.75 + rest);
  }
  return Math.round(m);
}

export function weeklyVolume(sessions: SessionPlan[]): Record<Muscle, number> {
  const v = byMuscle(() => 0);
  for (const ss of sessions) for (const x of ss.exercises) {
    const e = exerciseById(x.exerciseId);
    if (!e) continue;
    for (const m of MUSCLES) v[m] += x.sets * (e.targets[m] ?? 0);
  }
  return byMuscle((m) => Math.round(v[m] * 10) / 10);
}

export const mainMuscle = (x: PlannedExercise): Muscle | null => {
  const e = exerciseById(x.exerciseId);
  if (!e) return null;
  const top = [...MUSCLES].sort((a, b) => (e.targets[b] ?? 0) - (e.targets[a] ?? 0))[0];
  return top && (e.targets[top] ?? 0) >= 0.75 ? top : null;
};

/** Weeks in a block, deload included (rung 10: build 4–8 weeks; advanced lifters deload more often). */
export const blockLength = (level: Level) => (level === 'beginner' ? 8 : level === 'intermediate' ? 6 : 5);

export function generate(p: Profile, swaps: Record<string, string> = {}): Program {
  const split = pickSplit(p.days, p.level);
  const weekdays = [...p.weekdays].sort((a, b) => a - b);
  // variety from day to day, the same from week to week (rung 2): an exercise is reused only when nothing else fits
  const used = new Set<string>();
  const sessions: SessionPlan[] = split.templates.map((tid, i) => {
    const t = T[tid]!;
    const exercises: PlannedExercise[] = [];
    // the log keeps one line per exercise and day, so no session has the same one twice: the user's picks first, the rest around them
    const here = new Set<string>();
    const byHand = t.slots.map((slot, j) => {
      const e = exerciseById(swaps[`${tid}:${j}`] ?? '');
      // a swap saved for another movement (an older template) does not carry over
      if (!e || here.has(e.id) || ruledOut(e, p) || !slot.options.some((id) => id === e.id || exerciseById(id)?.pattern === e.pattern)) return undefined;
      here.add(e.id);
      return e;
    });
    t.slots.forEach((slot, j) => {
      const own = byHand[j], pick = pickExercise(slot, p, used, here), e = own ?? exerciseById(pick?.id ?? '');
      if (!e) return;
      used.add(e.id); here.add(e.id);
      exercises.push({
        slotKey: `${tid}:${j}`, exerciseId: e.id, role: slot.role, sets: slot.sets, technique: null,
        subs: pick ? [pick.id, ...pick.others] : [], superset: slot.pair ?? null,
        ...prescribe(e, slot.role, p.goal, p.level),
        ...(e.reps ? { reps: e.reps } : {}),
      });
    });
    for (const x of exercises) x.subs = x.subs.filter((id) => !here.has(id)).slice(0, 2);
    // a weak point goes first among the isolation work (rung 2: weak points earlier in the session)
    exercises.sort((a, b) => {
      if (a.role !== 'isolation' || b.role !== 'isolation') return 0;
      const wa = p.weak.includes(mainMuscle(a) ?? 'abs') ? 0 : 1, wb = p.weak.includes(mainMuscle(b) ?? 'abs') ? 0 : 1;
      return wa - wb;
    });
    // supersets only when both halves survived and the session is pressed for time
    const pairs = exercises.filter((x) => x.superset);
    if (pairs.length !== 2 || p.minutes > 60) for (const x of pairs) x.superset = null;
    return { id: tid, name: t.name, focus: t.focus, photo: t.photo, weekday: weekdays[i] ?? i, exercises, minutes: 0 };
  }).filter((ss) => ss.exercises.length > 0);

  const target = volumeTargets(p);
  // sets toward the range of Table 8.1: up to 4 on one exercise, never under 2
  for (let pass = 0; pass < 60; pass++) {
    const vol = weeklyVolume(sessions);
    let changed = false;
    for (const m of MUSCLES) {
      const [lo, hi] = target[m];
      const own = sessions.flatMap((ss) => ss.exercises).filter((x) => mainMuscle(x) === m);
      if (vol[m] < lo) {
        const room = own.filter((x) => x.sets < 4).sort((a, b) => a.sets - b.sets)[0];
        if (room) { room.sets++; changed = true; }
      } else if (vol[m] > hi + 1) {
        const big = own.filter((x) => x.sets > 2).sort((a, b) => b.sets - a.sets)[0];
        if (big) { big.sets--; changed = true; }
      }
    }
    if (!changed) break;
  }

  // the session has to fit the time: isolation sets go first, then secondary sets, then the last isolation exercise
  for (const ss of sessions) {
    for (let guard = 0; guard < 30 && sessionMinutes(ss.exercises) > p.minutes; guard++) {
      const iso = ss.exercises.filter((x) => x.role === 'isolation' && x.sets > 2).sort((a, b) => b.sets - a.sets)[0];
      // the first lift of the day is the last to lose a set
      const compound = [...ss.exercises].reverse().filter((x) => x.role !== 'isolation' && x.sets > 2).sort((a, b) => b.sets - a.sets);
      const sec = compound.find((x) => x.role === 'secondary') ?? compound[0];
      if (iso) iso.sets--;
      else if (sec) sec.sets--;
      else {
        const rev = [...ss.exercises].reverse();
        const last = rev.find((x) => x.role === 'isolation' && !p.weak.includes(mainMuscle(x) ?? 'abs'))
          ?? rev.find((x) => x.role === 'isolation')
          ?? (ss.exercises.length > 3 ? rev.find((x) => x.role === 'secondary') : undefined);
        if (!last) break;
        ss.exercises.splice(ss.exercises.indexOf(last), 1);
      }
    }
    // a pair shares its rest (rung 8); the half left alone when the other made room for the time is done on its own
    const halves = ss.exercises.filter((x) => x.superset);
    for (const x of halves) { if (halves.length > 1) x.rest = [0.5, 1]; else x.superset = null; }
    ss.minutes = sessionMinutes(ss.exercises);
  }

  // rung 9: two isolation exercises a day at most, the weak points first, as the programs of chapter 15 do it; each is the
  // day's last one for its muscle, so nothing after it pays for the reps past failure
  for (const ss of sessions) {
    const lastFor = (x: PlannedExercise) => ss.exercises.filter((y) => mainMuscle(y) === mainMuscle(x)).at(-1) === x;
    const picks = ss.exercises.filter((x) => x.role === 'isolation' && lastFor(x)).flatMap((x) => {
      const e = exerciseById(x.exerciseId), t = e ? ownTechnique(e, p.level) : null;
      return t ? [{ x, t }] : [];
    });
    for (const { x, t } of picks.slice(0, 2)) x.technique = t;
  }

  const vol = weeklyVolume(sessions);
  const volume = byMuscle((m) => ({ sets: vol[m], target: target[m] }));

  const notes: string[] = [];
  const none = MUSCLES.filter((m) => target[m][0] > 0 && !sessions.some((ss) => ss.exercises.some((x) => (exerciseById(x.exerciseId)?.targets[m] ?? 0) > 0)));
  if (none.length) notes.push(`Cu răspunsurile tale, biblioteca nu are exerciții pentru: ${none.map((m) => MUSCLE_NAMES[m].toLowerCase()).join(', ')}. Dacă mai ai ceva la îndemână, chiar și o pereche de gantere, bifează în chestionar.`);
  if (p.minutes <= SHORT_MINUTES) notes.push('Program scurt: volumul este jumătate din tabel, cum recomandă cartea pentru antrenamentele eficiente în timp.');
  if (p.weak.length) notes.push(p.level === 'beginner' ? 'Punctele slabe vin primele între exercițiile de izolare; volumul rămâne cel de începător.' : 'Punctele slabe primesc cu 20–30% mai mult volum și vin primele între exercițiile de izolare.');
  if (p.noAxial) notes.push('Fără bară pe spate: în loc de Back Squat ai Leg Press și variante cu gantere.');
  if (p.kneeSensitive) notes.push('Genunchi sensibili: fără sărituri, Lunge sau Bulgarian Split Squat; Leg Extension rămâne, e sigur.');
  if (p.equipment.includes('db') && p.dbMax < 40) notes.push(`Ganterele merg până la ${p.dbMax} kg: când le depășești, progresul trece pe repetări, coborâre lentă și pauză în întindere.`);
  return { split, sessions, blockWeeks: blockLength(p.level), volume, notes };
}

export interface WeekPlan { week: number; block: number; deload: boolean; label: string }

/** Where today falls in the blocks that started on `start` (a Monday). */
export function weekOf(start: string, today: string, blockWeeks: number): WeekPlan {
  const days = Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 864e5);
  const n = Math.max(0, Math.floor(days / 7));
  const week = (n % blockWeeks) + 1;
  const block = Math.floor(n / blockWeeks) + 1;
  const deload = week === blockWeeks;
  const label = deload ? 'Săptămână de descărcare' : week === 1 ? 'Săptămâna de intrare' : week === blockWeeks - 1 ? 'Săptămâna de vârf' : 'Construcție';
  return { week, block, deload, label };
}

/** The first day of the block `today` falls in. */
export const blockStart = (start: string, today: string, blockWeeks: number) => addDays(start, (weekOf(start, today, blockWeeks).block - 1) * blockWeeks * 7);

/** An RPE as printed, two points lower: "~7-8" becomes "~5-6". */
const easier = (rpe: string) => rpe.replace(/\d+/g, (d) => String(Number(d) - 2));

/** The week's version of an exercise: the first week eases in by 1 RPE, the deload cuts sets by ~40% and RPE by 2
 *  (rung 10), the peak week takes isolation to failure. */
export function forWeek(x: PlannedExercise, w: WeekPlan, blockWeeks: number): PlannedExercise {
  if (w.deload) {
    const book = x.book ? { ...x.book, early: easier(x.book.early), last: easier(x.book.last) } : undefined;
    return { ...x, sets: Math.max(1, Math.round(x.sets * 0.6)), earlyRpe: x.earlyRpe - 2, lastRpe: x.lastRpe - 2, technique: null, ...(book ? { book } : {}) };
  }
  // the book's tables stay as printed from week to week: progress comes from reps and load
  if (x.book) return x;
  if (w.week === 1) return { ...x, earlyRpe: x.earlyRpe - 1, lastRpe: x.lastRpe - 1, technique: null };
  if (w.week === blockWeeks - 1 && x.role === 'isolation') return { ...x, lastRpe: 10 };
  return x;
}

/** Specific warm-up sets for a working weight (rung 1, Sustainability chapter). `least`: the empty bar, for a barbell lift. */
export function warmupSets(workKg: number, count: number, step = 2.5, least = 0): { kg: number; reps: string }[] {
  const plans: Record<number, [number, string][]> = {
    1: [[0.6, '6–10']],
    2: [[0.5, '6–10'], [0.7, '4–6']],
    3: [[0.45, '6–10'], [0.65, '4–6'], [0.85, '3–4']],
    4: [[0.45, '6–10'], [0.6, '4–6'], [0.75, '3–5'], [0.85, '2–4']],
  };
  const plan = plans[Math.min(4, Math.max(1, count))] ?? [];
  const r = (v: number) => (step > 0 ? Math.round(v / step) * step : Math.round(v));
  const ramp = count <= 0 ? [] : plan.map(([pct, reps]) => ({ kg: Math.max(least, r(workKg * pct)), reps }));
  // under a light working weight there is room for fewer steps
  return ramp.filter((s, i) => s.kg > 0 && s.kg < workKg && s.kg !== ramp[i - 1]?.kg);
}
