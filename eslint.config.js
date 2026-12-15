import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'dist-fixture/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'spike/**',
      'node_modules/**',
      '_*.tmp.mjs',
      'pages/**',
    ],
  },
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    rules: {
      // AC-40: no browser dialogs.
      'no-restricted-globals': [
        'error',
        { name: 'alert', message: 'Geen alert (AC-40).' },
        { name: 'confirm', message: 'Geen confirm (AC-40).' },
        { name: 'prompt', message: 'Geen prompt (AC-40).' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'alert', message: 'Geen alert (AC-40).' },
        { object: 'window', property: 'confirm', message: 'Geen confirm (AC-40).' },
        { object: 'window', property: 'prompt', message: 'Geen prompt (AC-40).' },
      ],
      // v-html only for validated catalog SVGs (bouwplan §6.2); that one place has an explicit disable.
      'vue/no-v-html': 'error',
      // Layout is Prettier's job.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/html-indent': 'off',
      'vue/html-closing-bracket-newline': 'off',
    },
  },
  {
    // The core stays pure (bouwplan §6.2): no Vue, no UI, store or device, no clock or random.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['vue', 'vue-router', '**/ui/**', '**/store/**', '**/device/**'],
              message: 'src/core blijft puur (bouwplan §6.2).',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Klok meegeven, geen Date.now() in de kern (stap 4).' },
        { object: 'Math', property: 'random', message: 'RNG meegeven, geen Math.random() in de kern (stap 3).' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'Geen browser-API in de kern.' },
        { name: 'document', message: 'Geen browser-API in de kern.' },
        { name: 'localStorage', message: 'Geen browser-API in de kern.' },
        { name: 'navigator', message: 'Geen browser-API in de kern.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Klok meegeven, geen new Date() in de kern.',
        },
      ],
    },
  },
);
