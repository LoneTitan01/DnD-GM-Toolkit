import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkCss, scanRepository } from '../check-css-tokens.mjs';

const sample = (name) => readFileSync(path.join(import.meta.dirname, 'samples', name), 'utf8');

describe('checkCss', () => {
  it('accepts tokens, zero, keywords, comments and selectors with colons', () => {
    expect(checkCss(sample('good.css.sample'), 'a.css')).toEqual([]);
  });

  it('rejects raw colours', () => {
    expect(checkCss(sample('bad-colour.css.sample'), 'a.css').map((v) => v.line)).toEqual([1, 2, 3, 4]);
  });

  it('rejects raw type sizes', () => {
    expect(checkCss(sample('bad-font.css.sample'), 'a.css').map((v) => v.line)).toEqual([1, 2, 3]);
  });

  it('rejects raw spacing', () => {
    expect(checkCss(sample('bad-spacing.css.sample'), 'a.css').map((v) => v.line)).toEqual([1, 2, 3]);
  });
});

describe('repository scan', () => {
  it('passes on the repository itself', () => {
    expect(scanRepository(path.resolve(import.meta.dirname, '../..'))).toEqual([]);
  });
});
