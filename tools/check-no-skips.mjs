// Fails on anything that lets a test avoid running (Constitution IV):
//   - skipped, focused, todo or expected-to-fail tests (test.skip, it.only, describe.skip, xit and the like)
//   - retries in any configuration or command
//   - end-to-end tests that choose their platform at run time instead of with a tag, or use an unknown tag
//   - Vitest or Playwright JSON reports that list skipped, flaky, failed or retried tests
//
// Usage: node tools/check-no-skips.mjs [--reports <file>...]
// The source scan always runs over the whole repository. Each report named after --reports must exist.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { KNOWN_TAGS } from './e2e-tags.mjs';
import { isMain } from './lib/is-main.mjs';

const SCRIPT_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']);
const CONFIG_EXTENSIONS = new Set(['.json', '.yml', '.yaml']);
const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  'dist',
  'dist-local',
  'coverage',
  'test-results',
  'playwright-report',
  'blob-report',
  '.git',
  '.tsbuild',
  '.vite',
  'specs',
  '.specify',
  '.claude',
]);

const MODIFIER = String.raw`\.\s*(?:skip|only|fixme|todo|fail|skipIf|runIf)\b`;
const RUNNER = String.raw`\b(?:test|it|describe|suite|bench)(?:\s*\.\s*(?:describe|parallel|serial|concurrent|sequential))*`;

/** Rules for script files, checked everywhere. */
const SKIP_RULES = [
  {
    rule: 'skipped-or-focused',
    pattern: new RegExp(`${RUNNER}\\s*${MODIFIER}`, 'g'),
    message: 'Skipped, focused, todo or expected-to-fail test. Fix or remove it; use a tag and grepInvert for platform limits.',
  },
  {
    rule: 'skipped-or-focused',
    pattern: /\b(?:xit|xtest|xdescribe|fdescribe)\s*\(/g,
    message: 'Skipped or focused test (x/f prefix).',
  },
  {
    rule: 'retries',
    pattern: /(?<!-)\bretries\s*(?::|=(?!=))(?!\s*0\b)/g,
    message: 'Retries configured. A pass obtained by retrying is not a pass; retries must be 0.',
  },
  {
    rule: 'retries',
    pattern: /(?<!-)\bretry\s*(?::|=(?!=))(?!\s*(?:0|false)\b)/g,
    message: 'Retry configured. A pass obtained by retrying is not a pass.',
  },
  {
    rule: 'retries',
    pattern: /--retries(?:=|\s+)(?!\s*0\b)/g,
    message: 'Retries on the command line. Retries must be 0.',
  },
];

/** Rules for end-to-end test files only. */
const PLATFORM_RULES = [
  { pattern: /\bprocess\s*\.\s*platform\b/g, what: 'process.platform' },
  { pattern: /\bos\s*\.\s*platform\s*\(/g, what: 'os.platform()' },
  { pattern: /\bbrowserName\b/g, what: 'browserName' },
  { pattern: /\bisMobile\b/g, what: 'isMobile' },
  { pattern: /\.\s*project\s*\.\s*name\b/g, what: 'the project name' },
  { pattern: /\bnavigator\s*\.\s*(?:platform|userAgent)\b/g, what: 'navigator.platform or userAgent' },
];

const TITLE_PATTERN = /\b(?:test|it)(?:\s*\.\s*(?:describe|step|parallel|serial))*\s*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
const TAG_OPTION_PATTERN = /\btag\s*:\s*(\[[^\]]*\]|'[^']*'|"[^"]*"|`[^`]*`)/g;
const TAG_PATTERN = /(?<![\w@/.\\-])@[A-Za-z][\w-]*/g;

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) {
      line += 1;
    }
  }
  return line;
}

function isCommentLine(text, index) {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  return /^\s*(?:\/\/|\/\*|\*)/.test(text.slice(start, index + 1));
}

/** True for files that hold end-to-end or performance tests. */
export function isEndToEndFile(relativePath) {
  const normalised = relativePath.replaceAll('\\', '/');
  return /^tests\/(?:e2e|perf)\//.test(normalised) || /\.(?:spec|e2e)\.[cm]?[jt]sx?$/.test(normalised);
}

function* matches(pattern, text) {
  for (const match of text.matchAll(pattern)) {
    if (!isCommentLine(text, match.index)) {
      yield match;
    }
  }
}

/**
 * Checks one file's text.
 * @returns {{file: string, line: number, rule: string, message: string}[]}
 */
export function checkSource(text, relativePath) {
  const violations = [];
  const add = (index, rule, message) => {
    violations.push({ file: relativePath, line: lineOf(text, index), rule, message });
  };
  const extension = path.extname(relativePath);

  if (SCRIPT_EXTENSIONS.has(extension)) {
    for (const { rule, pattern, message } of SKIP_RULES) {
      for (const match of matches(pattern, text)) {
        add(match.index, rule, message);
      }
    }
  } else if (CONFIG_EXTENSIONS.has(extension)) {
    for (const match of text.matchAll(/--retries(?:=|\s+)(?!\s*0\b)/g)) {
      add(match.index, 'retries', 'Retries on a command line. Retries must be 0.');
    }
    return violations;
  } else {
    return violations;
  }

  if (isEndToEndFile(relativePath)) {
    for (const { pattern, what } of PLATFORM_RULES) {
      for (const match of matches(pattern, text)) {
        add(
          match.index,
          'runtime-platform-check',
          `Run-time platform check (${what}). Tag the test (@desktop, @web, ...) and filter it with grepInvert in playwright.config.ts.`,
        );
      }
    }
    const tagSources = [
      ...[...matches(TITLE_PATTERN, text)].map((m) => ({ index: m.index, text: m[2] ?? '' })),
      ...[...matches(TAG_OPTION_PATTERN, text)].map((m) => ({ index: m.index, text: m[1] ?? '' })),
    ];
    for (const source of tagSources) {
      for (const tag of source.text.match(TAG_PATTERN) ?? []) {
        if (!KNOWN_TAGS.includes(tag)) {
          add(source.index, 'unknown-tag', `Unknown tag ${tag}. Known tags: ${KNOWN_TAGS.join(', ')}. Add new tags to tools/e2e-tags.mjs first.`);
        }
      }
    }
  }
  return violations;
}

