// All visible text of the app, in Dutch, in one place (NFR-10, AC-40). W-codes are never shown (K15).
// All texts follow the design, teksten-bouwfase.md (B105) and the designer's review of step 8 (B128).
import type { Finding } from '../core/check/check';
import type { FieldSize, SegmentKey } from '../core/model/types';

/** 600 → "10:00" */
export function mmss(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
/** Minutes, for "bron 15 min". */
export const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;
/** Field as the source names it: "40 x 20 m" (length x width). */
export const field = (f: FieldSize) => `${f.length} x ${f.width} m`;
/** The room as the design shows it: "25 x 34 m" (width x length, S1, S4). */
export const room = (r: FieldSize) => `${r.width} x ${r.length} m`;
const fields = (fs: FieldSize[]) => fs.map(field).join(' of ');

/** "Blok 2" or "Partij" (W-04: the number of exercise blocks varies, B161; no closing, B160). */
export function segmentLabel(key: SegmentKey): string {
  return key === 'match' ? 'Partij' : `Blok ${key.slice(5)}`;
}

/** Line in the summary at the top (S4, K07): what deviates and which requirement. */
export function findingSummary(f: Finding): string {
  switch (f.code) {
    case 'W3':
      return `Partij: ${mmss(f.durationSeconds)} min (eis: partij ≥ 15 min)`;
    case 'W5':
      return `${segmentLabel(f.segment)}: voor ${f.min}–${f.max} kinderen, je hebt er ${f.count}`;
    case 'W7':
      return f.segment === 'match'
        ? `Partijveld ${fields(f.fields)} past niet in je ruimte van ${room(f.room)} (eis: past in je ruimte)`
        : `${segmentLabel(f.segment)}: veld ${fields(f.fields)} past niet in je ruimte van ${room(f.room)} (eis: past in je ruimte)`;
    default:
      return findingAtSegment(f);
  }
}

/** The same finding at the segment itself (S4, K07; S3 for the info lines). */
export function findingAtSegment(f: Finding): string {
  switch (f.code) {
    case 'W3':
      return 'Korter dan 15 min (eis: partij ≥ 15 min)';
    case 'W5':
      return `Voor ${f.min}–${f.max} kinderen, je hebt er ${f.count}`;
    case 'W7':
      return `Veld ${fields(f.fields)} past niet in ${room(f.room)}`;
    case 'noFieldSize':
      return 'Bron noemt geen veldmaat, controleer zelf of het past';
    case 'shortGames':
      return 'Let op: de bron raadt korte potjes van ca. 3 min aan, met steeds nieuwe teams.';
    case 'swapTip':
      return 'Tip: laat halverwege 1 speler van team wisselen.';
    case 'notInCatalog':
      // Definitive (B108).
      return 'Deze oefening staat niet meer in de catalogus.';
  }
}

/** Header of the summary (S4): "4 afwijkingen. Starten kan toch.", after the warning icon (K37). */
export const findingsHeader = (n: number) => `${n} ${n === 1 ? 'afwijking' : 'afwijkingen'}.`;
export const findingsCanStart = 'Starten kan toch.';

const WEEKDAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
/** "2026-12-14 18:40" → "ma 14-12" (S2b, S2c). */
export function shortDate(createdAt: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(createdAt);
  if (!m) return createdAt;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return `${WEEKDAYS[d.getDay()]} ${m[3]}-${m[2]}`;
}

export const T = {
  appTitle: 'Training O7',
  back: 'Terug',
  start: 'Start',
  settings: 'Instellingen',

  // S2 start screen
  howMany: 'Hoeveel kinderen zijn er?',
  onlyFourToEight: 'Alleen 4 t/m 8.',
  makeProposal: 'Maak training',
  roomLine: (r: FieldSize) => `Ruimte ${room(r)}`,
  change: 'wijzig',
  lastWillAppear: 'Je laatst gemaakte training verschijnt hier, zodat je hem op het veld met één tik start.',
  lastTraining: 'Laatst gemaakte training',
  madeOn: (createdAt: string, count: number, today: number | null = null) =>
    `Gemaakt op ${shortDate(createdAt)} · ${count} kinderen${today !== null && today !== count ? ` · vandaag ${today}` : ''}`,
  deviations: (n: number) => `${n} ${n === 1 ? 'afwijking' : 'afwijkingen'}`,
  adjust: 'Aanpassen',
  count: 'Aantal',
  orMakeNew: 'Of maak een nieuwe training',
  chooseCountFirst: 'Kies eerst het aantal kinderen. Een nieuwe training vervangt die hierboven.',
  matchShort: (a: number, b: number) => `Partij ${a} tegen ${b}`,
  storageFailed: 'Instellingen worden op deze telefoon niet onthouden.',
  // B134 (V8-1): a training runs while the trainer is on the start screen (e.g. after the browser's back button).
  runningLine: 'Er loopt een training',
  toTimer: 'Naar de timer',

  // S2c confirmation (K09)
  confirmTitle: 'Nieuwe training maken?',
  confirmText: (createdAt: string, oldCount: number, newCount: number) =>
    `Je training van ${shortDate(createdAt)} (${oldCount} kinderen) wordt vervangen door een nieuwe training voor ${newCount} kinderen. Dat kun je niet ongedaan maken.`,
  confirmYes: 'Ja, maak nieuwe training',
  confirmNo: 'Nee, houd mijn training',

  // S3 proposal
  proposal: 'Training',
  /** aria-label of the back button in S3-T2 (B159). */
  backToTraining: 'Terug naar training',
  /** B153 point 1, ontwerp v5 S3-T1a: the hint at the bottom while the rest of the proposal is below. */
  scrollHint: 'verder: partij · totaal · nieuwe training',
  children: 'kinderen',
  /** ontwerp v6: "Verdeling van 45 minuten: blok 1 tot 3 elk 10, partij 15". */
  timeBarLabel: (blockMinutes: number[], matchMinutes: number) => {
    const total = blockMinutes.reduce((a, b) => a + b, matchMinutes);
    const k = blockMinutes.length;
    const same = k > 0 && blockMinutes.every((m) => m === blockMinutes[0]);
    const blocks =
      k === 0
        ? 'alleen de partij'
        : same && k > 1
          ? `blok 1 tot ${k} elk ${blockMinutes[0]}`
          : blockMinutes.map((m, i) => `blok ${i + 1} ${m}`).join(', ');
    return `Verdeling van ${total} minuten: ${blocks}, ${k === 0 ? '' : 'partij '}${matchMinutes}`;
  },
  replace: 'Vervang',
  matchLine: (name: string, a: number, b: number, f: FieldSize) => `${name} · ${a} tegen ${b} · ${field(f)}`,
  // K41 (ontwerp v6): the block stepper in S3 and the line under it; also the S2b line.
  blocksTitle: 'Blokken',
  blockFewer: '1 blok minder',
  blockMore: '1 blok meer',
  blocksMeaning: (n: number, total: string) =>
    n <= 1 ? `alleen de partij · ${total}` : `${n - 1} ${n - 1 === 1 ? 'oefening' : 'oefeningen'} + partij · ${total}`,
  blocksLine: (n: number, total: string) => `${n} ${n === 1 ? 'blok' : 'blokken'} · ${total}`,
  total: 'Totaal',
  newProposal: 'Nieuwe training',
  restoreStandard: 'Herstel standaardverdeling',
  shorter: '1 minuut korter',
  longer: '1 minuut langer',
  repeatLine: (sameAs: string, fitting: number) =>
    `Zelfde oefening als ${sameAs.toLowerCase()}: er ${fitting === 1 ? 'past maar 1 oefening' : `passen maar ${fitting} oefeningen`} in je ruimte`,

  // S3-T2 replace
  replaceTitle: (block: string) => `Vervang ${block.toLowerCase()}`,
  tabFits: (n: number) => `Past (${n})`,
  tabWarn: (n: number) => `Met waarsch. (${n})`,
  childrenRange: (min: number, max: number) => `${min}–${max} kinderen`,
  alreadyIn: (block: string) => `al in ${block.toLowerCase()}`,
  fitsBadge: 'past',
  choose: 'Kies',
  // W-07 (FR-25, B184): the details of an exercise open with the round button; the name is no button.
  detailsShow: (name: string) => `Uitleg van ${name} tonen`,
  detailsHide: (name: string) => `Uitleg van ${name} verbergen`,
  detailsSetup: 'Indeling:',
  detailsPlayers: 'Kinderen:',
  playersRange: (min: number, max: number) => `${min}–${max}`,
  noneInTab: 'Geen oefeningen in deze lijst.',
  sourceKnvb: 'Bron: KNVB Rinus',

  // S3-M no proposal (K30)
  noProposalTitle: 'Geen training mogelijk',
  noRoom: (r: FieldSize) => `Er is geen oefening die past in je ruimte van ${room(r)}.`,
  smallest: (f: FieldSize) => `De kleinste oefening in de app vraagt ${field(f)}.`,
  // Count variant (B82, B93): wording from the approved design v3 (note at S3), confirmed by the PM.
  noCount: (n: number) => `Er is geen oefening voor ${n} kinderen.`,
  changeRoom: 'Ruimte wijzigen',
  otherCount: 'Ander aantal kiezen',
  backHome: 'Terug naar startscherm',
  nothingReplaced: 'Je laatst gemaakte training blijft ongewijzigd staan; er is niets vervangen.',

  // S13 "Zo werkt de app" (W-06, B176; teksten-bouwfase.md §4, word for word, AC-62).
  helpButton: 'Uitleg',
  helpTitle: 'Zo werkt de app',
  helpScrollHint: 'verder: meer onderwerpen',
  helpTopics: [
    {
      title: 'Wat doet de app?',
      text: 'De app stelt een training samen met oefeningen van de KNVB en sluit altijd af met een partij. Op het veld helpen een timer en een spiekbrief.',
    },
    {
      title: 'Een training maken',
      text: 'Kies op het startscherm hoeveel kinderen er zijn (4 tot en met 8) en tik op Maak training. De eerste keer krijg je 3 oefeningen van 10 minuten en als laatste blok de partij van 15 minuten. In de training kies je met Blokken 1 tot 6 blokken; de partij blijft altijd de laatste. De app onthoudt dat aantal voor je volgende training. Je training blijft op het startscherm staan tot je een nieuwe maakt.',
    },
    {
      title: 'Aanpassen en waarschuwingen',
      text: 'Wijzig de duur per minuut, kies een andere oefening met Vervang, of laat met Nieuwe training andere oefeningen kiezen. Tik op het rondje met de pijl rechtsboven in een blok voor de schets en de uitleg; bij Vervang werkt dat net zo. Een waarschuwing betekent: de partij is korter dan 15 minuten, een oefening past niet bij het aantal kinderen, of een veld past niet in je ruimte. Het is een melding, geen verbod.',
    },
    {
      title: 'Op het veld',
      text: 'Tik op Start. De timer telt af en gaat aan het eind van een blok vanzelf door. Met Pauze zet je hem stil, met Volgende ga je eerder door. Vergist? Tik dan meteen op Ongedaan maken. Tik op DAARNA om de spiekbrief van het volgende blok te zien. Komen er meer of minder kinderen, tik dan op het startscherm op Aantal, of tijdens de training op het tandwiel en bij Kinderen vandaag op Wijzig; dat geldt alleen voor vandaag. Het scherm blijft aan zolang de timer loopt.',
    },
    {
      title: 'Instellingen',
      text: 'Via het tandwiel op het startscherm stel je je ruimte in, het thema (licht of donker) en geluid en trillen. Het signaal komt alleen als de app in beeld is en het scherm aan staat.',
    },
    {
      title: 'Waar komen de oefeningen vandaan?',
      text: 'Alle oefeningen komen van de KNVB. Op de spiekbrief staat bij elke oefening een link naar de pagina van de KNVB. De schetsen en de uitleg in de app zijn eigen werk.',
    },
    {
      title: 'Wat onthoudt de app?',
      text: 'Je instellingen en je laatste training blijven alleen op deze telefoon, niet online.',
    },
  ],

  // S1 settings
  roomTitle: 'Ruimte',
  roomHelp: 'De app kiest alleen oefeningen die hierin passen. Standaard 25 x 34 m.',
  length: 'Lengte',
  width: 'Breedte',
  metres: (n: number) => `${n} m`,
  meterShorter: '1 meter korter',
  meterLonger: '1 meter langer',
  meterNarrower: '1 meter smaller',
  meterWider: '1 meter breder',
  themeTitle: 'Thema',
  light: 'Licht',
  dark: 'Donker',
  signalTitle: 'Signaal aan het eind van een onderdeel',
  sound: 'Geluid',
  vibration: 'Trillen',
  on: 'Aan',
  off: 'Uit',
  signalHelp:
    'Het signaal klinkt alleen als de app in beeld is en het scherm aan staat. De app houdt het scherm aan zolang de timer loopt.',
  localOnly:
    'Alles wordt alleen op deze telefoon onthouden, niet online. Er wordt nergens om namen van kinderen gevraagd.',
  catalogVersion: (v: string) => `Catalogus: versie ${v}`,

  // "Kan niet laden" (B92, B105; teksten-bouwfase.md §1): S3-M pattern instead of the start screen.
  loadErrorTitle: 'Kan de oefeningen niet laden',
  loadErrorText: 'Controleer je internet en probeer het opnieuw.',
  loadErrorKept: 'Je instellingen en je training staan nog op deze telefoon.',
  loadErrorRetry: 'Opnieuw proberen',

  // "Er loopt nog een training" (B92, B105; teksten-bouwfase.md §2): S2c pattern at "Start" (step 8).
  // Only at "Start" until F4-04 is decided; the dialog takes its texts from here, so adding it
  // to "Maak training" later is a matter of calling the same dialog.
  runningTitle: 'Er loopt nog een training',
  runningTraining: (createdAt: string, count: number, countToday: number) =>
    `Training van ${shortDate(createdAt)} · ${count} kinderen${countToday !== count ? ` · vandaag ${countToday}` : ''}`,
  runningNow: (segment: string, name: string | null, remaining: string) =>
    `Nu: ${segment}${name ? ` · ${name}` : ''} · nog ${remaining}`,
  runningWarning: 'Start je opnieuw, dan stopt deze training. Dat kun je niet ongedaan maken.',
  runningYes: 'Ja, stop en start opnieuw',
  runningNo: 'Nee, ga door met deze training',

  // End of the closing (B92, B105; teksten-bouwfase.md §3), used in step 8. If the training ended
  // while the app was not visible, or the app opens after the end: close silently, start screen (B100, B105).
  afterClosing: (planned: string) => `van ${planned} · daarna klaar`,
  nextIsEnd: 'Training klaar',
  doneTitle: 'Training klaar',
  donePlanned: (planned: string, skipped: number) =>
    `Gepland ${planned}${skipped > 0 ? ` · ${skipped} ${skipped === 1 ? 'onderdeel' : 'onderdelen'} overgeslagen` : ''}`,
  doneKept: (count: number) =>
    `Deze training blijft op je telefoon staan, voor ${count} kinderen, tot je een nieuwe maakt.`,
  toStart: 'Naar het startscherm',

  // Name shown for an exercise that is no longer in the catalog (architectuur §3.5); definitive (B110).
  notInCatalogName: 'Oefening niet meer in de catalogus',
} as const;

/** "07:42": the timer shows two digits for the minutes (S7, S8, S12). */
export function timerText(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

/** Execution mode S6–S12 (schermontwerpen v3; teksten-bouwfase.md, B105; review of the designer, B128). */
export const X = {
  /** Upper case via CSS (stijl-kalklijn.md §1), so the text itself stays readable. */
  nowLabel: (segment: string) => `Nu · ${segment}`,
  progress: (index: number, total: number, remaining: string) => `Onderdeel ${index} van ${total} · nog ${remaining}`,
  ofAuto: (planned: string) => `van ${planned} · daarna automatisch door`,
  ofDone: (planned: string) => `van ${planned} · daarna klaar`,
  pausedOf: (planned: string) => `van ${planned} · gepauzeerd`,
  next: 'Daarna',
  nextSegment: (label: string, duration: string) => `${label} · ${duration}`,
  /** B142, ontwerp v5 S7: tappable DAARNA with "Daarna · Blok 3 · 10:00" (upper case via CSS), the name, and a hint. */
  nextHead: (label: string, duration: string) => `Daarna · ${label} · ${duration}`,
  nextTapHint: 'Tik voor de spiekbrief',
  nextAria: (label: string, name: string, minutes: number) =>
    `Daarna: ${label.toLowerCase()}, ${name}, ${minutes} minuten. Tik om de spiekbrief te bekijken`,
  matchTeams: (a: number, b: number) => `${a} tegen ${b}`,
  soundOn: 'geluid aan',
  soundOff: 'geluid uit',
  vibrationOn: 'trillen aan',
  vibrationOff: 'trillen uit',
  screenOn: 'scherm blijft aan',
  screenMayGoOff: 'scherm kan uitgaan',
  soundBlocked: 'Geluid geblokkeerd · tik hier',
  /** Replaces "trillen aan" when vibration is on but the phone cannot vibrate (B128). */
  noVibration: 'trillen werkt niet',
  pause: 'Pauze',
  resume: 'Hervat',
  nextButton: 'Volgende',
  undo: 'Ongedaan maken',
  cheatSheet: 'Spiekbrief',
  cheatSheetMatch: 'Spiekbrief partij',
  settingsLabel: 'Instellingen: geluid, trillen, thema, aantal',
  progressLabel: (index: number, total: number) => `Onderdeel ${index} van ${total}`,

  // S7c
  duringTitle: 'Tijdens de training',
  close: 'Sluiten',
  soundAtEnd: 'Geluid bij einde',
  vibrationAtEnd: 'Trillen bij einde',
  theme: 'Thema',
  childrenToday: (n: number) => `Kinderen vandaag: ${n}`,
  change: 'Wijzig',
  // B153 point 2: as in ontwerp v5 S7c.
  duringHelp:
    'Signaal aan het eind van elk onderdeel, alleen met de app in beeld en het scherm aan. De timer loopt door terwijl dit paneel open is. Dit zijn dezelfde instellingen als in Instellingen.',
  stopTraining: 'Stop training',
  stopTitle: 'Training stoppen?', // K09
  stopText: 'Dat kun je niet ongedaan maken. Je training blijft op het startscherm staan.',
  stopYes: 'Ja, stop training',
  stopNo: 'Nee, ga door',

  // S6
  countTitle: 'Aantal kinderen vandaag',
  /** B153 point 3, ontwerp v5 S6: the header on two lines, "Vandaag" over "Aantal kinderen". */
  countEyebrow: 'Vandaag',
  countHead: 'Aantal kinderen',
  madeFor: (made: number, today: number) =>
    today === made
      ? `Gemaakt voor ${made} kinderen.`
      : `Gemaakt voor ${made}. Alleen vandaag ${today}; je training blijft voor ${made} onthouden.`,
  allFit: (n: number) => `Alle oefenvormen passen bij ${n} kinderen.`,
  matchBecomes: (a: number, b: number, f: string) => `Partij wordt ${a} tegen ${b} op ${f}.`,
  done: 'Klaar',

  // S9, S10 (S11a fell away, B139)
  backToTimer: 'Timer',
  /** K34 (ontwerp v5 S9): "Terug naar de timer, nog 8 minuten 12". */
  backToTimerLabel: (ms: number) => {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(sec / 60);
    return `Terug naar de timer, nog ${m} ${m === 1 ? 'minuut' : 'minuten'} ${sec % 60}`;
  },
  /** K34: the small first line of the cheat-sheet header; "Daarna" is X.next. */
  now: 'Nu',
  sheetHeader: (label: string, minutes: number) => `${label} · ${minutes} min`,
  materials: 'Materiaal:',
  duration: 'Duur:',
  // W-03 (B145): the source duration is no longer shown; only the planned duration.
  durationLine: (planned: number, min: number, max: number) => `${planned} min · ${min}–${max} kinderen`,
  source: 'Bron: KNVB Rinus',
  matchSheetHeader: 'Partij · 15 min',
  matchSetupLine: (n: number, a: number, b: number, f: string) => `${n} kinderen: ${a} tegen ${b} · veld ${f}`,
  tip: 'Tip:',
  tipText: 'laat halverwege 1 speler van team wisselen.',
  tableChildren: 'Kinderen',
  tableTeams: 'Teams',
  tableField: 'Veld (m)',
  tableTeamsCell: (a: number, b: number, tip: boolean) => `${a} – ${b}${tip ? ' · tip wissel' : ''}`,
  shortGamesLabel: 'Let op:',
  shortGamesText: 'de bron raadt korte potjes van ca. 3 min aan, met steeds nieuwe teams.',

  // legend of the sketch symbols (S9, S10)
  legend: {
    child: 'kind',
    tagger: 'tikker',
    ball: 'bal',
    cone: 'hoedje',
    goal: 'doeltje',
    'team-a': 'team A',
    'team-b': 'team B',
    trainer: 'trainer',
    dribble: 'dribbelen',
    run: 'lopen',
    pass: 'passen',
  } as Record<string, string>,

  // S12
  continueTitle: 'Doorgaan waar je was?',
  trainingOf: (createdAt: string, made: number, today: number) =>
    `Training van ${shortDate(createdAt)} · ${made} kinderen${today !== made ? ` · vandaag ${today}` : ''}`,
  nowLine: (label: string, name: string | null) => `${label}${name ? ` · ${name}` : ''}`,
  nowPrefix: 'Nu:',
  ranOn: 'De timer is doorgelopen.',
  isPaused: 'De timer is gepauzeerd.',
  continue: 'Doorgaan',
  stopToStart: 'Stoppen, naar het startscherm',

  // S11b
  doneOf: (createdAt: string, made: number, today: number) =>
    `Training van ${shortDate(createdAt)} · ${today !== made ? `vandaag ${today}` : made} kinderen`,

  // Debug line for B87 (hidden)
  debug: (load: string, tap: string, sum: string, persist: string) =>
    `debug · laden ${load} · tik→timer ${tap} · som ${sum} · persist ${persist}`,
} as const;

export const EQUIPMENT_NAME: Record<string, [string, string]> = {
  ball: ['bal', 'ballen'],
  cone: ['hoedje', 'hoedjes'],
  bib: ['hesje', 'hesjes'],
  miniGoal: ['mini-doeltje', 'mini-doeltjes'],
  // B81, B93: a pole that is only a marker is shown as "hoedje".
  pole: ['hoedje', 'hoedjes'],
};
/** "6 ballen · 8 hoedjes" (FR-20); a marker pole as hoedje (B93). */
export function equipmentLine(lines: { kind: string; count: number }[]): string {
  // B121: cones and marker poles are one kind on the field, so their counts are added up.
  const totals = new Map<string, { names: [string, string] | undefined; kind: string; count: number }>();
  for (const l of lines) {
    const names = EQUIPMENT_NAME[l.kind];
    const key = names ? names[1] : l.kind;
    const t = totals.get(key) ?? { names, kind: l.kind, count: 0 };
    t.count += l.count;
    totals.set(key, t);
  }
  return [...totals.values()].map((t) => `${t.count} ${t.names?.[t.count === 1 ? 0 : 1] ?? t.kind}`).join(' · ');
}
