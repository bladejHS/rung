/* The exercise library: the Big Six patterns and the isolation work of rung 2, with the checklists of rung 1, written
   in the app's own words. `targets` is how much one hard set counts for each muscle (rung 5: arms count only their
   isolation sets). */
export type Muscle =
  | 'chest' | 'back' | 'sideDelts' | 'rearDelts' | 'quads' | 'hamstrings' | 'glutes' | 'calves'
  | 'biceps' | 'triceps' | 'abs' | 'traps';

export type Pattern =
  | 'squat' | 'hinge' | 'hPush' | 'vPush' | 'hPull' | 'vPull'
  | 'kneeExt' | 'kneeFlex' | 'calf' | 'hipExt' | 'abduction'
  | 'chestIso' | 'latIso' | 'sideDelt' | 'rearDelt' | 'biceps' | 'triceps' | 'tricepsOH' | 'abs' | 'traps';

export type Equipment = 'barbell' | 'db' | 'cable' | 'machine' | 'bodyweight' | 'pullup' | 'bench';

export type Tier = 'primary' | 'secondary' | 'isolation';

/** The advanced techniques of rung 9 (data/techniques.ts). */
export type Technique = 'lengthened' | 'drop' | 'myo' | 'forced' | 'cheat' | 'stretch' | 'between' | 'slow';

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  tier: Tier;
  equipment: Equipment[];
  targets: Partial<Record<Muscle, number>>;
  /** Heaviest load sits on the spine through the shoulders: left out with "no bar on the back". */
  axial?: boolean;
  /** Deep, loaded knee flexion on one leg or with a long travel: pushed back with sensitive knees. */
  kneeHeavy?: boolean;
  /** Smallest jump in load, kg. */
  step: number;
  /** Held for seconds, not counted in reps. */
  timed?: boolean;
  /** Its own rep range, where the one of the row it stands in for is out of reach. */
  reps?: [number, number];
  /** The share of the body lifted on top of any plates: pull-ups, dips, push-ups. */
  body?: number;
  /** The machine's plates help instead of resisting: fewer kg is harder. */
  assisted?: boolean;
  /** The techniques that suit it, the best one first: those printed next to it in the programs of chapter 15, then what
   *  chapter 12 allows: isolation and machines past failure, no free weight that could pin or fall on the lifter. */
  techniques: Technique[];
  cues: string[];
  /** A cue for the mind-muscle connection (rung 4, Table 7.1), where the book gives one. */
  focus?: string;
}

const ex = (e: Exercise) => e;

