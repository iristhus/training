// Catalog validation (bouwplan step 1, architectuur §2.4). Pure: the caller passes the parsed
// catalog and a function that reads a sketch. Used by scripts/check-catalog.ts and the build.
import type { Catalog, ChildCount, Exercise, MatchExercise } from '../../src/core/model/types';
import { CHILD_COUNTS, EQUIPMENT_KINDS } from '../../src/core/model/types';
import { CATALOG_MINIMUM, DEFAULT_ROOM, fitsExercise } from '../../src/core/model/rules';
import { SKETCH_CLASSES } from './sketch-classes';

export type Severity = 'error' | 'warning' | 'info';
export interface Problem {
  severity: Severity;
  where: string;
  message: string;
}

/** Which status an exercise must have to count (AC-50): before C6 'reviewed', in production 'approved'. */
export type CountStatus = 'reviewed' | 'approved' | 'none';

export interface ValidateOptions {
  /** Count per number of children (AC-50). 'none' for fixture catalogs (bouwplan step 1). */
  count: CountStatus;
  /** Production build: every exercise needs checked, reviewed and approved to be shipped (B27, R06). */
  production: boolean;
}

/** NFR-04, AC-05 (partly): the source is on a KNVB domain. */
export const ALLOWED_SOURCE_HOSTS: readonly string[] = ['rinus.knvb.nl', 'knvb.nl', 'www.knvb.nl'];

/** B81, AC-48: at most 2 mini goals. */
export const MAX_MINI_GOALS = 2;

export interface CountResult {
  childCount: ChildCount;
  fitting: number;
  minimum: number;
}

export function validateCatalog(
  catalog: Catalog,
  readSketch: (path: string) => string | null,
  options: ValidateOptions,
): { problems: Problem[]; counts: CountResult[] | null } {
  const problems: Problem[] = [];
  const add = (severity: Severity, where: string, message: string) => problems.push({ severity, where, message });

  if (typeof catalog.version !== 'string' || catalog.version === '') add('error', 'catalogus', 'versie ontbreekt');
  if (!Array.isArray(catalog.exercises)) {
    add('error', 'catalogus', 'exercises ontbreekt');
    return { problems, counts: null };
  }

  const ids = new Set<string>();
  const all: (Exercise | MatchExercise)[] = [...catalog.exercises];
  if (catalog.match) all.push(catalog.match);
  else add('error', 'catalogus', 'partij (match) ontbreekt (B28)');

  // B28, B111: only the closing match is kind 'match'; every form in `exercises`, also a small
  // game ("kleine partijvorm") used as a block, is kind 'exercise'.
  for (const e of catalog.exercises) {
    if (e.kind !== 'exercise') {
      add(
        'error',
        `${e.id ?? '?'} (${e.name ?? '?'})`,
        `kind is "${String(e.kind)}"; alleen de afsluitende partij is kind match (B28); een partijvorm als oefenblok is kind exercise (B111)`,
      );
    }
  }
  if (catalog.match && catalog.match.kind !== 'match') {
    add('error', 'partij', `kind van de partij is "${String(catalog.match.kind)}", moet "match" zijn (B28)`);
  }

  for (const e of all) {
    const where = `${e.id ?? '?'} (${e.name ?? '?'})`;
    if (!e.id) add('error', where, 'id ontbreekt');
    else if (ids.has(e.id)) add('error', where, 'id komt twee keer voor');
    else ids.add(e.id);
    if (!e.name) add('error', where, 'naam ontbreekt');

    // NFR-04, AC-05: source domain
    let host = '';
    try {
      const url = new URL(e.sourceUrl);
      host = url.hostname;
      if (url.protocol !== 'https:') add('error', where, `bronlink is geen https: ${e.sourceUrl}`);
    } catch {
      add('error', where, `bronlink is geen geldige URL: ${String(e.sourceUrl)}`);
    }
    if (host && !ALLOWED_SOURCE_HOSTS.includes(host)) add('error', where, `bronlink niet op een KNVB-domein: ${host}`);

    // AC-13: 1–3 sentences
    if (!Array.isArray(e.explanation) || e.explanation.length < 1 || e.explanation.length > 3) {
      add('error', where, 'uitleg moet 1 tot 3 zinnen hebben (AC-13)');
    } else if (e.explanation.some((s) => typeof s !== 'string' || s.trim() === '')) {
      add('error', where, 'uitleg bevat een lege zin');
    }

    // FR-07a: min <= max, sensible range
    if (!Number.isInteger(e.playersMin) || !Number.isInteger(e.playersMax) || e.playersMin < 1) {
      add('error', where, 'spelersMin/spelersMax moeten gehele getallen ≥ 1 zijn');
    } else if (e.playersMin > e.playersMax) {
      add('error', where, `spelersMin (${e.playersMin}) > spelersMax (${e.playersMax})`);
    }

    // B81, AC-48: equipment rule
    let miniGoals = 0;
    for (const line of e.equipment ?? []) {
      if (!EQUIPMENT_KINDS.includes(line.kind)) {
        add('error', where, `onbekende materiaalsoort: ${String(line.kind)} (B81)`);
        continue;
      }
      if (!Number.isInteger(line.count) || line.count < 1) add('error', where, `aantal ${line.kind} ongeldig`);
      if (line.kind === 'miniGoal') miniGoals += line.count;
      if (line.kind === 'pole' && line.markerOnly !== true) {
        add('error', where, 'pion die geen markering is (markerOnly ontbreekt); niet toegestaan (B81)');
      }
      if (line.kind !== 'pole' && line.markerOnly !== undefined) {
        add('error', where, `markerOnly hoort alleen bij een pion, niet bij ${line.kind}`);
      }
    }
    if (miniGoals > MAX_MINI_GOALS) add('error', where, `${miniGoals} mini-doeltjes; maximaal ${MAX_MINI_GOALS} (B81)`);

    // AC-08 (existence) and SVG safety (R15, §2.4)
    const svg = typeof e.sketch === 'string' && e.sketch !== '' ? readSketch(e.sketch) : null;
    if (svg === null) add('error', where, `schets niet gevonden: ${String(e.sketch)}`);
    else for (const m of checkSvg(svg)) add('error', where, `schets: ${m}`);

    // B27, R06: roles
    if (!e.checked || e.checked.b15_2 !== true || e.checked.b15_4 !== true) {
      add('error', where, 'gecontroleerd (checked) met b15_2 en b15_4 ontbreekt (B27)');
    }
    if (options.production && (!e.reviewed || !e.approved)) {
      add('info', where, 'niet gereviewd of niet goedgekeurd: gaat niet mee in de app (B27)');
    }
  }

  // FR-08: the match setup covers 4–8 exactly once
  if (catalog.match) {
    const setups = catalog.match.setups ?? [];
    for (const n of CHILD_COUNTS) {
      const found = setups.filter((s) => s.childCount === n);
      if (found.length !== 1)
        add('error', 'partij', `indeling voor ${n} kinderen ${found.length === 0 ? 'ontbreekt' : 'dubbel'} (FR-08)`);
      else if (found[0].teamA + found[0].teamB !== n)
        add('error', 'partij', `indeling voor ${n} kinderen telt niet op tot ${n}`);
    }
  }

  // AC-50, B82, B93: count per number of children at 25 x 34 m
  let counts: CountResult[] | null = null;
  if (options.count !== 'none') {
    const status = options.count;
    const eligible = catalog.exercises.filter(
      (e) => e.active && e.reviewed !== undefined && (status === 'reviewed' || e.approved !== undefined),
    );
    counts = CHILD_COUNTS.map((n) => ({
      childCount: n,
      fitting: new Set(eligible.filter((e) => fitsExercise(e, n, DEFAULT_ROOM)).map((e) => e.id)).size,
      minimum: CATALOG_MINIMUM[n],
    }));
    for (const c of counts) {
      if (c.fitting < 1)
        add('error', `${c.childCount} kinderen`, `geen enkele passende oefenvorm (${status}); de build faalt (B82)`);
      else if (c.fitting < c.minimum)
        add(
          'warning',
          `${c.childCount} kinderen`,
          `${c.fitting} passende oefenvormen, minimum ${c.minimum} (B82); C6 vraagt 0 waarschuwingen`,
        );
    }
  }

  return { problems, counts };
}

