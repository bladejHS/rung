/* Calendar days as "YYYY-MM-DD"; a week starts on Monday. Pure. */
const noon = (date: string) => Date.parse(`${date}T12:00:00Z`);

export const addDays = (date: string, n: number) => new Date(noon(date) + n * 864e5).toISOString().slice(0, 10);
export const weekdayOf = (date: string) => (new Date(noon(date)).getUTCDay() + 6) % 7;
export const mondayOf = (date: string) => addDays(date, -weekdayOf(date));

/** Whole days from `a` to `b`; negative when `b` comes first. */
export const daysBetween = (a: string, b: string) => Math.round((noon(b) - noon(a)) / 864e5);

export const dateRo = (d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('ro-RO', opts);
