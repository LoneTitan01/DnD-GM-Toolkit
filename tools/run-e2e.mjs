// Two-pass end-to-end runner (T008).
//   Pass 1: every test except @perf, in parallel.
//   Pass 2: only @perf tests, one worker, with GMTK_E2E_PERF=1, so timings are not disturbed by other tests.
// Each pass writes its own folder (test-results/e2e/pass1 and pass2). The exit code is nonzero if either pass fails,
// if a pass reports a skipped, flaky, retried or failed test, or if a pass leaves no report. Having no tests at all is
// not a failure.
//
// Usage: node tools/run-e2e.mjs [--project=pages|local|<name>] [--grep <text>] [file filters...] [other Playwright flags]
// `pages` and `local` stand for all projects of that target (pages-* and local-*).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { checkReportFile } from './check-no-skips.mjs';
import { isMain } from './lib/is-main.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const TARGET_NAMES = new Set(['pages', 'local']);

/** Removes an option (and its value) from args. Handles `--name value` and `--name=value`. */
export function takeOption(args, names) {
  const rest = [];
  const values = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    const name = names.find((n) => arg === n || arg.startsWith(`${n}=`));
    if (name === undefined) {
      rest.push(arg);
    } else if (arg === name) {
      const value = args[i + 1];
      if (value === undefined) {
        throw new Error(`${name} needs a value`);
      }
      values.push(value);
      i += 1;
    } else {
      values.push(arg.slice(name.length + 1));
    }
  }
  return { values, rest };
}

/** `pages` becomes `pages-*`, `local` becomes `local-*`; other names pass through. */
export function expandProjects(projects) {
  return projects.map((project) => (TARGET_NAMES.has(project) ? `${project}-*` : project));
}

const anyOf = (patterns) => (patterns.length === 1 ? patterns[0] : `(?:${patterns.join('|')})`);

/**
 * Builds the arguments and environment of both passes.
 * @param {string[]} argv arguments after the script name
 */
export function buildPlan(argv) {
  const projects = takeOption(argv, ['--project', '-p']);
  const greps = takeOption(projects.rest, ['--grep', '-g']);
  const grepInverts = takeOption(greps.rest, ['--grep-invert']);
  const workers = takeOption(grepInverts.rest, ['--workers', '-j']);

  const common = ['test', '--pass-with-no-tests', ...expandProjects(projects.values).map((p) => `--project=${p}`)];
  const userGrep = greps.values.length > 0 ? anyOf(greps.values) : undefined;
  const userInvert = grepInverts.values;

  const pass1 = [
    ...common,
    ...workers.values.map((w) => `--workers=${w}`),
    ...(userGrep === undefined ? [] : [`--grep=${userGrep}`]),
    `--grep-invert=${anyOf(['@perf(?![\\w-])', ...userInvert])}`,
    ...workers.rest,
  ];
  const pass2 = [
    ...common,
    '--workers=1',
    // Lookaheads give "@perf AND the user's pattern" in one expression.
    `--grep=${userGrep === undefined ? '@perf(?![\\w-])' : `^(?=.*@perf(?![\\w-]))(?=.*${userGrep})`}`,
    ...(userInvert.length > 0 ? [`--grep-invert=${anyOf(userInvert)}`] : []),
    ...workers.rest,
  ];
  return [
    { name: 'pass1', label: 'all except @perf, in parallel', args: pass1, env: {} },
    { name: 'pass2', label: '@perf only, one worker', args: pass2, env: { GMTK_E2E_PERF: '1' } },
  ];
}

function runPass(pass, baseEnv) {
  const outDir = path.join(ROOT, 'test-results', 'e2e', pass.name);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  console.log(`\n=== e2e ${pass.name}: ${pass.label} ===`);
  const result = spawnSync(process.execPath, [cli, ...pass.args], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...baseEnv, ...pass.env, GMTK_E2E_OUT: outDir },
  });
  const problems = [];
  if (result.error) {
    problems.push(`could not start Playwright: ${result.error.message}`);
  } else if (result.status !== 0) {
    problems.push(`Playwright exited with code ${result.status}`);
  }
  const report = path.join(outDir, 'report.json');
  if (pass.args.includes('--list')) {
    return problems;
  }
  if (existsSync(report)) {
    for (const v of checkReportFile(report)) {
      problems.push(`${v.rule}: ${v.message}`);
    }
  } else {
    problems.push('no report.json was written');
  }
  return problems;
}

function main() {
  const plan = buildPlan(process.argv.slice(2));

  // Tests must never touch a real data folder (task conventions); give them a temporary one unless one is set.
  const ownDataDir = process.env.GMTK_DATA_DIR === undefined;
  const dataDir = ownDataDir ? mkdtempSync(path.join(os.tmpdir(), 'gmtk-e2e-')) : process.env.GMTK_DATA_DIR;
  const env = { ...process.env, GMTK_DATA_DIR: dataDir };

  let failed = false;
  try {
    for (const pass of plan) {
      const problems = runPass(pass, env);
      if (problems.length > 0) {
        failed = true;
        console.error(`\ne2e ${pass.name} FAILED:`);
        for (const problem of problems) {
          console.error(`  - ${problem}`);
        }
      }
    }
  } finally {
    if (ownDataDir) {
      rmSync(dataDir, { recursive: true, force: true });
    }
  }
  if (failed) {
    process.exit(1);
  }
  console.log('\ne2e passed (both passes).');
}

if (isMain(import.meta.url)) {
  main();
}
