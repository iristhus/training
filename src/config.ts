// Values that follow from a decision live here, each in one named constant (bouwplan §5.1).

/** Base path of the project site https://iristhus.github.io/training/ (B84, B137; architectuur §2.1). */
export const BASE_PATH = '/training/';

/**
 * Prefix for every localStorage key (architectuur §3.3): "o7" plus the base path, because all Pages
 * sites of one account share one origin and therefore one localStorage (architectuur §2.3, R18).
 */
export const STORAGE_PREFIX = `o7:${BASE_PATH}`;

/**
 * Where the dark theme applies. B86 said only execution mode; B144 changed it to the whole app.
 * 'execution' would bring back the B86 behaviour.
 */
export const THEME_SCOPE: 'execution' | 'app' = 'app';
