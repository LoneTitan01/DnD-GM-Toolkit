import { describe, expect, it } from 'vitest';
import { STEPS, resolveTarget, stepArgs } from '../verify.mjs';

describe('verify', () => {
  it('includes every required gate and none of the unimplemented scripts', () => {
    expect(STEPS).toEqual(['lint', 'typecheck', 'test', 'build', 'test:e2e', 'check:no-skips', 'audit:high']);
    for (const missing of ['build:local', 'srd:check', 'check:deployed', 'dev']) {
      expect(STEPS).not.toContain(missing);
    }
  });

  it('limits end-to-end projects to the chosen target', () => {
    expect(resolveTarget([], {})).toBe('all');
    expect(resolveTarget([], { GMTK_VERIFY_TARGET: 'pages' })).toBe('pages');
    expect(resolveTarget(['--target=local'], { GMTK_VERIFY_TARGET: 'pages' })).toBe('local');
    expect(() => resolveTarget(['--target=mac'], {})).toThrow(/Unknown verify target/);
    expect(stepArgs('test:e2e', 'local')).toEqual(['run', 'test:e2e', '--project=local']);
    expect(stepArgs('test:e2e', 'all')).toEqual(['run', 'test:e2e']);
    expect(stepArgs('lint', 'local')).toEqual(['run', 'lint']);
  });
});
