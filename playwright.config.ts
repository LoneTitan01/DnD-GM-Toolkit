import { defineConfig, devices, type Project } from '@playwright/test';
import path from 'node:path';
import { BROWSER_EXCLUDED_TAGS, TARGET_EXCLUDED_TAGS } from './tools/e2e-tags.mjs';

// Ports are configurable so several runs can share a machine. Set them on process.env so that workers and
// helper processes see the same values.
process.env.GMTK_E2E_GM_PORT ??= '4310';
process.env.GMTK_E2E_SERVER_PORT ??= '4311';
const gmPort = process.env.GMTK_E2E_GM_PORT;
const serverPort = process.env.GMTK_E2E_SERVER_PORT;

// tools/run-e2e.mjs gives each pass its own folder through GMTK_E2E_OUT and sets GMTK_E2E_PERF=1 for @perf.
const outDir = path.resolve(process.env.GMTK_E2E_OUT ?? 'test-results/e2e');
const perfPass = process.env.GMTK_E2E_PERF === '1';

/** Base path of the published site. The Windows program serves from the root. */
export const PAGES_BASE_PATH = '/DnD-GM-Toolkit/';

type Browser = 'chromium' | 'firefox' | 'webkit' | 'edge';
const browsers: Record<Browser, Project['use']> = {
  chromium: { ...devices['Desktop Chrome'] },
  firefox: { ...devices['Desktop Firefox'] },
  webkit: { ...devices['Desktop Safari'] },
  edge: { ...devices['Desktop Edge'], channel: 'msedge' },
};

function makeProject(target: 'pages' | 'local', browser: Browser): Project {
  const browserKey = browser === 'edge' ? 'chromium' : browser;
  const excluded = [...TARGET_EXCLUDED_TAGS[target], ...(BROWSER_EXCLUDED_TAGS[browserKey] ?? [])];
  return {
    name: `${target}-${browser}`,
    // Platform limits are tags, never test.skip. Tests can also be run through --grep.
    grepInvert: new RegExp(excluded.map((tag) => `${tag}(?![\\w-])`).join('|')),
    metadata: { target },
    use: {
      ...browsers[browser],
      baseURL: `http://127.0.0.1:${gmPort}${target === 'pages' ? PAGES_BASE_PATH : '/'}`,
    },
  };
}

export default defineConfig({
  testDir: './tests',
  testMatch: ['e2e/**/*.spec.ts', 'perf/**/*.spec.ts'],
  outputDir: path.join(outDir, 'artifacts'),
  // A flaky test is a failing test, and a focused test must not reach the repository.
  retries: 0,
  forbidOnly: true,
  fullyParallel: !perfPass,
  ...(perfPass ? { workers: 1 } : {}),
  reporter: [
    ['list'],
    ['json', { outputFile: path.join(outDir, 'report.json') }],
    ['html', { open: 'never', outputFolder: path.join(outDir, 'html') }],
  ],
  metadata: { gmPort, serverPort, pagesBasePath: PAGES_BASE_PATH },
  projects: [
    makeProject('pages', 'chromium'),
    makeProject('pages', 'firefox'),
    makeProject('pages', 'webkit'),
    makeProject('pages', 'edge'),
    makeProject('local', 'chromium'),
    makeProject('local', 'firefox'),
    makeProject('local', 'edge'),
  ],
  // No webServer: the fixtures from T037 start the built site, the built program and the service.
});
