/* What NUTRIX reads from RUNG: the training of last week, this one and the next two, day by day, what was really done, the
   nights slept and where strength is going. Same shape as HYBRID's feed, with NUTRIX's kinds: workout, run, walk. Pure. */
import { bigLifts } from './autopilot.ts';
import { planCardio } from './cardio.ts';
import { addDays, mondayOf, weekdayOf } from './dates.ts';
import { forWeek, mainMuscle, sessionMinutes, type Program, type SessionPlan, type WeekPlan } from './generator.ts';
import { CARDIO_NAMES, type CardioKind, type Profile } from './profile.ts';
import { historyOf, strengthChange } from './progress.ts';
import type { SessionLog } from './store.ts';
import { worked, type DayPlan } from './week.ts';

export interface FeedSession { id: string; name: string; kind: 'workout' | 'run' | 'walk'; min: number }
export interface FeedLog { block: string; name: string; kind: FeedSession['kind']; min: number; rpe?: number }
export interface FeedDay { title: string; rest: boolean; easy: boolean; sessions: FeedSession[] }
export interface Feed { v: 1; today: string; start: string; days: Record<string, FeedDay>; log: Record<string, FeedLog[]>; sleep: Record<string, number>;
  /** The big lifts, %: the last four weeks against the four before. */
  strength: number | null }

export interface FeedInput {
  today: string; start: string; profile: Profile; program: Program;
  /** This week's sessions on the days they really fall on. */
  plan: DayPlan[];
  weekAt: (date: string) => WeekPlan;
  logs: SessionLog[];
  cardio: Record<string, number>;
  sleep: Record<string, number>;
  /** Fatigue shows this week: one cardio session fewer. */
  tired: boolean;
}

const KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const key = (date: string) => KEYS[weekdayOf(date)] ?? 'mon';
const LEGS = ['quads', 'hamstrings', 'glutes', 'calves'];

/** Half of the sets or more on the legs: NUTRIX counts a long leg day as a high one, and a full-body day by its minutes. */
export function legDay(s: SessionPlan): boolean {
  let legs = 0, all = 0;
  for (const x of s.exercises) { all += x.sets; if (LEGS.includes(mainMuscle(x) ?? '')) legs += x.sets; }
  return all > 0 && legs / all >= 0.5;
}

/** The session's minutes that week: the lighter week cuts sets, so it is shorter too. */
export function minutesIn(s: SessionPlan, w: WeekPlan, blockWeeks: number): number {
  const full = sessionMinutes(s.exercises), now = sessionMinutes(s.exercises.map((x) => forWeek(x, w, blockWeeks)));
  return Math.round(s.minutes * (full > 0 ? now / full : 1));
}

const lift = (s: SessionPlan, date: string, w: WeekPlan, blockWeeks: number): FeedSession =>
  ({ id: `${key(date)}-${legDay(s) ? 'lower' : 'lift'}-${s.id}`, name: s.name, kind: 'workout', min: minutesIn(s, w, blockWeeks) });

/** Ids carry no machine names: NUTRIX reads "bike" in one as a stroll. */
const ride = (kind: CardioKind, date: string, min: number): FeedSession =>
  ({ id: `${key(date)}-c-z2`, name: `Cardio ușor, ${CARDIO_NAMES[kind].toLowerCase()}`, kind: kind === 'walk' ? 'walk' : 'run', min });

/** A finished session: its minutes follow the sets really done. */
function finished(l: SessionLog, x: FeedInput): { plan: FeedSession; log: FeedLog } {
  const s = x.program.sessions.find((q) => q.id === l.sessionId), week = { ...x.weekAt(l.date), deload: l.light };
  const sets = l.entries.flatMap((e) => e.sets).filter((q) => q.reps > 0);
  // a session of an earlier program: about three minutes a set, after the warm-up
  const plan: FeedSession = s ? lift(s, l.date, week, x.program.blockWeeks) : { id: `${key(l.date)}-lift-${l.sessionId}`, name: 'Antrenament de forță', kind: 'workout', min: 5 + sets.length * 3 };
  const asked = s ? s.exercises.reduce((n, q) => n + forWeek(q, week, x.program.blockWeeks).sets, 0) : sets.length;
  const rated = sets.flatMap((q) => (q.rpe ? [q.rpe] : []));
  const rpe = rated.length ? Math.round(rated.reduce((a, b) => a + b, 0) / rated.length) : 0;
  const min = Math.round(plan.min * (asked > 0 ? Math.min(1, sets.length / asked) : 0));
  return { plan, log: { block: plan.id, name: plan.name, kind: plan.kind, min, ...(rpe ? { rpe } : {}) } };
}

export function buildFeed(x: FeedInput): Feed {
  const monday = mondayOf(x.today), days: Feed['days'] = {}, log: Feed['log'] = {};
  const byId = new Map(x.program.sessions.map((s) => [s.id, s]));
  const hitsLegs = (s: SessionPlan | undefined) => !!s && worked(s).some((m) => m === 'quads' || m === 'hamstrings' || m === 'glutes');
  for (let n = -1; n < 3; n++) {
    const mon = addDays(monday, n * 7), sunday = addDays(mon, 6), w = x.weekAt(n === 0 ? x.today : mon);
    const made = x.logs.filter((l) => l.done && l.date >= mon && l.date <= sunday);
    // last week is what was done; the weeks to come follow the program's own days
    const open: { date: string; s: SessionPlan }[] = n < 0 ? []
      : n === 0 ? x.plan.flatMap((d) => { const s = byId.get(d.id); return s && d.date && !d.done ? [{ date: d.date, s }] : []; })
      : x.program.sessions.map((s) => ({ date: addDays(mon, s.weekday), s }));
    const training = [...made.map((l) => ({ date: l.date, legs: hitsLegs(byId.get(l.sessionId)) })), ...open.map((o) => ({ date: o.date, legs: hitsLegs(o.s) }))];
    const cardio = planCardio(x.profile, training, mon, n > 0 ? mon : x.today, x.cardio, w, n === 0 && x.tired);
    for (let i = 0; i < 7; i++) {
      const date = addDays(mon, i), did = made.filter((l) => l.date === date).map((l) => finished(l, x)), c = cardio.find((q) => q.date === date);
      const done = did.map((d) => d.log);
      const sessions = [...did.map((d) => d.plan), ...open.filter((o) => o.date === date).map((o) => lift(o.s, date, w, x.program.blockWeeks))];
      const lifts = sessions.length > 0;
      if (c) {
        const r = ride(c.kind, date, c.minutes);
        sessions.push(r);
        if (c.done) done.push({ block: r.id, name: r.name, kind: r.kind, min: r.min });
      }
      days[date] = { title: sessions.map((s) => s.name).join(' + ') || 'Odihnă', rest: !sessions.length, easy: !!c && !lifts, sessions };
      if (done.length) log[date] = done;
    }
  }
  const since = addDays(monday, -7);
  const strength = strengthChange(bigLifts(x.program).map(({ e }) => historyOf(e, x.logs, x.profile.weightKg)), x.today);
  return { v: 1, today: x.today, start: x.start, days, log, sleep: Object.fromEntries(Object.entries(x.sleep).filter(([d]) => d >= since)), strength };
}
