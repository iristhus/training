// Reads a catalog from disk. A path may be a directory (then <dir>/exercises.json) or a JSON file.
// Sketch paths are relative to the directory of the JSON file.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import type { BundledCatalog, Catalog } from '../../src/core/model/types';

export interface LoadedCatalog {
  file: string;
  catalog: Catalog;
  readSketch: (path: string) => string | null;
}

export function resolveCatalogFile(path: string): string {
  const abs = resolve(path);
  return existsSync(abs) && statSync(abs).isDirectory() ? join(abs, 'exercises.json') : abs;
}

export function loadCatalog(path: string): LoadedCatalog {
  const file = resolveCatalogFile(path);
  if (!existsSync(file)) throw new Error(`Catalogus niet gevonden: ${file}`);
  const catalog = JSON.parse(readFileSync(file, 'utf8')) as Catalog;
  const base = dirname(file);
  const readSketch = (p: string): string | null => {
    const abs = resolve(base, p);
    // A sketch must stay inside the catalog directory.
    if (!abs.startsWith(base + sep) || !existsSync(abs)) return null;
    return readFileSync(abs, 'utf8');
  };
  return { file, catalog, readSketch };
}

/** A fixture catalog (tests/fixtures/) skips the count (bouwplan step 1) and is never published as production. */
export function isFixtureCatalog(file: string): boolean {
  return file.split(sep).join('/').includes('/tests/fixtures/');
}

/**
 * What goes into the app bundle: only active exercises with all three roles (B27, R06), each with
 * its SVG text inlined (R15). The match must be approved too.
 */
export function bundleCatalog(loaded: LoadedCatalog): BundledCatalog {
  const { catalog, readSketch } = loaded;
  const shipped = (e: { active: boolean; reviewed?: unknown; approved?: unknown }) =>
    e.active && e.reviewed !== undefined && e.approved !== undefined;
  if (!shipped(catalog.match)) throw new Error('De partij is niet goedgekeurd; de app kan niet zonder partij (B28).');
  const svg = (p: string) => {
    const s = readSketch(p);
    if (s === null) throw new Error(`Schets niet gevonden: ${p}`);
    return s.trim();
  };
  return {
    version: catalog.version,
    exercises: catalog.exercises.filter(shipped).map((e) => ({ ...e, sketchSvg: svg(e.sketch) })),
    match: { ...catalog.match, sketchSvg: svg(catalog.match.sketch) },
  };
}
