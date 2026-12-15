import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { BASE_PATH } from './src/config.ts';
import { bundleCatalog, loadCatalog } from './scripts/lib/load-catalog.ts';

/**
 * Content-Security-Policy as the first element of <head>, production build only
 * (architectuur §4.2, P07). The dev server injects its own scripts and styles, so no CSP there.
 * No 'unsafe-inline' and no 'unsafe-eval'.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
  "manifest-src 'self'",
].join('; ');

function cspMeta(): Plugin {
  return {
    name: 'o7-csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const meta = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;
        return html.replace(/<head>\s*/i, (m) => `${m}${meta}\n    `);
      },
    },
  };
}

/**
 * The catalog as a virtual module: JSON plus each sketch's SVG text, inlined in the bundle
 * (architectuur §2.4, §5.4). Which catalog: env CATALOG (default catalog/).
 */
function catalogModule(): Plugin {
  const id = 'virtual:catalog';
  const resolved = '\0' + id;
  return {
    name: 'o7-catalog',
    resolveId(source) {
      return source === id ? resolved : null;
    },
    load(source) {
      if (source !== resolved) return null;
      const loaded = loadCatalog(process.env.CATALOG ?? 'catalog');
      this.addWatchFile(loaded.file);
      return `export default ${JSON.stringify(bundleCatalog(loaded))};`;
    },
  };
}

/** B153 point 6: the font licence (SIL OFL 1.1) is published next to the bundled font file. */
function fontLicence(): Plugin {
  return {
    name: 'o7-font-licence',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'assets/OFL.txt',
        source: readFileSync(new URL('./src/ui/fonts/OFL.txt', import.meta.url), 'utf8'),
      });
    },
  };
}

export default defineConfig({
  base: BASE_PATH,
  plugins: [vue(), catalogModule(), cspMeta(), fontLicence()],
  build: {
    outDir: process.env.OUT_DIR ?? 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        // The catalog in its own chunk, so its size can be checked against the budget (§5.4).
        manualChunks: (id: string) => (id.includes('virtual:catalog') ? 'catalog' : undefined),
      },
    },
  },
});
