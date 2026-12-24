/* What to lift the next time an exercise comes: the step the log asks for, or 10% less in a deload and after more than three
   weeks without it. The session shows it and the review of the day promises it, so both take it from here. Pure. */
import type { Exercise } from '../data/exercises.ts';
import { many } from './autopilot.ts';
import { daysBetween } from './dates.ts';
import type { PlannedExercise } from './generator.ts';
import type { Profile } from './profile.ts';
import { easeOff, suggestNext, type Done, type Suggestion } from './progress.ts';

/** `x` is the exercise as the week of `date` asks for it, `usual` as an ordinary week has it. */
export function nextTime(e: Exercise, x: PlannedExercise, usual: PlannedExercise, before: Done | undefined, date: string, deload: boolean, p: Pick<Profile, 'weightKg' | 'dbMax'>): Suggestion {
  const away = before ? daysBetween(before.date, date) : 0;
  if (before && deload) return easeOff(e, usual, before.sets, p, 'Descărcare');
  if (before && away > 21) return easeOff(e, usual, before.sets, p, `După ${many(Math.floor(away / 7), 'săptămână', 'săptămâni')} fără exercițiul acesta`);
  return suggestNext(e, x, before?.sets, p.dbMax);
}
