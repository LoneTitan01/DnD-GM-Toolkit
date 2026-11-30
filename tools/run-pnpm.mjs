// Lets a package.json script call pnpm when pnpm is not on PATH: node tools/run-pnpm.mjs <pnpm arguments>
import { runPnpm } from './lib/pnpm.mjs';

process.exit(runPnpm(process.argv.slice(2)));
