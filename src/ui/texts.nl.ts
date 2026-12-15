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

export const SEGMENT_LABEL: { readonly [K in SegmentKey]: string } = {
  block1: 'Blok 1',
  changeover1: 'Ombouwen',
  block2: 'Blok 2',
  drinkBreak: 'Drinkpauze',
  changeover2: 'Ombouwen',
  block3: 'Blok 3',
  changeover3: 'Ombouwen',
  match: 'Partij',
  closing: 'Afsluiting',
};

/** Line in the summary at the top (S4, K07): what deviates and which requirement. */
export function findingSummary(f: Finding): string {
  switch (f.code) {
    case 'W1':
      return `Totaal ${mmss(f.totalSeconds)} min (eis: 60 min)`;
    case 'W2':
      return 'Geen drinkpauze (eis: drinkpauze)';
    case 'W4':
      return `${SEGMENT_LABEL[f.segment]}: ${mmss(f.durationSeconds)} min (eis: blok ≤ 10 min)`;
    case 'W5':
      return `${SEGMENT_LABEL[f.segment]}: voor ${f.min}–${f.max} kinderen, je hebt er ${f.count}`;
    case 'W7':
      return f.segment === 'match'
        ? `Partijveld ${fields(f.fields)} past niet in je ruimte van ${room(f.room)} (eis: past in je ruimte)`
        : `${SEGMENT_LABEL[f.segment]}: veld ${fields(f.fields)} past niet in je ruimte van ${room(f.room)} (eis: past in je ruimte)`;
    default:
      return findingAtSegment(f);
  }
}

/** The same finding at the segment itself (S4, K07; S3 for the info lines). */
export function findingAtSegment(f: Finding): string {
  switch (f.code) {
    case 'W1':
      return `⚠ Totaal ${mmss(f.totalSeconds)} min (eis: 60 min)`;
    case 'W2':
      return '⚠ Geen drinkpauze (eis: drinkpauze)';
    case 'W4':
      return '⚠ Meer dan 10 min (eis: blok ≤ 10 min)';
    case 'W5':
      return `⚠ Voor ${f.min}–${f.max} kinderen, je hebt er ${f.count}`;
    case 'W7':
      return `⚠ Veld ${fields(f.fields)} past niet in ${room(f.room)}`;
    case 'noFieldSize':
      return 'Bron noemt geen veldmaat, controleer zelf of het past';
    case 'sourceDuration':
      return `Bron noemt ${minutes(f.sourceSeconds)}, hier korter gepland`;
    case 'shortGames':
      return 'Let op: de bron raadt korte potjes van ca. 3 min aan, met steeds nieuwe teams.';
    case 'swapTip':
      return 'Tip: laat halverwege 1 speler van team wisselen.';
    case 'notInCatalog':
      // Definitive (B108).
      return '⚠ Deze oefening staat niet meer in de catalogus.';
  }
}

