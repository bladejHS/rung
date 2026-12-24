/* Rung 9: the eight techniques of chapter 12 in the app's own words, and how each one is done on a given exercise: where
   the stretched half is, where to hold, how far to lean, what a partner does. */
import type { Exercise, Pattern, Technique } from './exercises.ts';

export interface Guide {
  name: string;
  /** Its name in the book. */
  en: string;
  /** What it adds, in a few words. */
  line: string;
  /** Goes past the end of the last set. The others belong between sets or to every rep, so no set is marked with them. */
  last: boolean;
  why: string;
  where: string;
}

export const TECHNIQUES: Record<Technique, Guide> = {
  lengthened: {
    name: 'Parțiale în întindere', en: 'Lengthened Partials', line: 'Încă 4–5 jumătăți de repetare', last: true,
    why: 'Are cele mai bune dovezi dintre toate: partea întinsă a mișcării construiește mai mult decât cea strânsă.',
    where: 'Cel mai bine la Leg Curl și la spate, apoi la biceps și umerii laterali.',
  },
  drop: {
    name: 'Dropset', en: 'Dropset', line: 'Mai puțină greutate, încă 3–5 repetări', last: true,
    why: 'Crește mușchiul la fel ca seriile obișnuite, dar în mai puțin timp.',
    where: 'La aparate și la izolare, doar la ultima serie pentru un mușchi.',
  },
  myo: {
    name: 'Myo-reps', en: 'Myo-Reps', line: 'Grupe de 4 repetări, cu pauze de 3–4 secunde', last: true,
    why: 'Aduni repetări aproape de eșec în câteva secunde. Avantajul e doar teoretic: niciun studiu nu le-a comparat cu seriile obișnuite.',
    where: 'La aparate și la izolare, pentru o grupă care nu mai răspunde.',
  },
  forced: {
    name: 'Repetări forțate', en: 'Forced Reps', line: 'Încă puține, cu ajutorul cuiva', last: true,
    why: 'Partenerul ia din greutate exact cât trebuie. Le faci rar: cu ajutor nu mai știi cât ai ridicat tu.',
    where: 'La Machine Chest Press, Biceps Curl, Lat Pulldown și Leg Press.',
  },
  cheat: {
    name: 'Repetări trișate', en: 'Cheat Reps', line: 'Ultimele 2–3, cu un elan mic', last: true,
    why: 'Doar pentru avansați: fără control, munca trece pe alți mușchi și nu mai știi dacă ai progresat.',
    where: 'La Lat Pulldown, Cable Row, Dumbbell Row, Biceps Curl, Lateral Raise și Shrug.',
  },
  stretch: {
    name: 'Întindere cu greutate', en: 'Loaded Stretching', line: '10–20 de secunde în poziția întinsă', last: true,
    why: 'Dovezile sunt amestecate, dar nu strică. Niciodată sub o bară care te poate prinde.',
    where: 'La Machine Chest Press, Overhead Triceps Extension, Leg Curl și gambe.',
  },
  between: {
    name: 'Întindere între serii', en: 'Interset Stretching', line: '20–30 de secunde, în pauză', last: false,
    why: 'La cvadricepși și gambe a ajutat, la piept și biceps nu. Peste 60 de secunde mai mult strică.',
    where: 'La dorsali, cvadricepși și gambe.',
  },
  slow: {
    name: 'Coborâre accentuată', en: 'Accentuated Eccentrics', line: 'Cobori mai greu sau mai lent decât urci', last: false,
    why: 'Pentru mușchi nu e mai bună decât seriile obișnuite. Important e doar să controlezi coborârea.',
    where: 'La Leg Extension și Leg Curl. Niciodată la un Deadlift aproape de maxim.',
  },
};

/** In the order of the chapter. */
export const TECHNIQUE_LIST: Technique[] = ['lengthened', 'drop', 'myo', 'forced', 'cheat', 'stretch', 'between', 'slow'];

type By<T> = Partial<Record<Pattern, T>> & Record<string, T>;
const own = <T>(table: By<T>, e: Exercise): T | undefined => table[e.id] ?? table[e.pattern];

