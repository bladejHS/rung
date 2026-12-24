/* The ladder: two rails and ten rungs, in the order of the book, each in the app's own words, with what the app does
   with it for the user. Source: "The Muscle Ladder" (Nippard, 2024), chapters 1–13, paraphrased, not quoted. */
export interface Rung {
  id: string;
  n: number;
  title: string;
  line: string;
  photo: string;
  points: string[];
  app: string;
}

export const RAILS: Rung[] = [
  {
    id: 'sustain', n: 0, title: 'Sustenabilitate', line: 'Plăcut, sigur, în ritmul tău.', photo: 'night',
    points: [
      'Un program bun e unul pe care îl poți ține ani de zile: alegi exerciții și intervale de repetări care îți plac, toate construiesc mușchi.',
      'Chiar și 30–60 de minute de forță pe săptămână scad cu 10–20% riscul de deces, de boli de inimă, cancer și diabet.',
      'Sala e sigură: 2–4 accidentări la 1.000 de ore, față de 15–81 la fotbal sau rugby. Contează volumul total, refacerea și tehnica.',
      'Semnale că ai nevoie de 1–2 săptămâni mai ușoare: dureri de articulații care nu trec, forță în scădere, epuizare, febră musculară extremă, lipsă de chef, somn prost.',
      'Somnul: 7–9 ore, poate 8–9 dacă te antrenezi greu. Trei nopți de câte 3 ore scad forța la exercițiile mari.',
      'Băile de gheață după antrenament, mai lungi de 5–10 minute, frânează creșterea. Sauna, masajul și rolul au dovezi slabe.',
      'Durerea: fără catastrofe, cu răbdare. Găsești un punct nou de intrare (alt exercițiu, mai puțină greutate, o amplitudine fără durere) și urci treptat înapoi.',
    ],
    app: 'Aplicația citește singură din jurnal forța în scădere și nopțile scurte. Când două semne apar deodată, descărcarea pornește fără să o ceri. O zi ratată se mută singură, iar după o durere bifată în Recuperare programul trece pe variantele care o menajează.',
  },
  {
    id: 'mindset', n: 0, title: 'Mentalitate', line: 'Așteptări realiste, obiective de proces, obiceiuri.', photo: 'runner',
    points: [
      'Ritmul realist de câștig muscular la bărbați: 4,5–11 kg în primul an, 2–4,5 în al doilea, 1–3,5 în al treilea, apoi tot mai puțin.',
      'Compară-te cu tine cel neantrenat, nu cu alții.',
      'Obiective pe trei niveluri: de ce o faci, ce vrei să atingi și obiceiurile exacte de fiecare zi. Obiectivele de proces bat obiectivele de rezultat.',
      'Progresul se vede întâi în forță, cel mai bun indicator, apoi în pozele făcute lunar la început, în aceeași lumină.',
      'Obiceiuri: lipești ceva plăcut de antrenament, legi obiceiul nou de unul vechi, schimbi mediul, cauți oameni care te susțin și rămâi flexibil.',
    ],
    app: 'Seara, Azi îți spune ce a fost bine, ce nu a mers și ce urmează, judecând doar ce ai făcut. Progres arată prezența pe opt săptămâni, forța pe exercițiile mari și recordurile. Motivul tău stă pe Azi, iar pozele ți le amintesc eu la patru săptămâni.',
  },
];

