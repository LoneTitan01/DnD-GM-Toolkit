import { describe, expect, it } from 'vitest';
import { UsageError, measureStart, parseArgs, percentile, run, summarize } from '../check-deployed.mjs';

const URL_OK = 'https://gm.example.com';
const HEALTH = 'https://gm.example.com/v1/health';

/** A fake world: a clock that only moves when the test or the tool says so. */
function world() {
  const state = { t: 0, sleeps: [], calls: [], logs: [] };
  return {
    state,
    now: () => state.t,
    wall: () => new Date(Date.UTC(2026, 0, 1) + state.t).toISOString(),
    sleep: async (ms) => {
      state.sleeps.push(ms);
      state.t += ms;
    },
    log: (line) => state.logs.push(line),
  };
}

const ok = (uptimeMs) => ({ status: 200, json: async () => ({ status: 'ok', uptimeMs, startedAt: 'x' }) });
const status = (code) => ({ status: code, json: async () => ({}) });

/** steps: array of functions (world) => response | throws, used in order; each may advance the clock. */
function scriptedFetch(w, steps) {
  let index = 0;
  return async (url, init) => {
    w.state.calls.push({ url, init });
    const step = steps[index];
    index += 1;
    if (step === undefined) {
      throw new Error('fetch called more often than the test scripted');
    }
    return step(w);
  };
}

const after = (ms, response) => (w) => {
  w.state.t += ms;
  return typeof response === 'function' ? response(w) : response;
};
const failWith = (error) => () => {
  throw error;
};
const refused = () => Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
const timedOut = () => Object.assign(new Error('timed out'), { name: 'TimeoutError' });

function options(overrides = {}) {
  return {
    url: HEALTH,
    starts: 2,
    idleMinutes: 16,
    budgetMs: 60_000,
    maxAttempts: 4,
    out: undefined,
    resume: false,
    ...overrides,
  };
}

function memoryStore(initial) {
  const store = {
    data: initial,
    saves: 0,
    load: async () => (store.data === undefined ? undefined : structuredClone(store.data)),
    save: async (data) => {
      store.saves += 1;
      store.data = structuredClone(data);
    },
  };
  return store;
}

describe('percentile and summarize', () => {
  it('uses nearest rank', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => (i + 1) * 1000);
    expect(percentile(twenty, 95)).toBe(19_000);
    expect(percentile(twenty, 100)).toBe(20_000);
    expect(percentile([5], 95)).toBe(5);
    expect(percentile([3, 1, 2], 50)).toBe(2);
    expect(percentile(Array.from({ length: 21 }, (_, i) => i + 1), 95)).toBe(20);
    expect(() => percentile([], 95)).toThrow(RangeError);
  });

  it('reports min, median, p95 and max', () => {
    expect(summarize([40, 10, 30, 20])).toEqual({ count: 4, min: 10, median: 25, p95: 40, max: 40 });
    expect(summarize([7, 1, 3])).toEqual({ count: 3, min: 1, median: 3, p95: 7, max: 7 });
  });
});