function* walkSuites(suites, trail = []) {
  for (const suite of suites ?? []) {
    const here = suite.title ? [...trail, suite.title] : trail;
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        yield { title: [...here, spec.title].join(' > '), test };
      }
    }
    yield* walkSuites(suite.suites, here);
  }
}

/**
 * Checks a parsed Vitest (jest-style) or Playwright JSON report.
 * @returns {{file: string, line: number, rule: string, message: string}[]}
 */
export function checkReport(report, name) {
  const violations = [];
  const add = (rule, message) => {
    violations.push({ file: name, line: 0, rule, message });
  };

  if (report && Array.isArray(report.testResults)) {
    for (const suite of report.testResults) {
      for (const result of suite.assertionResults ?? []) {
        if (result.status !== 'passed') {
          add('report-not-passed', `${result.fullName ?? result.title} is "${result.status}".`);
        }
        if (typeof result.retryCount === 'number' && result.retryCount > 0) {
          add('report-retried', `${result.fullName ?? result.title} was retried.`);
        }
      }
      if (suite.status !== undefined && suite.status !== 'passed') {
        add('report-not-passed', `${suite.name ?? 'a test file'} is "${suite.status}".`);
      }
    }
    for (const key of ['numFailedTests', 'numPendingTests', 'numTodoTests', 'numFailedTestSuites']) {
      if (typeof report[key] === 'number' && report[key] > 0) {
        add('report-not-passed', `${key} is ${report[key]}.`);
      }
    }
    if (report.success === false) {
      add('report-not-passed', 'The run is marked unsuccessful.');
    }
  } else if (report && Array.isArray(report.suites)) {
    for (const { title, test } of walkSuites(report.suites)) {
      if (test.status !== 'expected') {
        add('report-not-passed', `${title} is "${test.status}".`);
      }
      if (test.expectedStatus !== undefined && test.expectedStatus !== 'passed') {
        add('report-not-passed', `${title} is expected to be "${test.expectedStatus}".`);
      }
      for (const result of test.results ?? []) {
        if (result.status !== 'passed') {
          add('report-not-passed', `${title} has a result "${result.status}".`);
        }
        if (typeof result.retry === 'number' && result.retry > 0) {
          add('report-retried', `${title} was retried.`);
        }
      }
    }
    const stats = report.stats ?? {};
    for (const key of ['skipped', 'flaky', 'unexpected', 'interrupted']) {
      if (typeof stats[key] === 'number' && stats[key] > 0) {
        add('report-not-passed', `stats.${key} is ${stats[key]}.`);
      }
    }
    if (Array.isArray(report.errors) && report.errors.length > 0) {
      add('report-not-passed', `The run reported ${report.errors.length} error(s).`);
    }
  } else {
    add('report-unreadable', 'Not a Vitest or Playwright JSON report.');
  }
  return violations;
}

export function checkReportFile(file) {
  if (!existsSync(file)) {
    return [{ file, line: 0, rule: 'report-missing', message: 'Report not found. Run the tests first.' }];
  }
  let report;
  try {
    report = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    return [{ file, line: 0, rule: 'report-unreadable', message: `Could not parse: ${error.message}` }];
  }
  return checkReport(report, file);
}

function* walkFiles(directory, root) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) {
        yield* walkFiles(path.join(directory, entry.name), root);
      }
    } else if (entry.isFile()) {
      yield path.join(directory, entry.name);
    }
  }
}

export function scanRepository(root) {
  const violations = [];
  for (const file of walkFiles(root, root)) {
    const extension = path.extname(file);
    if (SCRIPT_EXTENSIONS.has(extension) || CONFIG_EXTENSIONS.has(extension)) {
      const relative = path.relative(root, file).replaceAll('\\', '/');
      violations.push(...checkSource(readFileSync(file, 'utf8'), relative));
    }
  }
  return violations;
}

export function parseArguments(argv) {
  const reportsAt = argv.indexOf('--reports');
  return { reports: reportsAt === -1 ? [] : argv.slice(reportsAt + 1) };
}

function main() {
  const root = path.resolve(import.meta.dirname, '..');
  const { reports } = parseArguments(process.argv.slice(2));
  const violations = [
    ...scanRepository(root),
    ...reports.flatMap((report) => checkReportFile(path.resolve(root, report))),
  ];
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.file}${v.line > 0 ? `:${v.line}` : ''}  [${v.rule}]  ${v.message}`);
    }
    console.error(`\ncheck-no-skips FAILED: ${violations.length} problem(s).`);
    process.exit(1);
  }
  console.log(`check-no-skips passed (source scan${reports.length > 0 ? ` and ${reports.length} report(s)` : ''}).`);
}

if (isMain(import.meta.url)) {
  main();
}
