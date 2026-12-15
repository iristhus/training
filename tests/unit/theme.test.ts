// B86 → B144: the theme scope as one constant; dark applies to the whole app now.
import { describe, expect, it } from 'vitest';
import { themeFor } from '../../src/ui/theme';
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
