import { defineConfig } from 'vitest/config';

const exclude = ['**/node_modules/**', '**/dist/**', '**/dist-local/**', '**/.tsbuild/**'];

// Unit tests sit in a test/ folder beside the code they test. Integration tests are named *.integration.test.ts
// (or live under tests/integration/) and may start real services. End-to-end tests belong to Playwright.
export default defineConfig({
  test: {
    // No retries and no focused tests: a pass obtained by retrying is not a pass (Constitution IV).
    retry: 0,
    allowOnly: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['{apps,packages,tools}/**/test/**/*.test.{ts,tsx,mjs}'],
          // packages/ui tests need a browser-like DOM and run in the ui project below.
          exclude: [...exclude, '**/*.integration.test.*', 'packages/ui/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['packages/ui/test/**/*.test.{ts,tsx}'],
          exclude,
          setupFiles: ['packages/ui/test/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['{apps,packages}/**/test/**/*.integration.test.ts', 'tests/integration/**/*.test.ts'],
          exclude,
        },
      },
    ],
  },
});
