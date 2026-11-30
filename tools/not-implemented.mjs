// Placeholder for a script whose implementation is a later task. It fails on purpose so that nobody mistakes it for a
// passing check: node tools/not-implemented.mjs <script> <task> [note]
const [script = '(unknown)', task = '(unknown task)', ...note] = process.argv.slice(2);
const suffix = note.length > 0 ? ` ${note.join(' ')}` : '';

console.error(`ERROR: "${script}" is not implemented until ${task}.${suffix}`);
console.error('This is deliberate: the script fails rather than pass without doing its job.');
process.exit(1);
