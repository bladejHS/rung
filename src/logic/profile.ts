/* The questionnaire's answers: everything the program, the cardio and the progress checks are built from. */
import type { Equipment, Muscle } from '../data/exercises.ts';

export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Goal = 'fatloss' | 'muscle' | 'strength';
export type Pain = 'shoulder' | 'elbow' | 'lowback' | 'knee' | 'hip';
export type Job = 'desk' | 'light' | 'standing' | 'physical';
export type CardioKind = 'bike' | 'rower' | 'incline' | 'elliptical' | 'airbike' | 'swim' | 'walk';

export interface Profile {
  name: string;
  /** Why they train, in their own words: the top of the goal hierarchy (chapter 3), kept in sight on Azi. */
  why: string;
  /** Body weight, kg: what pull-ups, dips and the assisted machine really lift. */
  weightKg: number;
  level: Level;
  goal: Goal;
  days: number;
  /** Training weekdays, 0 = Monday. */
  weekdays: number[];
  minutes: number;
  equipment: Equipment[];
  /** The heaviest dumbbell at hand, kg. */
  dbMax: number;
  kneeSensitive: boolean;
  noAxial: boolean;
  pain: Pain[];
  /** Exercise ids the user does not want. */
  avoid: string[];
  weak: Muscle[];
  cardio: CardioKind[];
  /** Hours slept on a usual night, used until enough nights are noted. */
  sleepH: number;
  /** How active the days are: the more, the less cardio is needed. */
  job: Job;
}

export const LEVEL_NAMES: Record<Level, string> = { beginner: 'Începător', intermediate: 'Intermediar', advanced: 'Avansat' };
export const GOAL_NAMES: Record<Goal, string> = { fatloss: 'Slăbire cu mușchii păstrați', muscle: 'Masă musculară', strength: 'Forță' };
export const PAIN_NAMES: Record<Pain, string> = { shoulder: 'Umeri', elbow: 'Coate', lowback: 'Spate jos', knee: 'Genunchi', hip: 'Șold' };
export const JOB_NAMES: Record<Job, string> = { desk: 'Birou, puțină mișcare', light: 'Birou și mers zilnic', standing: 'În picioare, activ', physical: 'Muncă fizică grea' };
export const CARDIO_NAMES: Record<CardioKind, string> = {
  bike: 'Bicicletă', rower: 'Aparat de vâslit', incline: 'Mers pe bandă înclinată', elliptical: 'Eliptică', airbike: 'AirBike', swim: 'Înot', walk: 'Mers afară',
};

/** The usual training days for a count (rung 6): rest falls between the hard days. */
export function defaultWeekdays(days: number): number[] {
  const map: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 3, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
  return map[days] ?? [0, 2, 4];
}

export function blankProfile(): Profile {
  return {
    name: '', why: '', weightKg: 80, level: 'beginner', goal: 'muscle', days: 4,
    weekdays: defaultWeekdays(4), minutes: 60, equipment: ['barbell', 'db', 'cable', 'machine', 'bodyweight', 'pullup', 'bench'],
    dbMax: 40, kneeSensitive: false, noAxial: false, pain: [], avoid: [], weak: [], cardio: ['bike', 'incline'], sleepH: 7, job: 'desk',
  };
}

export const PAINS: Pain[] = ['shoulder', 'elbow', 'lowback', 'knee', 'hip'];
export const JOBS: Job[] = ['desk', 'light', 'standing', 'physical'];
export const CARDIOS: CardioKind[] = ['bike', 'rower', 'incline', 'elliptical', 'airbike', 'swim', 'walk'];
