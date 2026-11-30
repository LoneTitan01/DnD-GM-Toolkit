// Measures cold starts of the deployed service (Risk 1 in plan.md; budget in spec.md "Time Budgets").
//
//   corepack pnpm check:deployed -- --url https://example.onrender.com [--starts 20] [--idle-minutes 16]
//                                   [--budget-ms 60000] [--max-attempts 40] [--out results.json] [--resume]
//
// For each start: make no requests for --idle-minutes (Render sleeps a free service after 15 idle minutes), then time
// from the start of the request to the first 200 from GET /v1/health, retrying connection failures, timeouts, 502,
// 503 and 504 for at most 180 s. The response carries uptimeMs, the age of the process. A sample is a real cold start
// only if the process is younger than the time the request has been waiting (uptimeMs <= elapsed), which compares two
// durations and so does not depend on the clocks of the two machines. Anything older is a warm sample: it is reported
// and not counted. A start that never answered within 180 s counts as a cold sample at the limit, so it fails the
// budget rather than being hidden.
//
// Only the given URL is contacted, with no headers of our own. Each sample is saved to --out as it is taken, so an
// interrupted run can continue with --resume. Exit code 1 when the 95th percentile is over the budget or when
// --max-attempts is used up before enough cold starts were seen; 2 for bad arguments.
import { readFile, rename, writeFile } from 'node:fs/promises';
import { isMain } from './lib/is-main.mjs';

export const HEALTH_PATH = '/v1/health';
export const START_LIMIT_MS = 180_000;
export const RETRY_DELAY_MS = 1_000;
export const RETRYABLE_STATUSES = [502, 503, 504];
const DEFAULTS = { starts: 20, idleMinutes: 16, budgetMs: 60_000 };
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

export class UsageError extends Error {}

/** The URL answered, but not like this service. Retrying cannot help. */
class WrongUrlError extends Error {}

export const USAGE = `Usage: corepack pnpm check:deployed -- --url <https://host> [--starts 20] [--idle-minutes 16]
         [--budget-ms 60000] [--max-attempts <2 x starts>] [--out <file.json>] [--resume]`;

function wholeNumber(name, text, { min, max }) {
  if (!/^\d+$/.test(text ?? '')) {
    throw new UsageError(`${name} must be a whole number, got "${text ?? ''}".`);
  }
  const value = Number(text);
  if (value < min || value > max) {
    throw new UsageError(`${name} must be from ${min} to ${max}, got ${value}.`);
  }
  return value;
}

/** Turns the argument list into validated options. Throws UsageError. */
export function parseArgs(argv) {
  const raw = {};
  let resume = false;
  const args = argv.filter((arg) => arg !== '--');
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      return { help: true };
    }
    if (arg === '--resume') {
      resume = true;
      continue;
    }
    const match = /^--(url|starts|idle-minutes|budget-ms|max-attempts|out)(?:=(.*))?$/.exec(arg ?? '');
    if (!match) {
      throw new UsageError(`Unknown argument "${arg}".`);
    }
    const [, name, inline] = match;
    const value = inline ?? args[++i];
    if (value === undefined || (inline === undefined && value.startsWith('--'))) {
      throw new UsageError(`--${name} needs a value.`);
    }
    if (name in raw) {
      throw new UsageError(`--${name} was given twice.`);
    }
    raw[name] = value;
  }

  if (raw.url === undefined) {
    throw new UsageError('--url is required.');
  }
  let parsed;
  try {
    parsed = new URL(raw.url);
  } catch {
    throw new UsageError(`--url is not a valid URL: "${raw.url}".`);
  }
  const secure = parsed.protocol === 'https:';
  if (!secure && !(parsed.protocol === 'http:' && LOOPBACK.has(parsed.hostname))) {
    throw new UsageError('--url must start with https:// (http:// is allowed only for localhost).');
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new UsageError('--url must not contain credentials, a query string or a fragment.');
  }

  const starts = raw.starts === undefined ? DEFAULTS.starts : wholeNumber('--starts', raw.starts, { min: 1, max: 100 });
  const idleMinutes =
    raw['idle-minutes'] === undefined
      ? DEFAULTS.idleMinutes
      : wholeNumber('--idle-minutes', raw['idle-minutes'], { min: 0, max: 24 * 60 });
  const budgetMs =
    raw['budget-ms'] === undefined
      ? DEFAULTS.budgetMs
      : wholeNumber('--budget-ms', raw['budget-ms'], { min: 1, max: 3_600_000 });
  const maxAttempts =
    raw['max-attempts'] === undefined
      ? starts * 2
      : wholeNumber('--max-attempts', raw['max-attempts'], { min: starts, max: 1000 });
  if (resume && raw.out === undefined) {
    throw new UsageError('--resume needs --out <file.json> to continue from.');
  }

  const base = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  return {
    help: false,
    url: `${base}${HEALTH_PATH}`,
    starts,
    idleMinutes,
    budgetMs,
    maxAttempts,
    out: raw.out,
    resume,
  };
}