/** Header of the summary (S4): "⚠ 4 afwijkingen. Starten kan toch." */
export const findingsHeader = (n: number) => `⚠ ${n} ${n === 1 ? 'afwijking' : 'afwijkingen'}.`;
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
  start: '▶ Start',
  settings: 'Instellingen',

  // S2 start screen
  howMany: 'Hoeveel kinderen zijn er?',
  onlyFourToEight: 'Alleen 4 t/m 8.',
  makeProposal: 'Maak voorstel',
  roomLine: (r: FieldSize) => `Ruimte ${room(r)}`,
  change: 'wijzig',
  lastWillAppear: 'Je laatst gemaakte training verschijnt hier, zodat je hem op het veld met één tik start.',
  lastTraining: 'Laatst gemaakte training',
  madeOn: (createdAt: string, count: number, today: number | null = null) =>
    `Gemaakt op ${shortDate(createdAt)} · ${count} kinderen${today !== null && today !== count ? ` · vandaag ${today}` : ''}`,
  okAll: '✓ Voldoet aan alle eisen',
  deviations: (n: number) => `⚠ ${n} ${n === 1 ? 'afwijking' : 'afwijkingen'}`,
  adjust: 'Aanpassen',
  count: 'Aantal',
  orMakeNew: 'Of maak een nieuwe training',
  chooseCountFirst: 'Kies eerst het aantal kinderen. Een nieuw voorstel vervangt de training hierboven.',
  matchShort: (a: number, b: number) => `Partij ${a} tegen ${b}`,
  storageFailed: 'Instellingen worden op deze telefoon niet onthouden.',
  // B134 (V8-1): a training runs while the trainer is on the start screen (e.g. after the browser's back button).
  runningLine: 'Er loopt een training',
  toTimer: 'Naar de timer',

  // S2c confirmation (K09)
  confirmTitle: 'Nieuwe training maken?',
  confirmText: (createdAt: string, oldCount: number, newCount: number) =>
    `Je training van ${shortDate(createdAt)} (${oldCount} kinderen) wordt vervangen door een nieuw voorstel voor ${newCount} kinderen. Dat kun je niet ongedaan maken.`,
  confirmYes: 'Ja, maak nieuw voorstel',
  confirmNo: 'Nee, houd mijn training',

  // S3 proposal
  proposal: 'Voorstel',
  children: 'kinderen',
  okTotal: (total: number) => `✓ ${mmss(total)} min · voldoet aan alle eisen`,
  rememberedDirectly: 'Wordt direct op deze telefoon onthouden.',
  timeBarLabel: 'Verdeling van de 60 minuten',
  replace: 'Vervang',
  sourceMinutes: (sec: number) => `bron ${minutes(sec)}`,
  matchFixed: 'vast',
  matchLine: (name: string, a: number, b: number, f: FieldSize) => `${name} · ${a} tegen ${b} · ${field(f)}`,
  matchNote: 'Eén blok van 15 min, zonder pauze; niet aan te passen of te vervangen.',
  total: 'Totaal',
  newProposal: 'Nieuw voorstel',
  newProposalHint: 'Kiest zo veel mogelijk andere oefeningen dan dit voorstel en vervangt het, na een bevestiging.',
  restoreStandard: 'Herstel standaardverdeling',
  shorter: '1 minuut korter',
  longer: '1 minuut langer',
  repeatLine: (sameAs: string, fitting: number) =>
    `Zelfde oefening als ${sameAs.toLowerCase()}: er ${fitting === 1 ? 'past maar 1 oefening' : `passen maar ${fitting} oefeningen`} in je ruimte`,
  sourceLink: (url: string) => url.replace(/^https:\/\//, ''),

  // S3-T2 replace
  replaceTitle: (block: string) => `Vervang ${block.toLowerCase()}`,
  tabFits: (n: number) => `Past (${n})`,
  tabWarn: (n: number) => `Met waarsch. (${n})`,
  childrenRange: (min: number, max: number) => `${min}–${max} kinderen`,
  alreadyIn: (block: string) => `al in ${block.toLowerCase()}`,
  fitsBadge: '✓ past',
  choose: 'Kies',
  replaceHint: 'Tik op een naam voor de schets en de uitleg.',
  noneInTab: 'Geen oefeningen in deze lijst.',
  sourceKnvb: 'Bron: KNVB Rinus ↗',
  equipmentLabel: 'Materiaal',

  // S3-M no proposal (K30)
  noProposalTitle: '⚠ Geen voorstel mogelijk',
  noRoom: (r: FieldSize) => `Er is geen oefening die past in je ruimte van ${room(r)}.`,
  smallest: (f: FieldSize) => `De kleinste oefening in de app vraagt ${field(f)}.`,
  // Count variant (B82, B93): wording from the approved design v3 (note at S3), confirmed by the PM.
  noCount: (n: number) => `Er is geen oefening voor ${n} kinderen.`,
  changeRoom: 'Ruimte wijzigen',
  otherCount: 'Ander aantal kiezen',
  backHome: 'Terug naar startscherm',
  nothingReplaced: 'Je laatst gemaakte training blijft ongewijzigd staan; er is niets vervangen.',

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
  themeHelp: 'Alleen voor de timer en de spiekbrief. Voorbereiden is altijd licht.',
  light: 'Licht',
  dark: 'Donker',
  signalTitle: 'Signaal aan het eind van een onderdeel',
  sound: '🔔 Geluid',
  vibration: '📳 Trillen',
  on: 'Aan',
  off: 'Uit',
  signalHelp:
    'Het signaal klinkt alleen als de app in beeld is en het scherm aan staat. De app houdt het scherm aan zolang de timer loopt.',
  localOnly:
    'Alles wordt alleen op deze telefoon onthouden, niet online. Er wordt nergens om namen van kinderen gevraagd.',
  catalogVersion: (v: string) => `Catalogus: versie ${v}`,

  // "Kan niet laden" (B92, B105; teksten-bouwfase.md §1): S3-M pattern instead of the start screen.
  loadErrorTitle: '⚠ Kan de oefeningen niet laden',
  loadErrorText: 'Controleer je internet en probeer het opnieuw.',
  loadErrorKept: 'Je instellingen en je training staan nog op deze telefoon.',
  loadErrorRetry: 'Opnieuw proberen',

  // "Er loopt nog een training" (B92, B105; teksten-bouwfase.md §2): S2c pattern at "▶ Start" (step 8).
  // Only at "▶ Start" until F4-04 is decided; the dialog takes its texts from here, so adding it
  // to "Maak voorstel" later is a matter of calling the same dialog.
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
  nowLabel: (segment: string) => `NU · ${segment.toUpperCase()}`,
  progress: (index: number, remaining: string) => `Onderdeel ${index} van 9 · nog ${remaining}`,
  ofAuto: (planned: string) => `van ${planned} · daarna automatisch door`,
  ofDone: (planned: string) => `van ${planned} · daarna klaar`,
  pausedOf: (planned: string) => `van ${planned} · gepauzeerd`,
  next: 'DAARNA',
  nextSegment: (label: string, duration: string) => `${label} · ${duration}`,
  nextBlock: (label: string, name: string, duration: string) => `${label} · ${name} · ${duration}`,
  matchTeams: (a: number, b: number) => `${a} tegen ${b}`,
  soundOn: '🔔 geluid aan',
  soundOff: '🔔 geluid uit',
  vibrationOn: '📳 trillen aan',
  vibrationOff: '📳 trillen uit',
  screenOn: 'scherm blijft aan',
  screenMayGoOff: '⚠ scherm kan uitgaan',
  soundBlocked: '⚠ Geluid geblokkeerd · tik hier',
  /** Replaces "📳 trillen aan" when vibration is on but the phone cannot vibrate (B128). */
  noVibration: '📳 trillen werkt niet',
  pause: '❚❚ Pauze',
  resume: '▶ Hervat',
  nextButton: 'Volgende ▸▸',
  undo: 'Ongedaan maken',
  cheatSheet: 'Spiekbrief',
  cheatSheetMatch: 'Spiekbrief partij',
  settingsLabel: 'Instellingen: geluid, trillen, thema, aantal',
  progressLabel: (index: number) => `Onderdeel ${index} van 9`,

  // S7c
  duringTitle: 'Tijdens de training',
  close: 'Sluiten',
  soundAtEnd: '🔔 Geluid bij einde',
  vibrationAtEnd: '📳 Trillen bij einde',
  theme: 'Thema',
  childrenToday: (n: number) => `Kinderen vandaag: ${n}`,
  change: 'Wijzig',
  duringHelp:
    'Signaal aan het eind van elk onderdeel, alleen met de app in beeld en het scherm aan. De timer loopt door terwijl dit paneel open is. Dit zijn dezelfde instellingen als bij Instellingen; ze worden op deze telefoon onthouden. "Stop training" vraagt eerst een bevestiging.',
  stopTraining: 'Stop training',
  stopTitle: 'Training stoppen?', // K09
  stopText: 'Dat kun je niet ongedaan maken. Je training blijft op het startscherm staan.',
  stopYes: 'Ja, stop training',
  stopNo: 'Nee, ga door',

  // S6
  countTitle: 'Aantal kinderen vandaag',
  madeFor: (made: number, today: number) =>
    today === made
      ? `Gemaakt voor ${made} kinderen.`
      : `Gemaakt voor ${made}. Alleen vandaag ${today}; je training blijft voor ${made} onthouden.`,
  allFit: (n: number) => `✓ Alle oefenvormen passen bij ${n} kinderen.`,
  matchBecomes: (a: number, b: number, f: string) => `Partij wordt ${a} tegen ${b} op ${f}.`,
  done: 'Klaar',

  // S9, S10, S11a
  backToTimer: '← Timer',
  backToTimerLabel: 'Terug naar timer',
  sheetHeader: (label: string, minutes: number) => `${label} · ${minutes} min`,
  materials: 'Materiaal:',
  duration: 'Duur:',
  durationLine: (planned: number, source: number | null, min: number, max: number) =>
    `${planned} min${source !== null ? ` (bron: ${source} min)` : ''} · ${min}–${max} kinderen`,
  durationShorter: (planned: number) => `Duur: ${planned} min gepland.`,
  sourceLonger: (source: number) => `De bron noemt ${source} min; dit blok is korter gepland.`,
  source: 'Bron: KNVB Rinus ↗',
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
  prepareFor: (label: string) => `Zet klaar voor ${label.toLowerCase()}:`,
  prepareForMatch: 'Zet klaar voor de partij:',
  thenLabel: 'Daarna:',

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
  continue: '▶ Doorgaan',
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
