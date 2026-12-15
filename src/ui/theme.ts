// Which theme a screen gets (B86): the chosen theme only within THEME_SCOPE; otherwise light.
import { THEME_SCOPE } from '../config';

export function themeFor(
  isExecution: boolean,
  chosen: 'light' | 'dark',
  scope: 'execution' | 'app' = THEME_SCOPE,
): 'light' | 'dark' {
  return scope === 'app' || isExecution ? chosen : 'light';
}
