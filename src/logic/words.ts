/* Romanian counting: from twenty on, and at the round hundreds, the noun takes "de". */

/** "o zi" is the caller's; here "1 zi", "4 zile", "20 de zile". */
export const many = (n: number, one: string, more: string) => (n === 1 ? `${n} ${one}` : `${n} ${n % 100 >= 20 || (n > 0 && n % 100 === 0) ? 'de ' : ''}${more}`);

/** The words after a number that is written apart: "serie", "serii", "de serii". */
export const noun = (n: number, one: string, more: string) => many(n, one, more).slice(String(n).length + 1);

/** A range or an open number, with the noun of its last number: "8–10 repetări", "45–82 de repetări", "30+ de repetări". */
export const upTo = (text: string, more: string) => `${text} ${noun(Number(/\d+(?=\D*$)/.exec(text)?.[0] ?? 0), more, more)}`;