export const RUNGS: Rung[] = [
  {
    id: 'technique', n: 1, title: 'Tehnică', line: 'Controlul coborârii, amplitudine completă.', photo: 'balance',
    points: [
      'Coborârea controlată e la fel de importantă ca urcarea. Durate de 2–8 secunde pe repetare dau aceeași creștere; sub 2 secunde e prea repede.',
      'Amplitudinea corectă: întindere jos, contracție sus, aceeași la orice greutate.',
      'Repetările parțiale în zona de întindere sunt cel puțin la fel de bune ca cele complete; cele în zona scurtă sunt mai slabe.',
      'Fără elan: tensiunea rămâne pe mușchiul țintă și progresul se poate măsura corect.',
      'Respirația: inspiri la coborâre, expiri la urcare. Manevra Valsalva doar pe exercițiile grele, după câteva luni, și cu acordul medicului dacă ai tensiune mare.',
    ],
    app: 'Fiecare exercițiu din program are lista lui de verificare în Tehnică, plus indicația de concentrare acolo unde contează.',
  },
  {
    id: 'selection', n: 2, title: 'Alegerea exercițiilor', line: 'Cele șase mișcări de bază, apoi izolarea.', photo: 'rack',
    points: [
      'Cele șase tipare: Squat, Hip Hinge, Horizontal Push, Vertical Push, Horizontal Pull, Vertical Pull. Fiecare program are cel puțin unul din fiecare.',
      'Exercițiile compuse merg primele; izolarea umple golurile: umerii laterali și posteriori, bicepsul, tricepsul în întindere, femuralii, gambele, abdomenul.',
      'Leg Curl e aproape obligatoriu pentru femurali; Seated Leg Curl a crescut mai mult mușchiul decât Lying Leg Curl.',
      'Tricepsul crește mai bine cu Overhead Triceps Extension.',
      'Variație controlată: exerciții diferite de la o zi la alta, aceleași de la o săptămână la alta.',
      'Exercițiul optim: tensiune mare, se simte bine, e ușor de progresat. Evită ce doare și ce urăști.',
    ],
    app: 'Programul se potrivește cu aparatele pe care le ai, cu genunchii, cu bara pe spate și cu exercițiile pe care nu le vrei, iar fiecare exercițiu are două înlocuiri.',
  },
  {
    id: 'effort', n: 3, title: 'Efort', line: 'RPE și repetările în rezervă.', photo: 'gloves',
    points: [
      'Majoritatea oamenilor se opresc prea devreme: alegând o greutate de 10 repetări, au reușit în medie 16.',
      'Creșterea vine din tensiunea mecanică. Zona eficientă: 0–3 repetări rămase în rezervă.',
      'Eșecul și 1–2 repetări în rezervă cresc mușchiul la fel, dar eșecul obosește mai mult.',
      'Scara RPE: 10 = maxim; 9 = o repetare în rezervă; 8 = două; 7 = trei; 5–6 = patru-șase.',
      'Exercițiile compuse principale: RPE 6–8. Compusele secundare: 8–10. Izolarea: 9–10. Eșecul doar pe ultima serie.',
    ],
    app: 'Fiecare exercițiu are RPE-ul pentru primele serii și pentru ultima. Notezi RPE-ul fiecărei serii, iar aplicația ajustează greutatea seriei următoare și a sesiunii următoare.',
  },
  {
    id: 'overload', n: 4, title: 'Supraîncărcare progresivă', line: 'Dubla progresie, în fiecare săptămână.', photo: 'plate',
    points: [
      'Nouă căi: greutate, repetări, dubla progresie, serii în plus, tehnică mai bună, viteză, conexiunea minte–mușchi, pauze mai scurte, tehnici dincolo de eșec.',
      'Dubla progresie: adaugi repetări până la capătul de sus al intervalului, apoi urci greutatea și revii jos.',
      'Indicații de concentrare: strânge bicepsul ca să miști greutatea; simte dorsalii întinzându-se; gândește-te la mijlocul umărului; strânge și întinde femuralii.',
      'Începătorii țin aceleași exerciții 3–6 luni; avansații rotesc variațiile la 2–6 luni, păstrând tiparele. Fiecare exercițiu cel puțin o lună.',
    ],
    app: 'După fiecare antrenament, aplicația îți propune greutatea și repetările pentru data viitoare. Dacă ganterele s-au terminat, trece la repetări, coborâre lentă și pauză în întindere.',
  },
  {
    id: 'volume', n: 5, title: 'Volum', line: 'Serii grele pe grupă, pe săptămână.', photo: 'barbell',
    points: [
      'Volumul se numără în serii grele: RPE 6 sau mai mult la exercițiile principale, 7 sau mai mult la celelalte. Încălzirea nu se pune.',
      'Primele 10 serii pe săptămână aduc cel mai mult; între 10 și 20 câștigul scade; peste 20 se aplatizează; peste 30 strică.',
      'Începător: cam 10 serii pe grupă. Intermediar și avansat: 10–20. Menținerea: 4–8.',
      'Bicepsul și tricepsul se numără doar din izolare.',
      'Program scurt: jumătate din serii.',
      'La platou: cu 20% mai mult volum. Dacă e prea mult (forța scade, articulațiile se plâng), cobori sub nivelul vechi.',
    ],
    app: 'Program îți arată seriile pe fiecare grupă față de intervalul pentru nivelul tău. La un platou, aplicația verifică întâi prezența, recuperarea și efortul, apoi pune o serie în plus sau scoate una; punctele slabe primesc din start mai mult, de la intermediar.',
  },
  {
    id: 'splits', n: 6, title: 'Împărțire și frecvență', line: 'Cum se așază săptămâna.', photo: 'lanes',
    points: [
      'Upper/Lower în 4 zile e recomandarea numărul unu.',
      'Full Body de 2 ori pentru începători sau oameni ocupați, de 3 ori pentru cei mai mulți începători.',
      'Push/Pull/Legs începe cu Pull; 6 zile cu o zi liberă.',
      'Hibrid: două zile Upper/Lower de forță și trei zile Push/Pull/Legs.',
      'Frecvența contează puțin dacă volumul e același. Alegi ce poți ține.',
    ],
    app: 'Împărțirea vine din zilele tale și din nivel. Dacă lipsești o zi, săptămâna se rearanjează singură, cu o zi liberă între antrenamentele pentru aceiași mușchi. Dacă un bloc întreg iese sub 60%, următorul are o zi mai puțin.',
  },
  {
    id: 'load', n: 7, title: 'Greutate și repetări', line: 'Intervale de lucru și %1RM.', photo: 'plate',
    points: [
      'Orice interval între 5 și 30 de repetări construiește mușchi, dacă efortul e aproape de eșec.',
      'Pentru masă: 60–80% din serii la 6–15 repetări, 10–20% la 1–5, 10–20% la 15–30.',
      'Compusele mari: 6–10. Izolarea și exercițiile de simțit mușchiul: 10–15.',
      'Pentru forță: 50–80% din serii la 1–5 repetări.',
      'După prima serie: dacă RPE-ul a ieșit cu peste 1 mai mare decât ținta, scazi 5–10%; mai mic, urci 5–10%.',
    ],
    app: 'Intervalele vin din obiectivul tău, iar calculatorul de 1RM și tabelul cu procente sunt în Tehnică.',
  },
  {
    id: 'rest', n: 8, title: 'Pauze', line: 'Cât stai între serii.', photo: 'ridge',
    points: [
      'Izolare: 1–2 minute. Compuse ușoare sau la aparat: 2–3. Compuse grele: 3–5.',
      'Sub un minut, greutatea și volumul scad.',
      'Superseturile economisesc timp doar între mușchi diferiți: agonist cu antagonist sau Upper cu Lower, cu 30–60 de secunde între ele.',
      'Nu pui în superset exerciții compuse grele.',
    ],
    app: 'Cronometrul de pauză pornește singur după fiecare serie, cu timpul potrivit exercițiului.',
  },
  {
    id: 'advanced', n: 9, title: 'Tehnici avansate', line: 'Doar după ce te opresc cele simple.', photo: 'handstand',
    points: [
      'Tehnicile avansate sunt pentru platourile încăpățânate, după primul an sau doi. Cei mai mulți progresează fără ele.',
      'O tehnică duce seria dincolo de eșec și obosește mult: se face doar pe ultima serie, la puține exerciții.',
      'Dropset-ul și myo-reps se fac doar la aparate și la izolare. Nimic dincolo de eșec sub o bară care te poate prinde.',
      'Repetările parțiale în întindere au cele mai bune dovezi. Dropset-ul crește mușchiul cât o serie obișnuită, în mai puțin timp.',
      'Repetările de după eșec nu intră în jurnal: progresul se măsoară doar în cele curate.',
    ],
    app: 'De la intermediar, ultima serie primește singură tehnica potrivită: cea tipărită în carte sau, la programul făcut din răspunsurile tale, la cel mult două exerciții pe zi. În antrenament ai pașii și greutatea pentru dropset, iar din fișa exercițiului pui sau scoți una cu o atingere. În descărcare nu e niciuna.',
  },
  {
    id: 'period', n: 10, title: 'Periodizare', line: 'Blocuri, descărcări, prioritate.', photo: 'turf',
    points: [
      'Un bloc: 4–8 săptămâni de construcție, apoi o săptămână de descărcare.',
      'Descărcarea: cu 30–50% mai puține serii, RPE cu 1–3 mai mic, greutăți cu 5–10% mai mici.',
      'Pauzele de 2–3 săptămâni nu pierd nimic important.',
      'Prioritate: exercițiile cheie și grupele slabe vin primele în săptămână și în antrenament, după o zi liberă.',
      'Specializare pentru avansați: cu 20–40% mai mult volum pentru 1–2 grupe, 4–12 săptămâni.',
    ],
    app: 'Blocul se termină singur cu descărcarea, iar la două semne de oboseală aceasta vine mai devreme. La un bloc nou, aplicația rotește cel mult două exerciții ajutătoare care au stat destul. După două săptămâni de pauză, blocul reîncepe.',
  },
];

export const ALL_STEPS = [...RAILS, ...RUNGS];
