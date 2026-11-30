import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkReport, checkSource, parseArguments, scanRepository } from '../check-no-skips.mjs';

const sample = (name) => readFileSync(path.join(import.meta.dirname, 'samples', name), 'utf8');
const rules = (violations) => violations.map((v) => v.rule);
const E2E_FILE = 'tests/e2e/us1/sample.spec.ts';

describe('checkSource', () => {
  it('accepts a well-formed end-to-end file', () => {
    expect(checkSource(sample('good-e2e.sample'), E2E_FILE)).toEqual([]);
  });

  it('reports every skip, focus, todo and expected-failure form', () => {
    const violations = checkSource(sample('bad-skip.sample'), E2E_FILE);
    expect(rules(violations)).toEqual(Array(14).fill('skipped-or-focused'));
    expect(violations.map((v) => v.line).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  });

  it('reports retries in code and in command lines, but not retries of zero', () => {
    expect(rules(checkSource(sample('bad-retries.sample'), 'playwright.config.ts'))).toEqual(Array(4).fill('retries'));
    expect(rules(checkSource(sample('bad-retries.yml.sample'), '.github/workflows/ci.yml'))).toEqual(['retries']);
    expect(checkSource('export default { retries: 0, retry: 0 };', 'playwright.config.ts')).toEqual([]);
    expect(checkSource('--retries=0', 'package.json')).toEqual([]);
  });

  it('reports run-time platform checks in end-to-end files only', () => {
    const text = sample('bad-platform.sample');
    const violations = checkSource(text, E2E_FILE);
    expect(rules(violations)).toEqual(Array(7).fill('runtime-platform-check'));
    expect(checkSource(text, 'packages/core/test/clock.test.ts')).toEqual([]);
  });

  it('reports tags that are not in the known list', () => {
    const violations = checkSource(sample('bad-tags.sample'), E2E_FILE);
    expect(violations.map((v) => v.message.match(/@[\w-]+/)?.[0])).toEqual(['@windows-only', '@slow', '@flaky', '@mystery']);
    expect(rules(violations)).toEqual(Array(4).fill('unknown-tag'));
  });

  it('ignores comment lines', () => {
    const text = ['// ', 'test', '.skip(1)'].join('');
    expect(checkSource(text, E2E_FILE)).toEqual([]);
  });
});

describe('checkReport', () => {
  const load = (name) => JSON.parse(sample(name));

  it('accepts clean Vitest and Playwright reports, and a Playwright report with no tests', () => {
    expect(checkReport(load('report-vitest-good.sample'), 'v.json')).toEqual([]);
    expect(checkReport(load('report-playwright-good.sample'), 'p.json')).toEqual([]);
    expect(checkReport(load('report-playwright-empty.sample'), 'p.json')).toEqual([]);
  });

  it('rejects skipped, flaky and failed results', () => {
    expect(checkReport(load('report-vitest-skipped.sample'), 'v.json').length).toBeGreaterThan(0);
    expect(checkReport(load('report-playwright-skipped.sample'), 'p.json').length).toBeGreaterThan(0);
    expect(checkReport(load('report-playwright-flaky.sample'), 'p.json').length).toBeGreaterThan(0);
    expect(checkReport(load('report-playwright-failed.sample'), 'p.json').length).toBeGreaterThan(0);
  });

  it('flags a retried result even when it finally passed', () => {
    const report = load('report-playwright-good.sample');
    report.suites[0].specs[0].tests[0].results.push({ status: 'passed', ['re' + 'try']: 1 });
    expect(rules(checkReport(report, 'p.json'))).toContain('report-retried');
  });

  it('rejects something that is not a report', () => {
    expect(rules(checkReport({ hello: 1 }, 'x.json'))).toEqual(['report-unreadable']);
  });
});

describe('repository scan', () => {
  it('finds nothing in the repository itself, so the samples do not trip the checker', () => {
    expect(scanRepository(path.resolve(import.meta.dirname, '../..'))).toEqual([]);
  });

  it('reads the --reports list', () => {
    expect(parseArguments(['--reports', 'a.json', 'b.json'])).toEqual({ reports: ['a.json', 'b.json'] });
    expect(parseArguments([])).toEqual({ reports: [] });
  });
});
