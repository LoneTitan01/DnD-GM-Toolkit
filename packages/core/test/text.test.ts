import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  NAME_MAX,
  TEXT_MAX,
  codePointLength,
  longTextSchema,
  nameSchema,
  parseSafeText,
  richTextSchema,
  richTextToPlain,
  type BlockNode,
  type InlineNode,
} from '../src/index.js';

const text = (t: string): InlineNode => ({ type: 'text', text: t });

describe('nameSchema', () => {
  it('trims, and accepts 1 to 120 code points', () => {
    expect(nameSchema.parse('  Aboleth  ')).toBe('Aboleth');
    expect(nameSchema.safeParse('').success).toBe(false);
    expect(nameSchema.safeParse(' \t\n ').success).toBe(false);
    expect(nameSchema.safeParse('a'.repeat(NAME_MAX)).success).toBe(true);
    expect(nameSchema.safeParse('a'.repeat(NAME_MAX + 1)).success).toBe(false);
  });

  it('counts the length after trimming, not before', () => {
    expect(nameSchema.safeParse(`   ${'a'.repeat(NAME_MAX)}   `).success).toBe(true);
  });

  it('counts Unicode code points, not UTF-16 units', () => {
    const dragons = '\u{1F409}'.repeat(NAME_MAX); // each is two UTF-16 units but one code point
    expect(dragons.length).toBe(NAME_MAX * 2);
    expect(codePointLength(dragons)).toBe(NAME_MAX);
    expect(nameSchema.safeParse(dragons).success).toBe(true);
    expect(nameSchema.safeParse(dragons + '\u{1F409}').success).toBe(false);
  });

  it('says what to do', () => {
    const empty = nameSchema.safeParse('  ');
    expect(empty.success ? '' : empty.error.issues[0]?.message).toMatch(/required/i);
  });

  it('property: valid names are trimmed and 1-120 code points', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 200 }), (s) => {
        const result = nameSchema.safeParse(s);
        const trimmed = s.trim();
        const len = codePointLength(trimmed);
        expect(result.success).toBe(len >= 1 && len <= NAME_MAX);
        if (result.success) expect(result.data).toBe(trimmed);
      }),
    );
  });
});

describe('longTextSchema', () => {
  it('allows empty and up to 20,000 code points, unchanged', () => {
    expect(longTextSchema.parse('')).toBe('');
    expect(longTextSchema.parse('  keep spaces \n')).toBe('  keep spaces \n');
    expect(longTextSchema.safeParse('a'.repeat(TEXT_MAX)).success).toBe(true);
    expect(longTextSchema.safeParse('a'.repeat(TEXT_MAX + 1)).success).toBe(false);
    expect(longTextSchema.safeParse('\u{1F409}'.repeat(TEXT_MAX)).success).toBe(true);
    expect(longTextSchema.safeParse('\u{1F409}'.repeat(TEXT_MAX + 1)).success).toBe(false);
  });
});

