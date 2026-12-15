import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts', 'src/store/**/*.ts', 'scripts/lib/**/*.ts'],
      reporter: ['text', 'html'],
      // Step 2 DoD: 100 % line coverage on core/check.
      thresholds: { 'src/core/check/**': { lines: 100 } },
    },
  },
});
