/* The questionnaire's answers: everything the program, the progress checks and the nutrition numbers are built from. */
import type { Equipment, Muscle } from '../data/exercises.ts';

export type Sex = 'm' | 'f';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Goal = 'fatloss' | 'recomp' | 'muscle' | 'strength';
export type Pain = 'shoulder' | 'elbow' | 'lowback' | 'knee' | 'hip';
export type Job = 'desk' | 'light' | 'standing' | 'physical';
export type CardioKind = 'bike' | 'rower' | 'incline' | 'elliptical' | 'airbike' | 'swim' | 'walk';

export interface Profile {
  name: string;
  /** Why they train, in their own words: the top of the goal hierarchy (chapter 3), kept in sight on Azi. */
  why: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  /** Body fat %, an estimate; null when unknown. */
  bf: number | null;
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
  sleepH: number;
  job: Job;
  /** A slow metabolism the user knows of: the low end of each multiplier range of Table 14.1. */
  slow: boolean;
  /** Goal body weight, kg, or null. */
  goalKg: number | null;
}

export const LEVEL_NAMES: Record<Level, string> = { beginner: 'Începător', intermediate: 'Intermediar', advanced: 'Avansat' };
export const GOAL_NAMES: Record<Goal, string> = { fatloss: 'Slăbire cu mușchii păstrați', recomp: 'Recompoziție', muscle: 'Masă musculară', strength: 'Forță' };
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
    name: '', why: '', sex: 'm', age: 25, heightCm: 180, weightKg: 80, bf: null, level: 'beginner', goal: 'muscle', days: 4,
    weekdays: defaultWeekdays(4), minutes: 60, equipment: ['barbell', 'db', 'cable', 'machine', 'bodyweight', 'pullup', 'bench'],
    dbMax: 40, kneeSensitive: false, noAxial: false, pain: [], avoid: [], weak: [], cardio: ['bike', 'incline'], sleepH: 7, job: 'desk', slow: false, goalKg: null,
  };
}

export const PAINS: Pain[] = ['shoulder', 'elbow', 'lowback', 'knee', 'hip'];
export const JOBS: Job[] = ['desk', 'light', 'standing', 'physical'];
export const CARDIOS: CardioKind[] = ['bike', 'rower', 'incline', 'elliptical', 'airbike', 'swim', 'walk'];
