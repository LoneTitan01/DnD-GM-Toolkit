// The merge gate (Constitution IV): lint, types, unit and integration tests, build, end-to-end tests, the no-skip
// check and the dependency audit. It stops at the first failing step.
//
// Not part of verify yet, because they are not implemented: build:local (T035), srd:check (T058) and
// check:deployed (T013). Add each one here when its task lands.
//
// Target: GMTK_VERIFY_TARGET or --target=pages|local|all (default all) limits the end-to-end projects. CI runs the
// pages target on Ubuntu and the local target on Windows.
import { isMain } from './lib/is-main.mjs';
import { runPnpm } from './lib/pnpm.mjs';

export const STEPS = ['lint', 'typecheck', 'test', 'build', 'test:e2e', 'check:no-skips', 'audit:high'];

export function resolveTarget(argv, env) {
  const flag = argv.find((arg) => arg.startsWith('--target='));
  const target = flag ? flag.slice('--target='.length) : (env.GMTK_VERIFY_TARGET ?? 'all');
  if (!['pages', 'local', 'all'].includes(target)) {
    throw new Error(`Unknown verify target "${target}". Use pages, local or all.`);
  }
  return target;
}

export function stepArgs(step, target) {
  if (step === 'test:e2e' && target !== 'all') {
    return ['run', step, `--project=${target}`];
  }
  return ['run', step];
}

function main() {
  const target = resolveTarget(process.argv.slice(2), process.env);
  console.log(`verify: target ${target}`);
  for (const step of STEPS) {
    console.log(`\n=== verify: ${step} ===`);
    const code = runPnpm(stepArgs(step, target));
    if (code !== 0) {
      console.error(`\nverify FAILED at "${step}" (exit ${code}).`);
      process.exit(code);
    }
  }
  console.log('\nverify passed: lint, typecheck, test, build, test:e2e, check:no-skips, audit:high.');
}

if (isMain(import.meta.url)) {
  main();
}