/** Nearest-rank percentile of a list of numbers: the value at rank ceil(p/100 x n). */
export function percentile(values, p) {
  if (values.length === 0) {
    throw new RangeError('Cannot take a percentile of no values.');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1];
}

export function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  return { count: sorted.length, min: sorted[0], median, p95: percentile(sorted, 95), max: sorted[sorted.length - 1] };
}

function isTimeout(error) {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

/**
 * Times one start: from now until the first 200 from the health URL, within limitMs. Never throws for network trouble;
 * throws for an answer that means the URL is wrong (any status other than 200 or the retryable ones, or a 200 that is
 * not this service's health response).
 * Returns { outcome: 'cold' | 'warm' | 'timeout', elapsedMs, uptimeMs?, requests, lastFailure? }.
 */
export async function measureStart({ url, fetch, now, sleep, limitMs = START_LIMIT_MS, retryDelayMs = RETRY_DELAY_MS }) {
  const began = now();
  let requests = 0;
  let lastFailure = 'no attempt made';
  for (;;) {
    const remaining = limitMs - (now() - began);
    if (remaining <= 0) {
      return { outcome: 'timeout', elapsedMs: Math.round(limitMs), requests, lastFailure };
    }
    requests += 1;
    try {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(Math.ceil(remaining)) });
      if (response.status === 200) {
        const body = await response.json().catch(() => undefined);
        const elapsedMs = Math.round(now() - began);
        if (body?.status !== 'ok' || !Number.isFinite(body.uptimeMs) || body.uptimeMs < 0) {
          throw new WrongUrlError(
            `${url} answered 200 but not with the health response ({"status":"ok","uptimeMs":...}). Is the URL the service?`,
          );
        }
        return {
          outcome: body.uptimeMs <= elapsedMs ? 'cold' : 'warm',
          elapsedMs,
          uptimeMs: Math.round(body.uptimeMs),
          requests,
        };
      }
      if (!RETRYABLE_STATUSES.includes(response.status)) {
        throw new WrongUrlError(`${url} answered ${response.status}, which is not a start-up response. Check the URL.`);
      }
      lastFailure = `HTTP ${response.status}`;
    } catch (error) {
      if (error instanceof WrongUrlError) {
        throw error;
      }
      lastFailure = isTimeout(error) ? 'timeout' : `connection failed (${error?.cause?.code ?? error?.name ?? 'error'})`;
    }
    if (limitMs - (now() - began) <= 0) {
      continue;
    }
    await sleep(Math.min(retryDelayMs, Math.max(0, limitMs - (now() - began))));
  }
}

function formatMs(ms) {
  return `${(ms / 1000).toFixed(1)} s (${ms} ms)`;
}

export function formatSample(sample, number) {
  const detail =
    sample.outcome === 'timeout'
      ? `no answer within ${sample.elapsedMs} ms, last failure: ${sample.lastFailure}`
      : `${sample.elapsedMs} ms, process age ${sample.uptimeMs} ms`;
  const note =
    sample.outcome === 'warm'
      ? ' (warm: the process was already running, not counted)'
      : sample.outcome === 'timeout'
        ? ' (counted as a cold start at the limit)'
        : '';
  return `sample ${number}: ${sample.outcome}, ${detail}, ${sample.requests} request(s)${note}`;
}

/**
 * Runs the measurement. deps: fetch, now (ms, monotonic), wall (ISO string), sleep(ms), log(line),
 * store { load(): data | undefined, save(data) } (optional), retryDelayMs and limitMs (optional).
 * Returns { exitCode, samples, stats }.
 */
