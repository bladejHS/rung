/* Rung 9 in the program: the technique the app puts on an exercise by itself, the user's own choice, and the lighter weight
   of a dropset. Pure. */
import { exerciseById, type Exercise, type Technique } from '../data/exercises.ts';
import { TECHNIQUES } from '../data/techniques.ts';
import type { Program } from './generator.ts';
import type { Level } from './profile.ts';
import { loadOf } from './progress.ts';

/** What the app may use at each level (chapter 12): nothing in the first year or two, cheating only when advanced, and
 *  never something that needs a partner. */
const OWN: Record<Level, Technique[]> = { beginner: [], intermediate: ['lengthened', 'drop', 'myo', 'stretch'], advanced: ['lengthened', 'drop', 'myo', 'stretch', 'cheat'] };

export const ownTechnique = (e: Exercise, level: Level): Technique | null => e.techniques.find((t) => OWN[level].includes(t)) ?? null;

/** The user's choices, by exercise: a technique, or NONE to keep the last set plain. */
export type Chosen = Record<string, string>;
export const NONE = 'none';

/** The technique chosen for an exercise, null for none at all, undefined when the program decides. */
export function chosenFor(e: Exercise, chosen: Chosen): Technique | null | undefined {
  const v = chosen[e.id];
  return v === NONE ? null : e.techniques.find((t) => t === v && TECHNIQUES[t].last);
}

export function withChosen(prog: Program, chosen: Chosen): Program {
  if (!Object.keys(chosen).length) return prog;
  const sessions = prog.sessions.map((s) => ({ ...s, exercises: s.exercises.map((x) => {
    const e = exerciseById(x.exerciseId), t = e ? chosenFor(e, chosen) : undefined;
    return t === undefined ? x : { ...x, technique: t };
  }) }));
  return { ...prog, sessions };
}

/** The weight of a dropset: 20–30% less, as near to a quarter as the exercise's steps allow, and the lighter one of two as
 *  near. The machine that helps gives more help. Null while the weight is unknown or has nothing under it. */
export function dropTo(e: Exercise, kg: number, bodyKg: number): number | null {
  if (kg <= 0 || e.step <= 0) return null;
  if (e.assisted) {
    const load = loadOf(e, kg, bodyKg);
    return load > 0 ? Math.max(kg + e.step, Math.round((bodyKg - load * 0.75) / e.step) * e.step) : null;
  }
  const next = Math.min(kg - e.step, Math.ceil((kg * 0.75) / e.step - 0.5) * e.step);
  return next > 0 ? next : null;
}
