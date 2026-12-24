import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // The guide is a separate page: it shares styles, never calculator state.
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        guide: fileURLToPath(new URL('./guide.html', import.meta.url)),
      },
    },
  },
  server: {
    watch: {
      ignored: ['**/.superpowers/**'],
    },
  },
  test: {
    globals: true,
    testTimeout: 15_000,
    // Node 25+ enables experimental webstorage by default without a backing file,
    // which shadows jsdom's window.localStorage with undefined unless disabled.
    execArgv: process.allowedNodeEnvironmentFlags.has('--no-experimental-webstorage')
      ? ['--no-experimental-webstorage']
      : [],
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: [
            'src/storage.test.ts',
            'src/game-storage.test.ts',
            'src/i18n/game-terms.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          include: [
            'src/**/*.test.tsx',
            'src/storage.test.ts',
            'src/game-storage.test.ts',
            'src/i18n/game-terms.test.ts',
          ],
        },
      },
    ],
  },
});