export async function run(options, deps) {
  const { log } = deps;
  const header = { url: options.url, budgetMs: options.budgetMs, startsWanted: options.starts };
  let data = { ...header, samples: [] };

  const existing = deps.store ? await deps.store.load() : undefined;
  if (existing !== undefined) {
    if (!options.resume) {
      throw new UsageError('The --out file already exists. Add --resume to continue it, or choose another file.');
    }
    if (existing.url !== options.url) {
      throw new UsageError(`The --out file is for ${existing.url}, not ${options.url}.`);
    }
    if (!Array.isArray(existing.samples)) {
      throw new UsageError('The --out file is not a results file from this tool.');
    }
    data = { ...existing, ...header, samples: existing.samples };
    log(`Resuming with ${data.samples.length} saved sample(s).`);
  } else if (options.resume) {
    throw new UsageError('--resume was given but the --out file does not exist.');
  }

  const counted = () => data.samples.filter((s) => s.outcome !== 'warm');
  while (counted().length < options.starts && data.samples.length < options.maxAttempts) {
    if (options.idleMinutes > 0) {
      log(`Idle for ${options.idleMinutes} minute(s) with no requests...`);
      await deps.sleep(options.idleMinutes * 60_000);
    }
    const requestedAt = deps.wall();
    const measured = await measureStart({
      url: options.url,
      fetch: deps.fetch,
      now: deps.now,
      sleep: deps.sleep,
      ...(deps.limitMs === undefined ? {} : { limitMs: deps.limitMs }),
      ...(deps.retryDelayMs === undefined ? {} : { retryDelayMs: deps.retryDelayMs }),
    });
    data.samples.push({ requestedAt, ...measured });
    if (deps.store) {
      await deps.store.save(data);
    }
    log(formatSample(measured, data.samples.length));
  }

  const cold = counted();
  const warm = data.samples.length - cold.length;
  log('');
  log(`Samples: ${data.samples.length} taken, ${cold.length} cold (counted), ${warm} warm (not counted).`);
  let exitCode = 0;
  let stats;
  if (cold.length > 0) {
    stats = summarize(cold.map((s) => s.elapsedMs));
    log(`Cold start time over ${stats.count} cold sample(s):`);
    log(`  min    ${formatMs(stats.min)}`);
    log(`  median ${formatMs(stats.median)}`);
    log(`  p95    ${formatMs(stats.p95)} (nearest rank)`);
    log(`  max    ${formatMs(stats.max)}`);
  }
  if (cold.length < options.starts) {
    log(
      `FAIL: only ${cold.length} of ${options.starts} cold starts after ${data.samples.length} attempts (the limit is ${options.maxAttempts}). ` +
        'The service may not be sleeping between samples; check the idle time, the host plan and anything that calls the service.',
    );
    exitCode = 1;
  }
  if (stats && stats.p95 > options.budgetMs) {
    log(`FAIL: p95 ${stats.p95} ms is over the budget of ${options.budgetMs} ms.`);
    exitCode = 1;
  } else if (stats && exitCode === 0) {
    log(`PASS: p95 ${stats.p95} ms is within the budget of ${options.budgetMs} ms.`);
  }
  return { exitCode, samples: data.samples, stats };
}

/** A results file store: JSON, rewritten whole through a temporary file so an interruption never leaves half a file. */
export function fileStore(path) {
  return {
    async load() {
      try {
        return JSON.parse(await readFile(path, 'utf8'));
      } catch (error) {
        if (error?.code === 'ENOENT') {
          return undefined;
        }
        throw new UsageError(`Could not read the --out file ${path}: ${error.message}`);
      }
    },
    async save(data) {
      const temporary = `${path}.tmp`;
      await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      await rename(temporary, path);
    },
  };
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log(USAGE);
      return 0;
    }
    if (options.idleMinutes > 0 && options.idleMinutes < 15) {
      console.error('Warning: Render sleeps a service after 15 idle minutes; a shorter wait will mostly give warm samples.');
    }
    const result = await run(options, {
      fetch: globalThis.fetch,
      now: () => performance.now(),
      wall: () => new Date().toISOString(),
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      log: (line) => console.log(line),
      store: options.out ? fileStore(options.out) : undefined,
    });
    return result.exitCode;
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    if (error instanceof UsageError) {
      console.error(USAGE);
      return 2;
    }
    return 1;
  }
}

if (isMain(import.meta.url)) {
  process.exit(await main());
}