describe('parseArgs', () => {
  it('applies defaults and builds the health URL, ignoring the "--" pnpm passes on', () => {
    expect(parseArgs(['--', '--url', 'https://gm.example.com/'])).toEqual({
      help: false,
      url: HEALTH,
      starts: 20,
      idleMinutes: 16,
      budgetMs: 60_000,
      maxAttempts: 40,
      out: undefined,
      resume: false,
    });
  });

  it('accepts every option, in both spellings', () => {
    const parsed = parseArgs([
      `--url=${URL_OK}/base`,
      '--starts',
      '5',
      '--idle-minutes=20',
      '--budget-ms',
      '30000',
      '--max-attempts=9',
      '--out',
      'r.json',
      '--resume',
    ]);
    expect(parsed).toMatchObject({
      url: 'https://gm.example.com/base/v1/health',
      starts: 5,
      idleMinutes: 20,
      budgetMs: 30_000,
      maxAttempts: 9,
      out: 'r.json',
      resume: true,
    });
  });

  it.each([
    [[], /--url is required/],
    [['--url', 'not a url'], /not a valid URL/],
    [['--url', 'http://gm.example.com'], /https/],
    [['--url', 'ftp://gm.example.com'], /https/],
    [['--url', 'https://user:pw@gm.example.com'], /credentials/],
    [['--url', 'https://gm.example.com/?a=1'], /query/],
    [['--url', URL_OK, '--starts', '0'], /--starts must be from 1/],
    [['--url', URL_OK, '--starts', 'many'], /whole number/],
    [['--url', URL_OK, '--starts', '5', '--max-attempts', '4'], /--max-attempts must be from 5/],
    [['--url', URL_OK, '--idle-minutes', '-1'], /whole number/],
    [['--url', URL_OK, '--budget-ms', '0'], /--budget-ms must be from 1/],
    [['--url', URL_OK, '--bogus', '1'], /Unknown argument/],
    [['--url', URL_OK, '--starts'], /needs a value/],
    [['--url', URL_OK, '--starts', '--out'], /needs a value/],
    [['--url', URL_OK, '--starts', '3', '--starts', '4'], /twice/],
    [['--url', URL_OK, '--resume'], /--resume needs --out/],
  ])('rejects %j', (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(UsageError);
    expect(() => parseArgs(argv)).toThrow(message);
  });

  it('allows http only for localhost', () => {
    expect(parseArgs(['--url', 'http://127.0.0.1:8080']).url).toBe('http://127.0.0.1:8080/v1/health');
  });

  it('answers --help', () => {
    expect(parseArgs(['--help'])).toEqual({ help: true });
  });
});

describe('measureStart', () => {
  it('counts a process younger than the wait as a cold start, and sends no headers of its own', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [after(42_000, ok(41_000))]);
    const sample = await measureStart({ url: HEALTH, fetch, now: w.now, sleep: w.sleep });
    expect(sample).toEqual({ outcome: 'cold', elapsedMs: 42_000, uptimeMs: 41_000, requests: 1 });
    expect(w.state.calls[0].url).toBe(HEALTH);
    expect(w.state.calls[0].init.headers).toBeUndefined();
    expect(w.state.calls[0].init.redirect).toBe('manual');
  });

  it('calls a process older than the wait warm', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [after(300, ok(3_600_000))]);
    const sample = await measureStart({ url: HEALTH, fetch, now: w.now, sleep: w.sleep });
    expect(sample).toMatchObject({ outcome: 'warm', elapsedMs: 300, uptimeMs: 3_600_000 });
  });

  it('retries connection failures, 502, 503 and timeouts, timing from the first request', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [
      failWith(refused()),
      after(2_000, status(502)),
      after(2_000, status(503)),
      failWith(timedOut()),
      after(5_000, ok(7_000)),
    ]);
    const sample = await measureStart({ url: HEALTH, fetch, now: w.now, sleep: w.sleep, retryDelayMs: 500 });
    expect(sample.requests).toBe(5);
    expect(sample.outcome).toBe('cold');
    // 2 s + 2 s + 5 s of waiting inside fetch plus four 0.5 s pauses.
    expect(sample.elapsedMs).toBe(11_000);
    expect(w.state.sleeps).toEqual([500, 500, 500, 500]);
  });

  it('stops at the hard limit and reports a timeout', async () => {
    const w = world();
    const fetch = async () => {
      w.state.t += 30_000;
      return status(503);
    };
    const sample = await measureStart({ url: HEALTH, fetch, now: w.now, sleep: w.sleep, limitMs: 100_000, retryDelayMs: 1_000 });
    expect(sample.outcome).toBe('timeout');
    expect(sample.elapsedMs).toBe(100_000);
    expect(sample.lastFailure).toBe('HTTP 503');
    expect(w.state.t).toBeLessThanOrEqual(100_000 + 30_000);
  });

  it('refuses to guess when the answer is not the service or not an expected status', async () => {
    for (const response of [status(404), status(500), status(301), { status: 200, json: async () => ({ hello: 1 }) }, { status: 200, json: async () => ({ status: 'ok' }) }, { status: 200, json: async () => { throw new SyntaxError('html'); } }]) {
      const w = world();
      const fetch = scriptedFetch(w, [() => response]);
      await expect(measureStart({ url: HEALTH, fetch, now: w.now, sleep: w.sleep })).rejects.toThrow(/Check the URL|health response/);
      expect(w.state.calls).toHaveLength(1);
    }
  });
});