describe('parseSafeText', () => {
  it('gives an empty tree for empty or blank input', () => {
    expect(parseSafeText('')).toEqual([]);
    expect(parseSafeText(' \n \n')).toEqual([]);
  });

  it('makes paragraphs and line breaks', () => {
    expect(parseSafeText('one\ntwo\n\nthree')).toEqual([
      { type: 'paragraph', children: [text('one'), { type: 'break' }, text('two')] },
      { type: 'paragraph', children: [text('three')] },
    ]);
    expect(parseSafeText('a\r\nb')).toEqual([{ type: 'paragraph', children: [text('a'), { type: 'break' }, text('b')] }]);
  });

  it('parses bold and italic, nested once each', () => {
    expect(parseSafeText('a **b** *c* d')).toEqual([
      {
        type: 'paragraph',
        children: [text('a '), { type: 'bold', children: [text('b')] }, text(' '), { type: 'italic', children: [text('c')] }, text(' d')],
      },
    ]);
    expect(parseSafeText('**a *b* c**')).toEqual([
      {
        type: 'paragraph',
        children: [{ type: 'bold', children: [text('a '), { type: 'italic', children: [text('b')] }, text(' c')] }],
      },
    ]);
  });

  it('leaves unpaired, spaced and empty markers literal', () => {
    expect(richTextToPlain(parseSafeText('2 * 3 * 4'))).toBe('2 * 3 * 4\n');
    expect(richTextToPlain(parseSafeText('**open only'))).toBe('**open only\n');
    expect(richTextToPlain(parseSafeText('****'))).toBe('****\n');
    // A pair that would cross another is left literal: the inner `*` stays as text.
    expect(parseSafeText('**a *b** c*')).toEqual([
      { type: 'paragraph', children: [{ type: 'bold', children: [text('a *b')] }, text(' c*')] },
    ]);
  });

  it('parses bulleted and numbered lists, one list per run of one kind', () => {
    const tree = parseSafeText('- one\n* two\n1. first\n22. second\n\ntext');
    expect(tree).toEqual([
      { type: 'list', ordered: false, items: [[text('one')], [text('two')]] },
      { type: 'list', ordered: true, items: [[text('first')], [text('second')]] },
      { type: 'paragraph', children: [text('text')] },
    ]);
    expect(parseSafeText('-no space')).toEqual([{ type: 'paragraph', children: [text('-no space')] }]);
    expect(parseSafeText('-')).toEqual([{ type: 'paragraph', children: [text('-')] }]);
    expect(parseSafeText('1.x')).toEqual([{ type: 'paragraph', children: [text('1.x')] }]);
  });

  it('allows formatting inside list items', () => {
    expect(parseSafeText('- a **b**')).toEqual([
      { type: 'list', ordered: false, items: [[text('a '), { type: 'bold', children: [text('b')] }]] },
    ]);
  });

  const hostile = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<a href="javascript:alert(1)">click</a>',
    '[click](javascript:alert(1))',
    '![x](http://example.com/x.png)',
    'javascript:alert(1)',
    '&lt;b&gt;&amp;',
    '<style>*{display:none}</style>',
    '"><svg onload=alert(1)>',
    '{{constructor.constructor("alert(1)")()}}',
  ];

  it.each(hostile)('keeps %s as literal text', (input) => {
    const tree = parseSafeText(input);
    expect(tree).toEqual([{ type: 'paragraph', children: [text(input)] }]);
  });

  it('keeps markup literal inside bold and lists', () => {
    expect(parseSafeText('**<b>x</b>**')).toEqual([
      { type: 'paragraph', children: [{ type: 'bold', children: [text('<b>x</b>')] }] },
    ]);
    expect(parseSafeText('- <script>')).toEqual([{ type: 'list', ordered: false, items: [[text('<script>')]] }]);
  });

  it('property: output is always inside the safe subset', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 300 }), (s) => {
        expect(richTextSchema.safeParse(parseSafeText(s)).success).toBe(true);
      }),
    );
    const formatty = fc.stringMatching(/^[*\-. \n0-9a-z<>]{0,200}$/);
    fc.assert(
      fc.property(formatty, (s) => {
        expect(richTextSchema.safeParse(parseSafeText(s)).success).toBe(true);
      }),
      { numRuns: 500 },
    );
  });

  it('property: hostile text always comes out literal (only whitespace and formatting markers are consumed)', () => {
    // No `*`, `-` or digits: nothing here can be formatting, so every other character must survive unchanged.
    const hostileChars = fc.stringMatching(/^[<>&"'/=:;()[\]{}!#$%^@a-zA-Z \n\t]{0,300}$/);
    fc.assert(
      fc.property(hostileChars, (s) => {
        const plain = richTextToPlain(parseSafeText(s));
        expect(plain.replace(/\s/g, '')).toBe(s.replace(/\s/g, ''));
      }),
    );
  });

  it('property: markers never lose or invent characters other than the markers themselves', () => {
    const letters = (s: string): string => s.replace(/[\s*\-0-9.]/g, '');
    fc.assert(
      fc.property(fc.stringMatching(/^[*\-. \n0-9a-z<>]{0,200}$/), (s) => {
        expect(letters(richTextToPlain(parseSafeText(s)))).toBe(letters(s));
      }),
    );
  });

  it('property: parsing never changes its input and is deterministic', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (s) => {
        expect(parseSafeText(s)).toEqual(parseSafeText(s));
      }),
    );
  });

  it('handles 20,000 hostile characters quickly', () => {
    const bounds = 3000; // milliseconds; the real time is a few milliseconds, so this only catches blow-ups
    const inputs: Record<string, string> = {
      stars: '*'.repeat(TEXT_MAX),
      unpairedBold: '**a '.repeat(TEXT_MAX / 4),
      alternating: '*a**b'.repeat(TEXT_MAX / 5),
      nestedOpeners: '**a*'.repeat(TEXT_MAX / 4),
      listLines: '- *x\n'.repeat(TEXT_MAX / 5),
      numbered: '9. **\n'.repeat(TEXT_MAX / 6),
      breaks: 'a\n'.repeat(TEXT_MAX / 2),
      blank: '\n'.repeat(TEXT_MAX),
      tags: '<script>'.repeat(TEXT_MAX / 8),
      unicode: '\u{1F409}*'.repeat(TEXT_MAX / 3),
      spaces: ('*' + ' ').repeat(TEXT_MAX / 2),
    };
    for (const [name, input] of Object.entries(inputs)) {
      const started = performance.now();
      const tree: readonly BlockNode[] = parseSafeText(input);
      const elapsed = performance.now() - started;
      expect(elapsed, `${name} took ${elapsed}ms`).toBeLessThan(bounds);
      expect(richTextSchema.safeParse(tree).success).toBe(true);
    }
  });
});
