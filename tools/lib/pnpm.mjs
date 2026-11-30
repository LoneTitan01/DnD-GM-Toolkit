import { spawnSync } from 'node:child_process';
import path from 'node:path';

/**
 * Runs pnpm without needing it on PATH.
 *
 * When a script was started by `corepack pnpm <script>`, pnpm sets npm_execpath to its own entry file (a JavaScript
 * file, or a native executable in pnpm 12) and that is used. Otherwise this falls back to `corepack pnpm`.
 */
export function runPnpm(args, options = {}) {
  const execPath = process.env.npm_execpath;
  const fromPnpm = execPath !== undefined && /pnpm/i.test(path.basename(execPath));
  let result;
  if (fromPnpm && /\.c?js$/.test(execPath)) {
    result = spawnSync(process.execPath, [execPath, ...args], { stdio: 'inherit', ...options });
  } else if (fromPnpm) {
    result = spawnSync(execPath, args, { stdio: 'inherit', ...options });
  } else if (process.platform === 'win32') {
    // corepack is a .cmd file on Windows. Arguments here are fixed script names, so a joined command line is safe.
    result = spawnSync(['corepack', 'pnpm', ...args].join(' '), { stdio: 'inherit', shell: true, ...options });
  } else {
    result = spawnSync('corepack', ['pnpm', ...args], { stdio: 'inherit', ...options });
  }
  if (result.error) {
    console.error(`Could not start pnpm: ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
}
