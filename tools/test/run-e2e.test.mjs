import { describe, expect, it } from 'vitest';
import { buildPlan, expandProjects, takeOption } from '../run-e2e.mjs';

describe('takeOption', () => {
  it('handles both spellings and removes them from the rest', () => {
    expect(takeOption(['--project', 'a', '--project=b', 'file.spec.ts'], ['--project'])).toEqual({
      values: ['a', 'b'],
      rest: ['file.spec.ts'],
    });
  });

  it('rejects an option without a value', () => {
    expect(() => takeOption(['--grep'], ['--grep'])).toThrow(/needs a value/);
  });
});

describe('expandProjects', () => {
  it('expands the two targets to their browser projects', () => {
    expect(expandProjects(['local', 'pages', 'pages-webkit'])).toEqual(['local-*', 'pages-*', 'pages-webkit']);
  });
});

describe('buildPlan', () => {
  const [pass1, pass2] = buildPlan(['--project=local', 'tests/e2e/us1']);

  it('runs everything except @perf first, in parallel', () => {
    expect(pass1?.name).toBe('pass1');
    expect(pass1?.args).toContain('--project=local-*');
    expect(pass1?.args).toContain('tests/e2e/us1');
    expect(pass1?.args).toContain('--pass-with-no-tests');
    expect(pass1?.args.find((a) => a.startsWith('--grep-invert='))).toContain('@perf');
    expect(pass1?.args.some((a) => a.startsWith('--workers'))).toBe(false);
    expect(pass1?.env).toEqual({});
  });

  it('runs only @perf second, with one worker and the perf flag', () => {
    expect(pass2?.name).toBe('pass2');
    expect(pass2?.args).toContain('--workers=1');
    expect(pass2?.args).toContain('--project=local-*');
    expect(pass2?.args).toContain('tests/e2e/us1');
    expect(pass2?.args.find((a) => a.startsWith('--grep='))).toContain('@perf');
    expect(pass2?.env).toEqual({ GMTK_E2E_PERF: '1' });
  });

  it('combines a user grep with each pass, and drops the user worker count from pass 2', () => {
    const [one, two] = buildPlan(['--grep', 'US4-07', '--workers=4']);
    expect(one?.args).toContain('--grep=US4-07');
    expect(one?.args).toContain('--workers=4');
    const grep = two?.args.find((a) => a.startsWith('--grep='));
    const pattern = new RegExp(grep.slice('--grep='.length));
    expect(pattern.test('US4-07 @perf')).toBe(true);
    expect(pattern.test('US4-07 @steps')).toBe(false);
    expect(two?.args).not.toContain('--workers=4');
  });
});