export const EXERCISES: Exercise[] = [
  // squat pattern
  ex({ id: 'leg_press', name: 'Leg Press', pattern: 'squat', tier: 'primary', equipment: ['machine'], targets: { quads: 1, glutes: 0.5 }, step: 5, techniques: ['drop', 'myo', 'forced'],
    cues: ['Bazinul rămâne lipit de spătar pe toată coborârea.', 'Picioarele jos pe platformă lucrează mai mult cvadricepșii; sus, mai mult fesierii.', 'Cobori până unde spatele nu se rotunjește, apoi împingi prin toată talpa.', 'Blocarea genunchilor sus e în regulă dacă e controlată.'] }),
  ex({ id: 'hack_squat', name: 'Hack Squat', pattern: 'squat', tier: 'primary', equipment: ['machine'], targets: { quads: 1, glutes: 0.5 }, step: 5, axial: true, techniques: ['drop', 'myo'],
    cues: ['Umerii sub perne, spatele lipit de spătar.', 'Cobori adânc, controlat, cu genunchii pe direcția degetelor.', 'Expiri la jumătatea urcării.'] }),
  ex({ id: 'smith_squat', name: 'Smith Machine Squat', pattern: 'squat', tier: 'primary', equipment: ['machine'], targets: { quads: 1, glutes: 0.5 }, step: 5, axial: true, techniques: [],
    cues: ['Picioarele puțin în fața barei.', 'Cobori până la adâncimea la care spatele rămâne neutru.', 'Aceeași amplitudine la fiecare repetare, oricât de greu ar fi.'] }),
  ex({ id: 'back_squat', name: 'Barbell Back Squat', pattern: 'squat', tier: 'primary', equipment: ['barbell'], targets: { quads: 1, glutes: 0.5 }, step: 2.5, axial: true, techniques: [],
    cues: ['Bara la nivelul axilelor în rack, priza puțin mai lată decât umerii.', 'Doi-trei pași înapoi, picioarele cel puțin la lățimea umerilor, vârfurile ușor în afară.', 'Șoldurile pleacă înapoi și în jos; cobori cât spatele jos nu se rotunjește mult.', 'Expiri la jumătatea urcării.'] }),
  ex({ id: 'front_squat', name: 'Barbell Front Squat', pattern: 'squat', tier: 'primary', equipment: ['barbell'], targets: { quads: 1, glutes: 0.5 }, step: 2.5, axial: true, techniques: [],
    cues: ['Bara stă pe umerii din față, coatele sus.', 'Trunchiul rămâne vertical; permite o coborâre mai adâncă.', 'Folosești cam cu 15–20% mai puțin decât la Back Squat.'] }),
  ex({ id: 'goblet_squat', name: 'Goblet Squat', pattern: 'squat', tier: 'secondary', equipment: ['db'], targets: { quads: 1, glutes: 0.5 }, step: 2, techniques: ['lengthened'],
    cues: ['Ganteră ținută vertical, lipită de piept.', 'Coatele coboară printre genunchi.', 'Bună pentru început și pentru revenirea după o durere; limitată de cea mai grea ganteră.'] }),
  ex({ id: 'bulgarian', name: 'Bulgarian Split Squat', pattern: 'squat', tier: 'secondary', equipment: ['db', 'bench'], targets: { quads: 1, glutes: 0.75 }, step: 2, kneeHeavy: true, techniques: [],
    cues: ['Piciorul din spate pe bancă, cel din față destul de departe.', 'Cobori vertical până genunchiul din spate aproape atinge solul.', 'Începi cu partea mai slabă și potrivești repetările pe cealaltă.'] }),
  ex({ id: 'db_lunge', name: 'Dumbbell Lunge', pattern: 'squat', tier: 'secondary', equipment: ['db'], targets: { quads: 1, glutes: 0.75 }, step: 2, kneeHeavy: true, techniques: [],
    cues: ['Genunchiul din spate atinge ușor solul, fără impact.', 'Varianta înapoi e mai blândă cu genunchii decât cea în mers.', 'Curelele ajută când strânsoarea cedează înaintea picioarelor.'] }),
  ex({ id: 'bb_lunge', name: 'Barbell Lunge', pattern: 'squat', tier: 'secondary', equipment: ['barbell'], targets: { quads: 1, glutes: 0.75 }, step: 2.5, axial: true, kneeHeavy: true, techniques: [],
    cues: ['Bara pe trapez, mâinile o țin ferm.', 'Pasul destul de lung cât genunchiul din față să rămână deasupra tălpii.', 'Genunchiul din spate coboară spre sol fără să lovească.'] }),
  // hip hinge
  ex({ id: 'deadlift', name: 'Deadlift', pattern: 'hinge', tier: 'primary', equipment: ['barbell'], targets: { glutes: 1, hamstrings: 0.5, back: 0.5 }, step: 2.5, techniques: [],
    cues: ['Tibia la un deget de bară, picioarele la lățimea șoldurilor, încălțări plate.', 'Tragi „jocul” din bară înainte să pleci; bara rămâne lipită de picioare.', 'Expiri după ce bara trece de genunchi; o secundă blocat sus.', 'Între repetări te oprești: bara nu sare de pe podea.'] }),
  ex({ id: 'rdl', name: 'Barbell Romanian Deadlift', pattern: 'hinge', tier: 'primary', equipment: ['barbell'], targets: { hamstrings: 1, glutes: 0.5 }, step: 2.5, techniques: [],
    cues: ['Pornești din picioare, cu bara la mijlocul coapselor.', 'Șoldurile pleacă înapoi, genunchii ușor îndoiți, bara deasupra mijlocului tălpii.', 'Cobori până simți întinderea puternică în femurali, cu spatele neutru.'] }),
  ex({ id: 'db_rdl', name: 'Dumbbell Romanian Deadlift', pattern: 'hinge', tier: 'secondary', equipment: ['db'], targets: { hamstrings: 1, glutes: 0.5 }, step: 2, techniques: [],
    cues: ['Ganterele alunecă pe coapse în jos.', 'Șoldurile înapoi, spatele neutru, întinderea o simți în spatele coapselor.', 'Pauză scurtă jos, în întindere.'] }),
  ex({ id: 'hip_thrust', name: 'Hip Thrust', pattern: 'hipExt', tier: 'secondary', equipment: ['barbell', 'bench'], targets: { glutes: 1 }, step: 2.5, techniques: [],
    cues: ['Partea de sus a spatelui pe bancă, bara pe o pernă.', 'Bărbia în piept, tibiile verticale în poziția de sus.', 'Oprire completă sus, cu fesierii strânși.'] }),
  ex({ id: 'machine_hip_thrust', name: 'Machine Hip Thrust', pattern: 'hipExt', tier: 'secondary', equipment: ['machine'], targets: { glutes: 1 }, step: 5, techniques: ['drop', 'myo'],
    cues: ['Bărbia în piept, tibiile verticale sus.', 'Oprire de o secundă sus.', 'Cobori controlat până aproape de capăt.'] }),
  ex({ id: 'back_ext', name: '45° Back Extension', pattern: 'hinge', tier: 'secondary', equipment: ['bodyweight'], targets: { glutes: 0.5, hamstrings: 0.5 }, step: 2.5, techniques: [],
    cues: ['Perna sub oasele bazinului, ca să te poți îndoi din șold.', 'Strângi fesierii la urcare.', 'Varianta cu spatele rotunjit lucrează mai mult spatele jos; o folosești doar dacă nu doare.'] }),
  ex({ id: 'good_morning', name: 'Good Morning', pattern: 'hinge', tier: 'secondary', equipment: ['barbell'], targets: { hamstrings: 1, glutes: 0.5 }, step: 2.5, axial: true, techniques: [],
    cues: ['Bara pe spate, ca la Back Squat.', 'Șoldurile înapoi, genunchii moi, spatele neutru.', 'Greutate moderată; nu se forțează spre maxim.'] }),
  ex({ id: 'ghr', name: 'Glute-Ham Raise', pattern: 'kneeFlex', tier: 'secondary', equipment: ['machine'], targets: { hamstrings: 1, glutes: 0.5 }, step: 0, techniques: [],
    cues: ['Gleznele fixate, genunchii la baza pernei, trunchiul drept.', 'Mișcarea pornește doar din genunchi.', 'Dacă nu poți reveni singur, te ajuți cu mânerele și cobori puțin mai mult în fiecare săptămână.'] }),
  // knee flexion and extension
  ex({ id: 'seated_curl', name: 'Seated Leg Curl', pattern: 'kneeFlex', tier: 'isolation', equipment: ['machine'], targets: { hamstrings: 1 }, step: 2.5, techniques: ['lengthened', 'stretch', 'drop', 'myo', 'slow'],
    cues: ['Te apleci puțin înainte: întinderea crește.', 'Coapsele bine fixate sub pernă.', 'Varianta șezând a crescut mai mult femuralii decât cea culcat.'], focus: 'Strânge și întinde femuralii ca pe un acordeon.' }),
  ex({ id: 'lying_curl', name: 'Lying Leg Curl', pattern: 'kneeFlex', tier: 'isolation', equipment: ['machine'], targets: { hamstrings: 1 }, step: 2.5, techniques: ['lengthened', 'stretch', 'drop', 'myo', 'slow'],
    cues: ['Bazinul rămâne lipit de bancă.', 'Coborâre completă, până la întindere.', 'Fără să arunci greutatea cu șoldurile.'], focus: 'Strânge și întinde femuralii ca pe un acordeon.' }),
  ex({ id: 'nordic', name: 'Nordic Ham Curl', pattern: 'kneeFlex', tier: 'isolation', equipment: ['bodyweight'], targets: { hamstrings: 1 }, step: 0, techniques: [],
    cues: ['Gleznele fixate, corpul drept din genunchi până la cap.', 'Cobori cât de încet poți; te prinzi în mâini.', 'Foarte greu: începi cu puține repetări.'] }),
  ex({ id: 'leg_ext', name: 'Leg Extension', pattern: 'kneeExt', tier: 'isolation', equipment: ['machine'], targets: { quads: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo', 'between', 'slow'],
    cues: ['Spătarul înclinat spre spate cu 20–45° lucrează mai mult dreptul femural.', 'Cobori până la întinderea maximă.', 'Blocarea sus e în regulă; e un exercițiu sigur pentru genunchi.'], focus: 'Strânge cvadricepșii ca să miști greutatea.' }),
  // calves
  ex({ id: 'standing_calf', name: 'Standing Calf Raise', pattern: 'calf', tier: 'isolation', equipment: ['machine'], targets: { calves: 1 }, step: 5, axial: true, techniques: ['stretch', 'between', 'drop', 'myo'],
    cues: ['Genunchii drepți: lucrează gastrocnemianul.', 'O secundă pauză jos, în întindere.', 'Urcare completă pe vârfuri.'] }),
  ex({ id: 'press_calf', name: 'Leg Press Calf Press', pattern: 'calf', tier: 'isolation', equipment: ['machine'], targets: { calves: 1 }, step: 5, techniques: ['stretch', 'between', 'drop', 'myo'],
    cues: ['Doar vârfurile pe marginea platformei, genunchii drepți.', 'O secundă pauză în întindere.', 'Amplitudine completă.'] }),
  ex({ id: 'seated_calf', name: 'Seated Calf Raise', pattern: 'calf', tier: 'isolation', equipment: ['machine'], targets: { calves: 1 }, step: 2.5, techniques: ['stretch', 'between', 'drop', 'myo'],
    cues: ['Genunchii îndoiți: lucrează solearul.', 'Repetări mai multe, 10–20.', 'Pauză jos în întindere.'] }),
  ex({ id: 'db_calf', name: 'Single-Leg Dumbbell Calf Raise', pattern: 'calf', tier: 'isolation', equipment: ['db'], targets: { calves: 1 }, step: 2, techniques: ['stretch', 'between'],
    cues: ['Te sprijini cu o mână, ganteră în cealaltă.', 'Pe o treaptă, ca să cobori sub nivelul ei.', 'Pauză jos.'] }),
  // horizontal push
  ex({ id: 'bench', name: 'Bench Press', pattern: 'hPush', tier: 'primary', equipment: ['barbell', 'bench'], targets: { chest: 1, triceps: 0 }, step: 2.5, techniques: [],
    cues: ['Priza de 1,25–1,5 ori lățimea umerilor, spatele mai plat pentru masă.', 'Coatele la aproximativ 45° față de trunchi.', 'Bara atinge partea de jos a pieptului, fără să sară.'] }),
  ex({ id: 'incline_bench', name: 'Incline Barbell Bench Press', pattern: 'hPush', tier: 'primary', equipment: ['barbell', 'bench'], targets: { chest: 1, sideDelts: 0 }, step: 2.5, techniques: [],
    cues: ['Banca la 15–45°.', 'Bara atinge partea de sus a pieptului.', 'Omoplații strânși, picioarele ferme pe sol.'] }),
  ex({ id: 'db_bench', name: 'Flat Dumbbell Press', pattern: 'hPush', tier: 'secondary', equipment: ['db', 'bench'], targets: { chest: 1 }, step: 2, techniques: ['lengthened'],
    cues: ['Cobori adânc, până la întinderea pieptului.', 'Coatele la aproximativ 45°.', 'Ganterele se apropie sus, fără să se lovească.'] }),
  ex({ id: 'db_incline', name: 'Incline Dumbbell Press', pattern: 'hPush', tier: 'secondary', equipment: ['db', 'bench'], targets: { chest: 1 }, step: 2, techniques: ['lengthened'],
    cues: ['Banca la 15–45°.', 'Coborâre controlată, întindere jos.', 'Antebrațele verticale.'] }),
  ex({ id: 'machine_press', name: 'Machine Chest Press', pattern: 'hPush', tier: 'secondary', equipment: ['machine'], targets: { chest: 1 }, step: 5, techniques: ['myo', 'drop', 'stretch', 'lengthened', 'forced'],
    cues: ['Mânerele la nivelul pieptului de jos.', 'Spătarul lipit, omoplații strânși.', 'Întindere completă la revenire.'] }),
  ex({ id: 'incline_machine', name: 'Incline Machine Chest Press', pattern: 'hPush', tier: 'secondary', equipment: ['machine'], targets: { chest: 1 }, step: 5, techniques: ['myo', 'drop', 'stretch', 'lengthened', 'forced'],
    cues: ['Scaunul reglat cât mânerele să pornească din dreptul pieptului de sus.', 'Omoplații strânși, spatele lipit.', 'Întindere completă la revenire.'] }),
  ex({ id: 'dip', name: 'Dip', pattern: 'hPush', tier: 'secondary', equipment: ['bodyweight'], targets: { chest: 1 }, step: 2.5, body: 1, techniques: [],
    cues: ['Te apleci ușor înainte.', 'Cobori până la un unghi de aproximativ 90° la cot.', 'Scurtezi coborârea dacă umerii protestează; există și varianta asistată.'] }),
  ex({ id: 'push_up', name: 'Push-Up', pattern: 'hPush', tier: 'secondary', equipment: ['bodyweight'], targets: { chest: 1 }, step: 0, body: 0.65, techniques: ['lengthened'],
    cues: ['„Înșurubează” palmele în sol.', 'Corpul o linie dreaptă, de la cap la călcâie.', 'Pieptul aproape de sol la fiecare repetare.'] }),
  // vertical push
  ex({ id: 'ohp', name: 'Overhead Barbell Press', pattern: 'vPush', tier: 'primary', equipment: ['barbell'], targets: { sideDelts: 0.5, triceps: 0 }, step: 2.5, techniques: [],
    cues: ['Fesierii strânși, fără să împingi din picioare.', 'Capul pleacă puțin înapoi ca să treacă bara, apoi revine sub ea.', 'Bara urcă pe o linie verticală.'] }),
  ex({ id: 'db_press', name: 'Seated Dumbbell Shoulder Press', pattern: 'vPush', tier: 'secondary', equipment: ['db', 'bench'], targets: { sideDelts: 0.5 }, step: 2, techniques: [],
    cues: ['Spătarul aproape vertical.', 'Ganterele coboară până la nivelul urechilor.', 'Coatele puțin în fața corpului.'] }),
  ex({ id: 'db_press_standing', name: 'Standing Dumbbell Shoulder Press', pattern: 'vPush', tier: 'secondary', equipment: ['db'], targets: { sideDelts: 0.5 }, step: 2, techniques: [],
    cues: ['Fesierii și abdomenul strânși, fără să te lași pe spate.', 'Ganterele coboară până în dreptul urechilor.', 'Greutate mai mică decât șezând: trunchiul trebuie să stabilizeze.'] }),
  ex({ id: 'machine_shoulder', name: 'Machine Shoulder Press', pattern: 'vPush', tier: 'secondary', equipment: ['machine'], targets: { sideDelts: 0.5 }, step: 5, techniques: ['drop', 'myo'],
    cues: ['Mânerele pornesc de la nivelul umerilor.', 'Spatele lipit de spătar.', 'Coborâre controlată.'] }),
  // vertical pull
  ex({ id: 'pull_up', name: 'Pull-Up', pattern: 'vPull', tier: 'primary', equipment: ['pullup'], targets: { back: 1 }, step: 2.5, body: 1, techniques: ['lengthened', 'between'],
    cues: ['Priza de aproximativ 1,5 ori lățimea umerilor.', 'Pornești din atârnare completă, cu întindere.', 'Coatele trag în jos, spre buzunare.'] }),
  ex({ id: 'chin_up', name: 'Chin-Up', pattern: 'vPull', tier: 'primary', equipment: ['pullup'], targets: { back: 1 }, step: 2.5, body: 1, techniques: ['lengthened', 'between'],
    cues: ['Priza la lățimea umerilor, palmele spre tine.', 'Pornești din atârnare completă.', 'Bicepsul lucrează mai mult decât la Pull-Up.'] }),
  ex({ id: 'assisted_pull', name: 'Assisted Pull-Up', pattern: 'vPull', tier: 'secondary', equipment: ['machine'], targets: { back: 1 }, step: 5, assisted: true, techniques: ['lengthened', 'drop', 'myo', 'between'],
    cues: ['Aceeași mișcare ca la Pull-Up, cu ajutor de la contragreutate.', 'Mai puțină asistență înseamnă progres.', 'Întindere completă sus.'] }),
  ex({ id: 'pulldown', name: 'Lat Pulldown', pattern: 'vPull', tier: 'secondary', equipment: ['cable'], targets: { back: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo', 'cheat', 'forced', 'between'],
    cues: ['Coapsele fixate sub perne.', 'Priza de 1–1,5 ori lățimea umerilor; mânerul în V lucrează bine dorsalii.', 'Ții aceeași variantă câteva săptămâni, ca să vezi progresul.'], focus: 'Simte cum se întind dorsalii la revenire.' }),
  ex({ id: 'one_arm_pulldown', name: 'Cable Lat Pull-In', pattern: 'vPull', tier: 'isolation', equipment: ['cable'], targets: { back: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Te așezi pe un genunchi lângă scripete.', 'Cotul trage spre șold.', 'Întindere completă sus.'] }),
  // horizontal pull
  ex({ id: 'chest_row', name: 'Chest-Supported T-Bar Row', pattern: 'hPull', tier: 'secondary', equipment: ['machine'], targets: { back: 1, rearDelts: 0.25 }, step: 5, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Pieptul rămâne lipit de pernă: spatele jos nu mai lucrează.', 'Coatele la aproximativ 45° față de trunchi.', 'Întindere completă în față, omoplații strânși în spate.'] }),
  ex({ id: 'cable_row', name: 'Seated Cable Row', pattern: 'hPull', tier: 'secondary', equipment: ['cable'], targets: { back: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo', 'cheat'],
    cues: ['Pieptul sus, ușoară aplecare în față la întindere.', 'Tragi cu coatele, nu cu brațele.', 'Fără să balansezi trunchiul.'] }),
  ex({ id: 'db_row', name: 'Dumbbell Row', pattern: 'hPull', tier: 'secondary', equipment: ['db', 'bench'], targets: { back: 1 }, step: 2, techniques: ['lengthened', 'cheat'],
    cues: ['O mână și un genunchi pe bancă.', 'Tragi ca pe o cositoare, cotul la aproximativ 90° sus.', 'Întindere completă jos.'] }),
  ex({ id: 'barbell_row', name: 'Barbell Row', pattern: 'hPull', tier: 'primary', equipment: ['barbell'], targets: { back: 1 }, step: 2.5, techniques: ['lengthened'],
    cues: ['Trunchiul la aproximativ 45°.', 'Coatele la aproximativ 45° față de corp.', 'Magneziu sau curele dacă strânsoarea cedează.'] }),
  ex({ id: 'pendlay_row', name: 'Pendlay Row', pattern: 'hPull', tier: 'primary', equipment: ['barbell'], targets: { back: 1 }, step: 2.5, techniques: ['lengthened'],
    cues: ['Trunchiul aproape paralel cu solul.', 'Fiecare repetare pornește cu bara oprită pe sol.', 'Tragi exploziv, cobori controlat.'] }),
  // isolation: lats, chest, delts, arms, abs, traps
  ex({ id: 'pullover', name: 'Cable Lat Pullover', pattern: 'latIso', tier: 'isolation', equipment: ['cable'], targets: { back: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Brațele aproape drepte.', 'Te apleci ușor înainte, întindere completă sus.', 'Tragi până la coapse.'], focus: 'Simte cum se întind dorsalii la revenire.' }),
  ex({ id: 'db_pullover', name: 'Dumbbell Lat Pullover', pattern: 'latIso', tier: 'isolation', equipment: ['db', 'bench'], targets: { back: 1 }, step: 2, techniques: ['lengthened'],
    cues: ['Culcat pe bancă, ganteră ținută cu ambele mâini.', 'Cobori în spatele capului până simți întinderea.', 'Coatele puțin îndoite, fixe.'] }),
  ex({ id: 'cable_fly', name: 'Cable Fly', pattern: 'chestIso', tier: 'isolation', equipment: ['cable'], targets: { chest: 1 }, step: 2.5, techniques: ['myo', 'lengthened', 'drop'],
    cues: ['De jos în sus pentru pieptul de sus, din mijloc pentru tot pieptul.', 'Coatele ușor îndoite, fixe.', 'Întindere completă în spate.'], focus: 'Strânge mijlocul pieptului în poziția de sus.' }),
  ex({ id: 'pec_deck', name: 'Pec Deck', pattern: 'chestIso', tier: 'isolation', equipment: ['machine'], targets: { chest: 1 }, step: 2.5, techniques: ['drop', 'lengthened', 'myo'],
    cues: ['Mânerele la nivelul pieptului.', 'Întindere completă la deschidere.', 'Strângi o clipă la închidere.'], focus: 'Strânge mijlocul pieptului în poziția de sus.' }),
  ex({ id: 'db_fly', name: 'Dumbbell Fly', pattern: 'chestIso', tier: 'isolation', equipment: ['db', 'bench'], targets: { chest: 1 }, step: 2, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Lucrezi în jumătatea de jos, în întindere.', 'Coatele moi, fixe.', 'Greutate moderată.'] }),
  ex({ id: 'cable_lateral', name: 'Cable Lateral Raise', pattern: 'sideDelt', tier: 'isolation', equipment: ['cable'], targets: { sideDelts: 1 }, step: 1.25, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Scripetele la nivelul încheieturii.', 'Pornești cu mâna trecută dincolo de mijlocul corpului.', 'Urci până la nivelul umerilor.'], focus: 'Gândește-te la mijlocul umărului.' }),
  ex({ id: 'db_lateral', name: 'Dumbbell Lateral Raise', pattern: 'sideDelt', tier: 'isolation', equipment: ['db'], targets: { sideDelts: 1 }, step: 2, techniques: ['lengthened', 'drop', 'myo', 'cheat'],
    cues: ['Ganterele puțin în fața corpului.', 'Urci până la nivelul umerilor, degetul mic ușor sus.', 'Fără să arunci greutatea.'], focus: 'Gândește-te la mijlocul umărului.' }),
  ex({ id: 'machine_lateral', name: 'Machine Lateral Raise', pattern: 'sideDelt', tier: 'isolation', equipment: ['machine'], targets: { sideDelts: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Umerii aliniați cu axul aparatului.', 'Coatele conduc mișcarea.', 'Coborâre controlată.'], focus: 'Gândește-te la mijlocul umărului.' }),
  ex({ id: 'cable_upright_row', name: 'Cable Upright Row', pattern: 'sideDelt', tier: 'secondary', equipment: ['cable'], targets: { sideDelts: 1, traps: 0.5 }, step: 2.5, techniques: ['drop', 'myo'],
    cues: ['Priza la lățimea umerilor sau mai largă.', 'Coatele conduc mișcarea, până la nivelul umerilor.', 'Nu tragi mai sus dacă te jenează umărul.'] }),
  ex({ id: 'bb_upright_row', name: 'Barbell Upright Row', pattern: 'sideDelt', tier: 'secondary', equipment: ['barbell'], targets: { sideDelts: 1, traps: 0.5 }, step: 2.5, techniques: [],
    cues: ['Priză largă, bara aproape de corp.', 'Coatele urcă până la nivelul umerilor, nu mai sus.', 'Coborâre controlată.'] }),
  ex({ id: 'reverse_pec', name: 'Reverse Pec Deck', pattern: 'rearDelt', tier: 'isolation', equipment: ['machine'], targets: { rearDelts: 1 }, step: 2.5, techniques: ['drop', 'myo'],
    cues: ['Pieptul pe pernă.', 'Brațele aproape drepte, tragi în lateral.', 'Fără să strângi omoplații prea mult: lucrează umărul din spate.'] }),
  ex({ id: 'face_pull', name: 'Rope Face Pull', pattern: 'rearDelt', tier: 'isolation', equipment: ['cable'], targets: { rearDelts: 1 }, step: 2.5, techniques: ['drop', 'myo'],
    cues: ['Scripetele la nivelul feței.', 'Tragi frânghia spre frunte, cu coatele sus.', 'Rotești mâinile spre spate la final.'] }),
  ex({ id: 'db_reverse_fly', name: 'Bent-Over Dumbbell Reverse Fly', pattern: 'rearDelt', tier: 'isolation', equipment: ['db'], targets: { rearDelts: 1 }, step: 2, techniques: ['drop', 'myo'],
    cues: ['Trunchiul aplecat aproape paralel cu solul, sau pe bancă înclinată.', 'Coatele ușor îndoite.', 'Greutate mică, control.'] }),
  ex({ id: 'cable_reverse_fly', name: 'Reverse Cable Fly', pattern: 'rearDelt', tier: 'isolation', equipment: ['cable'], targets: { rearDelts: 1 }, step: 1.25, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Fiecare mână prinde cablul din partea opusă.', 'Brațele aproape drepte, deschizi în lateral.', 'Revenire controlată, până în întindere.'] }),
  ex({ id: 'bayesian_curl', name: 'Bayesian Cable Curl', pattern: 'biceps', tier: 'isolation', equipment: ['cable'], targets: { biceps: 1 }, step: 1.25, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Cu spatele la scripete, brațul rămâne în urma corpului.', 'Întindere puternică jos.', 'Cotul nu pleacă în față.'], focus: 'Strânge bicepsul ca să miști greutatea.' }),
  ex({ id: 'incline_curl', name: 'Incline Dumbbell Curl', pattern: 'biceps', tier: 'isolation', equipment: ['db', 'bench'], targets: { biceps: 1 }, step: 2, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Brațele atârnă în urma corpului.', 'Întindere completă jos.', 'Fără să ridici umerii.'], focus: 'Strânge bicepsul ca să miști greutatea.' }),
  ex({ id: 'db_curl', name: 'Dumbbell Biceps Curl', pattern: 'biceps', tier: 'isolation', equipment: ['db'], targets: { biceps: 1 }, step: 2, techniques: ['lengthened', 'drop', 'myo', 'cheat'],
    cues: ['Începi cu brațul mai slab.', 'Coatele lângă corp.', 'Coborâre controlată, completă.'], focus: 'Strânge bicepsul ca să miști greutatea.' }),
  ex({ id: 'ez_curl', name: 'EZ-Bar Biceps Curl', pattern: 'biceps', tier: 'isolation', equipment: ['barbell'], targets: { biceps: 1 }, step: 2.5, techniques: ['lengthened', 'myo', 'cheat', 'forced'],
    cues: ['Priză relaxată.', 'Bara urcă pe un semicerc.', 'Apasă ușor cu degetul mic.'], focus: 'Strânge bicepsul ca să miști greutatea.' }),
  ex({ id: 'bb_curl', name: 'Standing Barbell Curl', pattern: 'biceps', tier: 'isolation', equipment: ['barbell'], targets: { biceps: 1 }, step: 2.5, techniques: ['lengthened', 'myo', 'cheat', 'forced'],
    cues: ['Priza la lățimea umerilor.', 'Pieptul sus, șoldurile stau pe loc.', 'Coborâre completă, fără balans.'], focus: 'Strânge bicepsul ca să miști greutatea.' }),
  ex({ id: 'cable_curl', name: 'Cable Curl', pattern: 'biceps', tier: 'isolation', equipment: ['cable'], targets: { biceps: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Scripetele jos, un pas în spate.', 'Coatele lângă corp.', 'Tensiunea rămâne și jos: cobori complet.'], focus: 'Strânge bicepsul ca să miști greutatea.' }),
  ex({ id: 'preacher_curl', name: 'Preacher Curl', pattern: 'biceps', tier: 'isolation', equipment: ['machine'], targets: { biceps: 1 }, step: 2.5, techniques: ['lengthened', 'drop', 'myo'],
    cues: ['Axila lipită de marginea pupitrului.', 'Coborâre aproape completă, controlată.', 'Fără să sari din poziția de jos.'] }),
  ex({ id: 'hammer_curl', name: 'Hammer Curl', pattern: 'biceps', tier: 'isolation', equipment: ['db'], targets: { biceps: 0.75 }, step: 2, techniques: ['lengthened', 'drop', 'myo', 'cheat'],
    cues: ['Priză neutră și fermă.', 'Lucrează brahialul și antebrațul.', 'Coatele fixe.'] }),
  ex({ id: 'oh_cable_ext', name: 'Overhead Triceps Extension', pattern: 'tricepsOH', tier: 'isolation', equipment: ['cable'], targets: { triceps: 1 }, step: 2.5, techniques: ['stretch', 'lengthened', 'drop', 'myo'],
    cues: ['Cu spatele la scripete, frânghia în spatele capului.', 'Întindere completă: capul lung al tricepsului lucrează în întindere.', 'Coatele rămân orientate înainte.'], focus: 'Simte cum se întinde tricepsul la revenire.' }),
  ex({ id: 'db_oh_ext', name: 'Dumbbell Overhead Extension', pattern: 'tricepsOH', tier: 'isolation', equipment: ['db'], targets: { triceps: 1 }, step: 2, techniques: ['stretch', 'drop', 'myo'],
    cues: ['O ganteră ținută cu ambele mâini.', 'Cobori în spatele capului până la întindere.', 'Coatele cât mai fixe.'], focus: 'Simte cum se întinde tricepsul la revenire.' }),
  ex({ id: 'pressdown', name: 'Triceps Pressdown', pattern: 'triceps', tier: 'isolation', equipment: ['cable'], targets: { triceps: 1 }, step: 2.5, techniques: ['drop', 'myo'],
    cues: ['Coatele lipite de corp.', 'Extensie completă jos.', 'Urci până la aproximativ 90° la cot.'] }),
  ex({ id: 'kickback', name: 'Cable Triceps Kickback', pattern: 'triceps', tier: 'isolation', equipment: ['cable'], targets: { triceps: 1 }, step: 1.25, techniques: ['drop', 'myo'],
    cues: ['Trunchiul aplecat, brațul lângă corp.', 'Doar antebrațul se mișcă.', 'Finețe, nu greutate.'] }),
  ex({ id: 'skull_crusher', name: 'EZ-Bar Skullcrusher', pattern: 'triceps', tier: 'isolation', equipment: ['barbell', 'bench'], targets: { triceps: 1 }, step: 2.5, techniques: [],
    cues: ['Bara coboară în spatele capului, nu spre frunte.', 'Coatele orientate în sus.', 'Control complet.'] }),
  ex({ id: 'db_skull', name: 'Dumbbell Skullcrusher', pattern: 'triceps', tier: 'isolation', equipment: ['db', 'bench'], targets: { triceps: 1 }, step: 2, techniques: ['drop', 'myo'],
    cues: ['Palmele una spre alta.', 'Ganterele coboară lângă cap și puțin în spatele lui.', 'Coatele orientate în sus.'] }),
  ex({ id: 'cable_crunch', name: 'Cable Crunch', pattern: 'abs', tier: 'isolation', equipment: ['cable'], targets: { abs: 1 }, step: 2.5, techniques: ['drop', 'myo'],
    cues: ['Din genunchi, frânghia lângă cap.', 'Rulezi coloana; șoldurile stau pe loc.', 'Nu urca greutatea prea mult: preiau flexorii șoldului.'], focus: 'Strânge abdomenul, ca și cum ai apropia pieptul de bazin.' }),
  ex({ id: 'leg_raise', name: 'Bent-Knee Leg Raise', pattern: 'abs', tier: 'isolation', equipment: ['pullup'], targets: { abs: 1 }, step: 0, techniques: [],
    cues: ['Varianta cu genunchii îndoiți e potrivită la început; există și pe aparatul cu sprijin pe antebrațe.', 'Rulezi bazinul în sus, nu doar ridici picioarele.', 'Fără balans.'] }),
  ex({ id: 'hanging_leg_raise', name: 'Hanging Leg Raise', pattern: 'abs', tier: 'isolation', equipment: ['pullup'], targets: { abs: 1 }, step: 0, techniques: [],
    cues: ['Picioarele cât mai drepte; cu genunchii îndoiți e mai ușor.', 'Rulezi bazinul în sus la final.', 'Cobori încet, fără balans.'] }),
  ex({ id: 'chair_leg_raise', name: 'Roman Chair Leg Raise', pattern: 'abs', tier: 'isolation', equipment: ['machine'], targets: { abs: 1 }, step: 0, techniques: [],
    cues: ['Spatele lipit de spătar, antebrațele pe perne.', 'Rulezi bazinul în sus, nu doar ridici picioarele.', 'Cobori încet.'] }),
  ex({ id: 'decline_situp', name: 'Plate-Weighted Decline Sit-Up', pattern: 'abs', tier: 'isolation', equipment: ['bench'], targets: { abs: 1 }, step: 1.25, techniques: [],
    cues: ['Discul la piept.', 'Rulezi coloana vertebră cu vertebră.', 'Cobori controlat, fără să te lași să cazi.'] }),
  ex({ id: 'reverse_crunch', name: 'Reverse Crunch', pattern: 'abs', tier: 'isolation', equipment: ['bench'], targets: { abs: 1 }, step: 0, techniques: [],
    cues: ['Culcat, te ții de bancă deasupra capului.', 'Ridici bazinul de pe bancă.', 'Cobori încet.'] }),
  ex({ id: 'plank', name: 'Plank', pattern: 'abs', tier: 'isolation', equipment: ['bodyweight'], targets: { abs: 0.5 }, step: 0, timed: true, techniques: [],
    cues: ['La început 3–4 menținute de 10–15 s.', 'Treci mai departe când ții 60 s într-o singură serie.', 'Fesierii și abdomenul strânse.'] }),
  ex({ id: 'llpt_plank', name: 'Long-Lever Pelvic Tilt Plank', pattern: 'abs', tier: 'isolation', equipment: ['bodyweight'], targets: { abs: 1 }, step: 0, timed: true, techniques: [],
    cues: ['Coatele puse mai în față decât la Plank.', 'Bazinul răsucit spre coaste, fesierii strânși.', 'Mult mai grea: câteva zeci de secunde ajung.'] }),
  ex({ id: 'dragon_flag', name: 'Dragon Flag', pattern: 'abs', tier: 'isolation', equipment: ['bench'], targets: { abs: 1 }, step: 0, reps: [5, 10], techniques: [],
    cues: ['Culcat pe bancă, te ții ferm de ea în spatele capului; sprijinul e pe partea de sus a spatelui, nu pe gât.', 'Corpul drept de la umeri la glezne, fesierii și abdomenul strânse.', 'Cobori încet, cam 3 secunde, și te oprești înainte să se arcuiască spatele jos.', 'Mai ușor: genunchii la piept, apoi un picior întins, sau doar coborârea.', 'Dacă te doare spatele jos, revii la Reverse Crunch.'] }),
  ex({ id: 'db_shrug', name: 'Dumbbell Shrug', pattern: 'traps', tier: 'isolation', equipment: ['db'], targets: { traps: 1 }, step: 2, techniques: ['cheat', 'drop', 'myo'],
    cues: ['Pauză sus.', '1–2 secunde în întindere jos.', 'Curelele ajută la greutăți mari.'], focus: 'Strânge sus, întinde jos.' }),
  ex({ id: 'bb_shrug', name: 'Barbell Shrug', pattern: 'traps', tier: 'isolation', equipment: ['barbell'], targets: { traps: 1 }, step: 2.5, techniques: ['cheat', 'myo'],
    cues: ['Bara aproape de coapse.', 'Umerii urcă drept în sus, fără rotiri.', 'O clipă sus, apoi întindere jos.'], focus: 'Strânge sus, întinde jos.' }),
  ex({ id: 'trapbar_shrug', name: 'Trap Bar Shrug', pattern: 'traps', tier: 'isolation', equipment: ['barbell'], targets: { traps: 1 }, step: 2.5, techniques: ['cheat', 'myo'],
    cues: ['Stai în mijlocul barei, brațele lângă corp.', 'Umerii urcă drept în sus.', 'O clipă sus, apoi întindere jos.'], focus: 'Strânge sus, întinde jos.' }),
  ex({ id: 'abduction', name: 'Machine Hip Abduction', pattern: 'abduction', tier: 'isolation', equipment: ['machine'], targets: { glutes: 0.5 }, step: 2.5, techniques: ['drop', 'myo'],
    cues: ['Te apleci puțin în față: lucrează mai mult fesierul mijlociu.', 'Deschidere completă.', 'Revenire controlată.'] }),
  ex({ id: 'cable_abduction', name: 'Cable Hip Abduction', pattern: 'abduction', tier: 'isolation', equipment: ['cable'], targets: { glutes: 0.5 }, step: 1.25, techniques: ['drop', 'myo'],
    cues: ['Manșeta la gleznă, scripetele jos.', 'Te sprijini și duci piciorul în lateral, fără să înclini trunchiul.', 'Revenire controlată.'] }),
  ex({ id: 'weighted_abduction', name: 'Weighted Hip Abduction', pattern: 'abduction', tier: 'isolation', equipment: ['bodyweight'], targets: { glutes: 0.5 }, step: 1.25, techniques: [],
    cues: ['Culcat pe o parte, greutatea pe coapsa de sus.', 'Piciorul de sus urcă fără să se rotească.', 'Repetări multe, control.'] }),
];

const byId = new Map(EXERCISES.map((e) => [e.id, e]));

export function exerciseById(id: string): Exercise | undefined {
  return byId.get(id);
}

/** The abs work that curls the pelvis up. */
const LOWER_ABS = ['chair_leg_raise', 'hanging_leg_raise', 'leg_raise', 'reverse_crunch', 'dragon_flag'];
export const isLowerAbs = (e: Exercise) => LOWER_ABS.includes(e.id);

/** Stand-ins the user asked for (2026-12-25), next to the printed ones. Only a tap picks them, never the autopilot. */
export const byHandOnly = (e: Exercise) => e.id === 'dragon_flag';
export const extraSubs = (e: Exercise): string[] => (isLowerAbs(e) && !byHandOnly(e) ? ['dragon_flag'] : []);

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Piept', back: 'Spate', sideDelts: 'Umeri laterali', rearDelts: 'Umeri posteriori', quads: 'Cvadricepși',
  hamstrings: 'Femurali', glutes: 'Fesieri', calves: 'Gambe', biceps: 'Biceps', triceps: 'Triceps', abs: 'Abdomen', traps: 'Trapez',
};

export const MUSCLES: Muscle[] = ['chest', 'back', 'sideDelts', 'rearDelts', 'quads', 'hamstrings', 'glutes', 'calves', 'biceps', 'triceps', 'abs', 'traps'];

/** The empty Olympic bar: a lift done with it cannot weigh less. The EZ and the trap bar come in other weights. */
const OTHER_BARS = ['ez_curl', 'skull_crusher', 'trapbar_shrug'];
export const barOf = (e: Exercise): number => (e.equipment.includes('barbell') && !OTHER_BARS.includes(e.id) ? 20 : 0);

/** A record with one value per muscle. */
export function byMuscle<T>(f: (m: Muscle) => T): Record<Muscle, T> {
  return {
    chest: f('chest'), back: f('back'), sideDelts: f('sideDelts'), rearDelts: f('rearDelts'), quads: f('quads'), hamstrings: f('hamstrings'),
    glutes: f('glutes'), calves: f('calves'), biceps: f('biceps'), triceps: f('triceps'), abs: f('abs'), traps: f('traps'),
  };
}