/** The sign that a full rep no longer comes, and the stretched half that is left. */
const HALF: By<[string, string]> = {
  squat: ['nu te mai ridici complet', 'cobori de tot și urci doar până la jumătate'],
  kneeFlex: ['rola nu mai ajunge la capăt', 'de la picioarele aproape întinse până la jumătatea îndoirii'],
  kneeExt: ['genunchii nu se mai întind complet', 'de jos, cu genunchii îndoiți, până la jumătatea drumului'],
  hPush: ['brațele nu se mai întind complet', 'cobori până la piept și împingi doar până la jumătate'],
  push_up: ['brațele nu se mai întind complet', 'cobori cu pieptul până lângă sol și urci doar până la jumătate'],
  vPull: ['bara nu mai ajunge la piept', 'de sus, cu brațele întinse, până la jumătatea drumului'],
  pull_up: ['bărbia nu mai trece de bară', 'din atârnare, cu brațele întinse, până la jumătatea urcării'],
  chin_up: ['bărbia nu mai trece de bară', 'din atârnare, cu brațele întinse, până la jumătatea urcării'],
  assisted_pull: ['bărbia nu mai trece de bară', 'din atârnare, cu brațele întinse, până la jumătatea urcării'],
  one_arm_pulldown: ['cotul nu mai ajunge lângă corp', 'de sus, cu brațul întins, până la jumătatea drumului'],
  hPull: ['mânerele nu mai ajung la corp', 'de la brațele întinse în față până la jumătatea drumului'],
  db_row: ['gantera nu mai ajunge lângă corp', 'de jos, cu brațul întins, până la jumătatea drumului'],
  barbell_row: ['bara nu mai atinge trunchiul', 'de jos, cu brațele întinse, până la jumătatea drumului'],
  pendlay_row: ['bara nu mai atinge trunchiul', 'de jos, cu brațele întinse, până la jumătatea drumului'],
  latIso: ['mâinile nu mai ajung la coapse', 'de sus, cu brațele întinse, până în dreptul umerilor'],
  db_pullover: ['gantera nu mai ajunge deasupra pieptului', 'din spatele capului până la jumătatea drumului'],
  chestIso: ['mâinile nu se mai întâlnesc în față', 'de la brațele larg deschise până la jumătatea închiderii'],
  sideDelt: ['mâinile nu mai ajung la nivelul umerilor', 'de lângă corp, ridici doar până la jumătate sau o treime'],
  rearDelt: ['brațele nu se mai deschid complet', 'de la brațele încrucișate în față până la jumătatea deschiderii'],
  biceps: ['greutatea nu mai ajunge sus', 'de jos, cu brațul întins, până la jumătatea drumului'],
  tricepsOH: ['coatele nu se mai întind complet', 'din spatele capului până la jumătatea drumului'],
};

/** Where the weight is held at the end. */
const HOLD: By<string> = {
  hPush: 'lași mânerele să vină spre piept și rămâi acolo',
  tricepsOH: 'lași mâinile să coboare în spatele capului și rămâi acolo',
  kneeFlex: 'lași picioarele să se întindă, cu genunchii puțin îndoiți, și rămâi acolo',
  calf: 'lași călcâiele să coboare cât pot și rămâi acolo',
};

/** How far the help from the body may go. */
const SWING: By<string> = {
  vPull: 'te lași pe spate cel mult 15–20°', cable_row: 'lași trunchiul puțin pe spate', db_row: 'rotești puțin trunchiul',
  biceps: 'un balans al trunchiului de 5–10°', sideDelt: 'un impuls mic din trunchi', traps: 'un impuls mic din genunchi',
};

const PARTNER: By<string> = { squat: 'împinge platforma', hPush: 'împinge mânerele', vPull: 'trage de bară', biceps: 'ridică bara de dedesubt' };

const REACH: By<string> = {
  vPull: 'Te prinzi cu o mână de un suport, cu brațul întins, și duci șoldurile în spate până simți întinderea sub braț.',
  kneeExt: 'În picioare, tragi călcâiul spre fesier și ții genunchii apropiați.',
  calf: 'Pui vârful piciorului pe o treaptă și lași călcâiul jos, cu genunchiul drept.',
  seated_calf: 'Pui vârful piciorului pe o treaptă și lași călcâiul jos, cu genunchiul puțin îndoit.',
};