describe('run', () => {
  const dependencies = (w, fetch, store) => ({ fetch, now: w.now, wall: w.wall, sleep: w.sleep, log: w.log, store, retryDelayMs: 100 });

  it('waits the idle time before every sample and passes when p95 is within the budget', async () => {
    const w = world();
    const store = memoryStore();
    const fetch = scriptedFetch(w, [after(30_000, ok(29_000)), after(50_000, ok(49_000))]);
    const result = await run(options(), dependencies(w, fetch, store));
    expect(result.exitCode).toBe(0);
    expect(w.state.sleeps).toEqual([960_000, 960_000]);
    expect(result.stats).toEqual({ count: 2, min: 30_000, median: 40_000, p95: 50_000, max: 50_000 });
    expect(store.saves).toBe(2);
    expect(store.data.samples.map((s) => s.elapsedMs)).toEqual([30_000, 50_000]);
    expect(store.data.url).toBe(HEALTH);
    expect(w.state.logs.join('\n')).toMatch(/PASS: p95 50000 ms/);
  });

  it('saves each sample as it is taken', async () => {
    const w = world();
    const store = memoryStore();
    const seen = [];
    const fetch = scriptedFetch(w, [
      after(10_000, ok(9_000)),
      () => {
        seen.push(store.data.samples.length);
        return status(404);
      },
    ]);
    await expect(run(options(), dependencies(w, fetch, store))).rejects.toThrow(/Check the URL/);
    expect(seen).toEqual([1]);
    expect(store.data.samples).toHaveLength(1);
  });

  it('reports warm samples and does not count them', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [
      after(200, ok(5_000_000)),
      after(20_000, ok(19_000)),
      after(150, ok(9_000_000)),
      after(40_000, ok(39_000)),
    ]);
    const result = await run(options(), dependencies(w, fetch, memoryStore()));
    expect(result.samples.map((s) => s.outcome)).toEqual(['warm', 'cold', 'warm', 'cold']);
    expect(result.stats).toMatchObject({ count: 2, min: 20_000, max: 40_000 });
    expect(result.exitCode).toBe(0);
    expect(w.state.logs.join('\n')).toMatch(/4 taken, 2 cold \(counted\), 2 warm \(not counted\)/);
  });

  it('fails when the 95th percentile is over the budget, without changing the budget', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [after(10_000, ok(9_000)), after(61_000, ok(60_000))]);
    const result = await run(options({ budgetMs: 60_000 }), dependencies(w, fetch, memoryStore()));
    expect(result.exitCode).toBe(1);
    expect(result.stats.p95).toBe(61_000);
    expect(w.state.logs.join('\n')).toMatch(/FAIL: p95 61000 ms is over the budget of 60000 ms/);
  });

  it('passes exactly at the budget', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [after(60_000, ok(59_000)), after(60_000, ok(59_000))]);
    const result = await run(options(), dependencies(w, fetch, memoryStore()));
    expect(result.exitCode).toBe(0);
  });

  it('counts a start that never answered as a cold sample at the limit, so it fails the budget', async () => {
    const w = world();
    const slow = async () => {
      w.state.t += 90_000;
      return status(503);
    };
    const fetch = scriptedFetch(w, [after(10_000, ok(9_000)), slow, slow, slow]);
    const result = await run(options(), { ...dependencies(w, fetch, memoryStore()), limitMs: 180_000 });
    expect(result.samples[1]).toMatchObject({ outcome: 'timeout', elapsedMs: 180_000 });
    expect(result.exitCode).toBe(1);
    expect(result.stats.max).toBe(180_000);
  });

  it('fails clearly after the maximum number of attempts when too few starts were cold', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [
      after(100, ok(9_000_000)),
      after(100, ok(9_100_000)),
      after(100, ok(9_200_000)),
      after(100, ok(9_300_000)),
    ]);
    const result = await run(options({ maxAttempts: 4 }), dependencies(w, fetch, memoryStore()));
    expect(result.exitCode).toBe(1);
    expect(result.samples).toHaveLength(4);
    expect(result.stats).toBeUndefined();
    expect(w.state.logs.join('\n')).toMatch(/FAIL: only 0 of 2 cold starts after 4 attempts \(the limit is 4\)/);
    expect(w.state.sleeps.filter((ms) => ms === 960_000)).toHaveLength(4);
  });

  it('resumes from a saved file and only takes the samples still needed', async () => {
    const w = world();
    const saved = {
      url: HEALTH,
      budgetMs: 60_000,
      startsWanted: 2,
      samples: [
        { requestedAt: 'a', outcome: 'warm', elapsedMs: 100, uptimeMs: 9_000_000, requests: 1 },
        { requestedAt: 'b', outcome: 'cold', elapsedMs: 25_000, uptimeMs: 24_000, requests: 2 },
      ],
    };
    const store = memoryStore(saved);
    const fetch = scriptedFetch(w, [after(35_000, ok(34_000))]);
    const result = await run(options({ resume: true }), dependencies(w, fetch, store));
    expect(w.state.calls).toHaveLength(1);
    expect(result.samples).toHaveLength(3);
    expect(store.data.samples.map((s) => s.elapsedMs)).toEqual([100, 25_000, 35_000]);
    expect(result.stats).toMatchObject({ count: 2, min: 25_000, max: 35_000 });
    expect(result.exitCode).toBe(0);
    expect(w.state.logs[0]).toMatch(/Resuming with 2 saved sample/);
  });

  it('resume with enough samples already saved makes no requests', async () => {
    const w = world();
    const cold = (elapsedMs) => ({ requestedAt: 'a', outcome: 'cold', elapsedMs, uptimeMs: 1, requests: 1 });
    const store = memoryStore({ url: HEALTH, samples: [cold(10_000), cold(20_000)] });
    const result = await run(options({ resume: true }), dependencies(w, scriptedFetch(w, []), store));
    expect(w.state.calls).toHaveLength(0);
    expect(w.state.sleeps).toHaveLength(0);
    expect(result.exitCode).toBe(0);
  });

  it('refuses to overwrite, to resume a missing file, or to resume another URL', async () => {
    const w = world();
    const fetch = scriptedFetch(w, []);
    await expect(run(options(), dependencies(w, fetch, memoryStore({ url: HEALTH, samples: [] })))).rejects.toThrow(/already exists/);
    await expect(run(options({ resume: true }), dependencies(w, fetch, memoryStore()))).rejects.toThrow(/does not exist/);
    await expect(
      run(options({ resume: true }), dependencies(w, fetch, memoryStore({ url: 'https://other.example.com/v1/health', samples: [] }))),
    ).rejects.toThrow(/is for https:\/\/other/);
    expect(w.state.calls).toHaveLength(0);
  });

  it('skips the wait when idle minutes is 0', async () => {
    const w = world();
    const fetch = scriptedFetch(w, [after(1_000, ok(500)), after(1_000, ok(500))]);
    const result = await run(options({ idleMinutes: 0 }), dependencies(w, fetch, memoryStore()));
    expect(w.state.sleeps).toEqual([]);
    expect(result.exitCode).toBe(0);
  });
});
