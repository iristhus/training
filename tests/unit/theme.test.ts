// B86 → B144: the theme scope as one constant; dark applies to the whole app now.
import { describe, expect, it } from 'vitest';
import { applyThemeToDocument, THEME_COLOR, themeFor } from '../../src/ui/theme';
import { THEME_SCOPE } from '../../src/config';

describe('themeFor (B144)', () => {
  it("scope is the whole app (B144, was 'execution' under B86)", () => expect(THEME_SCOPE).toBe('app'));
  it('preparation and execution follow the choice', () => {
    expect(themeFor(false, 'dark')).toBe('dark');
    expect(themeFor(true, 'dark')).toBe('dark');
    expect(themeFor(false, 'light')).toBe('light');
  });
  it("scope 'execution' brings back B86: preparation light", () => {
    expect(themeFor(false, 'dark', 'execution')).toBe('light');
    expect(themeFor(true, 'dark', 'execution')).toBe('dark');
  });
});

describe('applyThemeToDocument: theme-color follows the theme (K46, W-08)', () => {
  // Vitest runs in node: a minimal stand-in for <html> and <meta name="theme-color">.
  function fakeRoot(withMeta = true) {
    const classes = new Set<string>();
    const meta = { content: '#0B5D2A', setAttribute: (_: string, v: string) => (meta.content = v) };
    const root = {
      classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) },
      ownerDocument: { querySelector: (s: string) => (withMeta && s === 'meta[name="theme-color"]' ? meta : null) },
    } as unknown as HTMLElement;
    return { root, classes, meta };
  }
  it('dark: header colour #11261A; light: #0B5D2A', () => {
    const { root, classes, meta } = fakeRoot();
    applyThemeToDocument('dark', root);
    expect(meta.content).toBe('#11261A');
    expect([...classes]).toEqual(['theme-dark']);
    applyThemeToDocument('light', root);
    expect(meta.content).toBe('#0B5D2A');
    expect([...classes]).toEqual(['theme-light']);
  });
  it('the colours are the --c-header tokens of stijl-kalklijn.md §12.4', () =>
    expect(THEME_COLOR).toEqual({ light: '#0B5D2A', dark: '#11261A' }));
  it('without the meta tag nothing breaks', () => {
    const { root, classes } = fakeRoot(false);
    applyThemeToDocument('dark', root);
    expect(classes.has('theme-dark')).toBe(true);
  });
});
