// B86: the theme scope as one constant.
import { describe, expect, it } from 'vitest';
import { themeFor } from '../../src/ui/theme';
import { THEME_SCOPE } from '../../src/config';

describe('themeFor (B86)', () => {
  it('scope is execution mode only', () => expect(THEME_SCOPE).toBe('execution'));
  it('preparation is always light, execution follows the choice', () => {
    expect(themeFor(false, 'dark')).toBe('light');
    expect(themeFor(true, 'dark')).toBe('dark');
    expect(themeFor(true, 'light')).toBe('light');
  });
  it("scope 'app' is the single switch for dark everywhere", () => {
    expect(themeFor(false, 'dark', 'app')).toBe('dark');
  });
});