const LOWER: By<string> = {
  kneeExt: 'Ridici cu ambele picioare și cobori cu unul singur, pe rând.',
  kneeFlex: 'Tragi cu ambele picioare și revii cu unul singur, pe rând.',
  lying_curl: 'Un partener apasă ușor pe rolă cât timp cobori, iar tu te opui.',
};

/** Where the lighter weight of a dropset goes in its step. */
export const DROP = '{drop}';

/** The lighter weight, as its step says it: "la 30 kg", "de 8 kg", or the share while no weight is known. */
export function dropText(e: Exercise, kg: string): string {
  if (e.equipment.includes('db')) return kg ? `de ${kg} kg` : `cu 20–30% mai ${e.id === 'db_oh_ext' ? 'ușoară' : 'ușoare'}`;
  return kg ? `la ${kg} kg` : e.assisted ? 'cu câteva trepte mai sus' : 'cu 20–30%';
}

function lighten(e: Exercise): string {
  if (e.assisted) return `Muți ajutorul ${DROP} și continui imediat.`;
  if (e.id === 'db_oh_ext') return `Iei o ganteră ${DROP}, pregătită lângă tine, și continui imediat.`;
  if (e.equipment.includes('db')) return `Iei gantere ${DROP}, pregătite lângă tine, și continui imediat.`;
  return `Scazi greutatea ${DROP} și continui imediat.`;
}

/** How a technique is done on an exercise, in three steps. */
export function stepsOf(t: Technique, e: Exercise): string[] {
  switch (t) {
    case 'lengthened': {
      const [sign, half] = own(HALF, e) ?? ['nu mai iese o repetare completă', 'din poziția întinsă până la jumătatea drumului'];
      return [`Faci seria până când ${sign}.`, `Fără pauză, continui doar în partea întinsă: ${half}.`, 'Încă 4–5, cu coborâre controlată. Te oprești când nici jumătatea nu mai iese.'];
    }
    case 'drop': return ['Faci seria până nu mai iese o repetare completă.', lighten(e), 'Încă 3–5 repetări și gata. O singură scădere ajunge.'];
    case 'myo': return ['Faci seria până la eșec.', 'Numeri 3–4 secunde, apoi faci 4 repetări cu aceeași greutate.', 'Repeți pauza scurtă și cele 4 repetări. Te oprești când nu mai ies toate 4.'];
    case 'forced': return ['Ai pe cineva lângă tine și îi spui dinainte câte repetări vrei.', `Mergi fără ajutor până la eșec. Apoi partenerul ${own(PARTNER, e) ?? 'ajută'}, doar cât să treci de punctul în care te blochezi.`, 'Faci așa câteva repetări, iar la coborâre ții greutatea fără ajutor.'];
    case 'cheat': return ['Faci repetări curate cât timp ies.', `La ultimele 2–3 te ajuți puțin: ${own(SWING, e) ?? 'un balans mic'}.`, 'Cobori la fel de lent. Te oprești când te smucești sau simți că lucrează alți mușchi.'];
    case 'stretch': return ['Termini repetările ultimei serii.', `Nu lași greutatea jos: ${own(HOLD, e) ?? 'rămâi în poziția întinsă'}.`, 'Ții 10–20 de secunde și respiri normal. Simți întindere, nu durere.'];
    case 'between': return ['Se face în pauza dintre serii.', own(REACH, e) ?? 'Întinzi mușchiul care a lucrat.', e.body ? '10–20 de secunde pe fiecare parte.' : '20–30 de secunde pe fiecare parte, niciodată peste 60.'];
    case 'slow': return [own(LOWER, e) ?? 'Ridici normal.', 'Varianta simplă, fără ajutor: ridici normal și cobori în 3–4 secunde.', 'Te oprești când nu mai controlezi coborârea.'];
  }
}

/** Why an exercise has none. */
export function whyNone(e: Exercise): string {
  if (e.pattern === 'abs' || e.equipment.includes('bodyweight') || e.id === 'ghr') return `Niciuna nu se potrivește aici: adaugi întâi ${e.timed ? 'secunde' : 'repetări'}, apoi greutate.`;
  return 'Niciuna nu se potrivește aici: la mișcările mari cu bară sau gantere, repetările de după eșec obosesc mult și sunt riscante. Progresul vine din greutate și din repetări curate.';
}
