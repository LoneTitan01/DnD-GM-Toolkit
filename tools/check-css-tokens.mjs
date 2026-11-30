// Fails when a CSS file outside packages/ui sets a raw colour, type size or spacing (Constitution I, contracts/ui.md).
// Allowed values are design tokens (var(--...)), zero and plain keywords. packages/ui is where tokens are defined.
//
// Usage: node tools/check-css-tokens.mjs
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isMain } from './lib/is-main.mjs';

const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  'dist',
  'dist-local',
  'coverage',
  'test-results',
  'playwright-report',
  '.git',
  '.tsbuild',
  '.vite',
  'specs',
  '.specify',
  '.claude',
]);
const ALLOWED_DIRECTORY = 'packages/ui';

const COLOUR_PROPERTY =
  /^(?:color|background(?:-color|-image)?|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|caret-color|accent-color|text-decoration-color|column-rule-color|scrollbar-color)$/;
const FONT_PROPERTY = /^(?:font-size|font)$/;
const SPACING_PROPERTY =
  /^(?:margin|padding)(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?$|^(?:gap|row-gap|column-gap|grid-gap)$/;

const KEYWORDS = new Set([
  'inherit',
  'initial',
  'unset',
  'revert',
  'revert-layer',
  'none',
  'auto',
  'transparent',
  'currentcolor',
  'normal',
  'inset',
  'solid',
  'dashed',
  'dotted',
  'double',
  'groove',
  'ridge',
  'outset',
  'hidden',
  'url',
  'no-repeat',
  'repeat',
  'repeat-x',
  'repeat-y',
  'center',
  'cover',
  'contain',
  'top',
  'bottom',
  'left',
  'right',
  'fixed',
  'scroll',
  'linear-gradient',
  'radial-gradient',
  'to',
  'calc',
  'min',
  'max',
  'clamp',
]);

const RAW_COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix)a?\(/i;
const NUMBER_WITH_UNIT = /(-?\d*\.?\d+)([a-z%]+)/gi;

function stripVar(value) {
  // Remove var(...) groups, including nested ones such as var(--a, var(--b)).
  let result = value;
  for (let guard = 0; guard < 10 && result.includes('var('); guard += 1) {
    result = result.replace(/var\([^()]*\)/g, ' ');
  }
  return result;
}

function hasNonZeroLength(value) {
  for (const match of value.matchAll(NUMBER_WITH_UNIT)) {
    if (Number.parseFloat(match[1] ?? '0') !== 0) {
      return true;
    }
  }
  return false;
}

/** Why a declaration is not allowed, or undefined when it is. */
export function explainDeclaration(property, rawValue) {
  const name = property.toLowerCase();
  const value = rawValue.replace(/\s*!important\s*$/i, '').trim();
  const bare = stripVar(value);

  if (name.startsWith('--')) {
    return RAW_COLOUR.test(bare) ? 'raw colour in a custom property; colours are defined in packages/ui' : undefined;
  }
  if (COLOUR_PROPERTY.test(name)) {
    if (RAW_COLOUR.test(bare)) {
      return 'raw colour';
    }
    const words = bare.replace(NUMBER_WITH_UNIT, ' ').match(/[a-z][a-z-]*/gi) ?? [];
    const unknown = words.find((word) => !KEYWORDS.has(word.toLowerCase()));
    return unknown === undefined ? undefined : `raw colour "${unknown}"`;
  }
  if (FONT_PROPERTY.test(name)) {
    if (hasNonZeroLength(bare)) {
      return 'raw type size';
    }
    const words = bare.match(/[a-z][a-z-]*/gi) ?? [];
    const unknown = words.find((word) => !KEYWORDS.has(word.toLowerCase()));
    return unknown === undefined ? undefined : `raw type size or font "${unknown}"`;
  }
  if (SPACING_PROPERTY.test(name)) {
    return hasNonZeroLength(bare) ? 'raw spacing' : undefined;
  }
  return undefined;
}

/**
 * Checks one CSS file's text.
 * @returns {{file: string, line: number, property: string, message: string}[]}
 */
export function checkCss(text, file) {
  // Blank out comments but keep line breaks, so line numbers stay right.
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const violations = [];
  for (const match of clean.matchAll(/([-\w]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    const [, property = '', value = ''] = match;
    const message = explainDeclaration(property, value);
    if (message !== undefined) {
      const line = clean.slice(0, match.index).split('\n').length;
      violations.push({ file, line, property, message: `${property}: ${value.trim()} -- ${message}. Use a design token (var(--...)).` });
    }
  }
  return violations;
}

function* walkCssFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) {
        yield* walkCssFiles(full);
      }
    } else if (entry.isFile() && entry.name.endsWith('.css')) {
      yield full;
    }
  }
}

export function scanRepository(root) {
  const violations = [];
  for (const file of walkCssFiles(root)) {
    const relative = path.relative(root, file).replaceAll('\\', '/');
    if (relative === ALLOWED_DIRECTORY || relative.startsWith(`${ALLOWED_DIRECTORY}/`)) {
      continue;
    }
    violations.push(...checkCss(readFileSync(file, 'utf8'), relative));
  }
  return violations;
}

function main() {
  const root = path.resolve(import.meta.dirname, '..');
  const violations = scanRepository(root);
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.file}:${v.line}  ${v.message}`);
    }
    console.error(`\ncheck-css-tokens FAILED: ${violations.length} problem(s).`);
    process.exit(1);
  }
  console.log('check-css-tokens passed.');
}

if (isMain(import.meta.url)) {
  main();
}
