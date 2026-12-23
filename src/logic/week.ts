/* The week as it really goes: a session not done on its day moves by itself, in the order of the program, with a day in
   between when two sessions share their muscles. Chapter 3 lets the day slide as long as the week gets finished; chapter 2
   asks for 2–4 days before a muscle works hard again. Pure. */
import { byMuscle, exerciseById, MUSCLES, type Muscle } from '../data/exercises.ts';
import { addDays } from './dates.ts';
import type { SessionPlan } from './generator.ts';

/** `date` is empty for a session that no longer fits before Sunday. */
export interface DayPlan { id: string; date: string; done: boolean; moved: boolean }

/** The muscles a session works hard: three direct sets or more. */
export function worked(s: SessionPlan): Muscle[] {
  const sets = byMuscle(() => 0);
  for (const x of s.exercises) for (const m of MUSCLES) if ((exerciseById(x.exerciseId)?.targets[m] ?? 0) >= 0.75) sets[m] += x.sets;
  return MUSCLES.filter((m) => sets[m] >= 3);
}

export function sameMuscles(a: SessionPlan, b: SessionPlan): boolean {
  const x = worked(a), y = worked(b), both = x.filter((m) => y.includes(m)).length;
  return both > 0 && both / Math.min(x.length, y.length) >= 0.5;
}

interface Layout { dates: Record<string, string>; score: number }
interface Last { id: string; date: string }

/** `done`: the date each session was done on this week. `last`: the latest session done, this week or before. */
export function planWeek(sessions: SessionPlan[], monday: string, today: string, done: Record<string, string>, last: Last | null): DayPlan[] {
  const sunday = addDays(monday, 6);
  const own = (s: SessionPlan) => addDays(monday, s.weekday);
  const open = sessions.filter((s) => !done[s.id]);

  // every session fitted is worth 1; the same muscles two days running, when the program itself does not ask for it, cost 0.6
  const lay = (i: number, prev: Last | null): Layout => {
    const s = open[i];
    if (!s) return { dates: {}, score: 0 };
    const free = prev && prev.date >= today ? addDays(prev.date, 1) : today;
    const first = own(s) > free ? own(s) : free;
    const before = prev ? sessions.find((x) => x.id === prev.id) : undefined;
    const tired = prev != null && before != null && first === addDays(prev.date, 1) && s.weekday - before.weekday !== 1 && sameMuscles(before, s);
    const at = (date: string, cost: number): Layout => {
      if (date > sunday) return { dates: {}, score: 0 };
      const rest = lay(i + 1, { id: s.id, date });
      return { dates: { ...rest.dates, [s.id]: date }, score: rest.score + 1 - cost };
    };
    const now = at(first, tired ? 0.6 : 0), later = tired ? at(addDays(first, 1), 0) : now;
    return later.score > now.score ? later : now;
  };

  const { dates } = lay(0, last);
  return sessions.map((s) => {
    const date = done[s.id] ?? dates[s.id] ?? '';
    return { id: s.id, date, done: !!done[s.id], moved: date !== own(s) };
  });
}