const KNOWN_CLASSES = new Set(SKETCH_CLASSES);

/** SVG safety and style (architectuur §2.4): no script, no on*, no external references, no style. */
export function checkSvg(svg: string): string[] {
  const out: string[] = [];
  const lower = svg.toLowerCase();
  if (!/^\s*<svg[\s>]/i.test(svg)) out.push('begint niet met <svg>');
  if (lower.includes('<script')) out.push('bevat <script>');
  if (/<style[\s>]/i.test(svg)) out.push('bevat een <style>-element');
  if (/\sstyle\s*=/i.test(svg)) out.push('bevat een style-attribuut');
  if (/\son[a-z]+\s*=/i.test(svg)) out.push('bevat een on*-attribuut');
  if (/<(foreignobject|image|iframe|object|embed)[\s>/]/i.test(svg)) out.push('bevat een niet toegestaan element');
  for (const m of svg.matchAll(/\s(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)) {
    if (!m[1].startsWith('#')) out.push(`externe verwijzing: ${m[1]}`);
  }
  for (const m of svg.matchAll(/url\(\s*['"]?([^)'"]*)/gi)) {
    if (!m[1].startsWith('#')) out.push(`externe url(): ${m[1]}`);
  }
  if (/javascript:/i.test(svg)) out.push('bevat javascript:');
  if (/<!doctype|<!entity/i.test(svg)) out.push('bevat een DOCTYPE of ENTITY');
  for (const m of svg.matchAll(/\sclass\s*=\s*["']([^"']*)["']/gi)) {
    for (const cls of m[1].split(/\s+/).filter(Boolean)) {
      if (!KNOWN_CLASSES.has(cls)) out.push(`onbekende klasse: ${cls}`);
    }
  }
  return out;
}
