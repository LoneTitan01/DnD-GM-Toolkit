import { z } from 'zod';

// Names, long text and safe formatting (data-model.md Conventions, FR-004 edge case on markup).

/** Name length limits, counted in Unicode code points after trimming. */
export const NAME_MIN = 1;
export const NAME_MAX = 120;
/** Long text limit, counted in Unicode code points. */
export const TEXT_MAX = 20_000;

/**
 * Counts Unicode code points (so an emoji or a character outside the Basic Multilingual Plane counts once, where
 * `string.length` would count it twice). Combining marks still count separately: this is code points, not graphemes.
 */
export function codePointLength(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const high = text.charCodeAt(i);
    if (high >= 0xd800 && high <= 0xdbff && i + 1 < text.length) {
      const low = text.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) i += 1; // a surrogate pair is one code point
    }
    count += 1;
  }
  return count;
}

/** A name: trimmed, then 1 to 120 code points. The parsed value is the trimmed text. */
export const nameSchema = z
  .string()
  .trim()
  .refine((s) => codePointLength(s) >= NAME_MIN, 'A name is required. Enter at least one character.')
  .refine((s) => codePointLength(s) <= NAME_MAX, `A name can be at most ${NAME_MAX} characters. Shorten it.`);

/** Long text (descriptions, notes): up to 20,000 code points, may be empty, stored exactly as typed. */
export const longTextSchema = z
  .string()
  .refine((s) => codePointLength(s) <= TEXT_MAX, `Text can be at most ${TEXT_MAX} characters. Shorten it.`);

// ---------------------------------------------------------------------------------------------------------------------
// Safe formatting
//
// The safe subset is: paragraphs, line breaks, bold, italic, bulleted lists and numbered lists. Nothing else is
// recognized. In particular there are no links, no images, no raw HTML and no attributes. The text is parsed into a plain
// data tree and NEVER into an HTML string, so the UI renders it as elements (React text nodes) and markup or script in
// the input is only ever literal text.
//
// Syntax (a small Markdown-like subset):
//   - A blank line starts a new paragraph. A single newline inside a paragraph is a line break.
//   - `**bold**` and `*italic*`. A marker opens only before a non-space and closes only after a non-space, so `2 * 3 * 4`
//     stays literal. Markers that do not pair stay literal. Bold and italic may nest once each; a marker pair that would
//     cross another is left literal.
//   - A line starting with `- ` or `* ` is a bulleted item; a line starting with digits, `. ` is a numbered item. Each item
//     is one line. Consecutive items of the same kind form one list. The digits are not kept: the renderer numbers items.
//   - There is no escape character; text is literal unless it forms the patterns above.
//
// Parsing is a single linear pass per line (no regular expressions on input text, no backtracking, nesting capped at 2),
// so hostile input cannot cause catastrophic parsing time.
// ---------------------------------------------------------------------------------------------------------------------

export type InlineNode =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'break' }
  | { readonly type: 'bold'; readonly children: readonly InlineNode[] }
  | { readonly type: 'italic'; readonly children: readonly InlineNode[] };

export type BlockNode =
  | { readonly type: 'paragraph'; readonly children: readonly InlineNode[] }
  | { readonly type: 'list'; readonly ordered: boolean; readonly items: readonly (readonly InlineNode[])[] };

export type RichText = readonly BlockNode[];

const inlineNodeSchema: z.ZodType<InlineNode> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('text'), text: z.string() }),
    z.strictObject({ type: z.literal('break') }),
    z.strictObject({ type: z.literal('bold'), children: z.array(inlineNodeSchema) }),
    z.strictObject({ type: z.literal('italic'), children: z.array(inlineNodeSchema) }),
  ]),
);

/** Describes the only shapes `parseSafeText` can produce. Useful to validate a tree that came from elsewhere. */
export const richTextSchema: z.ZodType<RichText> = z.array(
  z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('paragraph'), children: z.array(inlineNodeSchema) }),
    z.strictObject({
      type: z.literal('list'),
      ordered: z.boolean(),
      items: z.array(z.array(inlineNodeSchema)),
    }),
  ]),
);

type MutableInline =
  | { type: 'text'; text: string }
  | { type: 'break' }
  | { type: 'bold'; children: MutableInline[] }
  | { type: 'italic'; children: MutableInline[] };

function appendNodes(target: MutableInline[], nodes: readonly MutableInline[]): void {
  for (const node of nodes) {
    const last = target[target.length - 1];
    if (node.type === 'text' && last?.type === 'text') last.text += node.text;
    else target.push(node);
  }
}

function isSpace(ch: string): boolean {
  return ch.trim() === '';
}

interface Frame {
  readonly kind: 'bold' | 'italic' | null;
  readonly marker: string;
  readonly children: MutableInline[];
}

function parseInline(line: string): MutableInline[] {
  const root: Frame = { kind: null, marker: '', children: [] };
  const stack: Frame[] = [root];
  let pending = '';
  const top = (): Frame => stack[stack.length - 1]!;
  const flush = (): void => {
    if (pending !== '') {
      appendNodes(top().children, [{ type: 'text', text: pending }]);
      pending = '';
    }
  };
  /** Pops the top frame and turns its opening marker and content back into literal text in its parent. */
  const popLiteral = (): void => {
    const frame = stack.pop()!;
    const parent = top();
    appendNodes(parent.children, [{ type: 'text', text: frame.marker }, ...frame.children]);
  };

  let i = 0;
  while (i < line.length) {
    const ch = line[i]!;
    if (ch !== '*') {
      pending += ch;
      i += 1;
      continue;
    }
    const marker = line[i + 1] === '*' ? '**' : '*';
    const kind = marker === '**' ? 'bold' : 'italic';
    const prev = i > 0 ? (line[i - 1]!) : '';
    const next = line[i + marker.length] ?? '';
    const canClose = prev !== '' && !isSpace(prev);
    const canOpen = next !== '' && !isSpace(next);
    i += marker.length;

    let match = -1;
    if (canClose) {
      for (let j = stack.length - 1; j >= 1; j -= 1) {
        if ((stack[j]!).kind === kind) {
          match = j;
          break;
        }
      }
    }
    if (match >= 1) {
      flush();
      while (stack.length - 1 > match) popLiteral();
      const frame = stack.pop()!;
      if (frame.children.length === 0) {
        appendNodes(top().children, [{ type: 'text', text: marker + marker }]);
      } else {
        top().children.push({ type: kind, children: frame.children });
      }
    } else if (canOpen) {
      flush();
      stack.push({ kind, marker, children: [] });
    } else {
      pending += marker;
    }
  }
  flush();
  while (stack.length > 1) popLiteral();
  return root.children;
}

/** If `line` (already trimmed) is a list item, returns its kind and content. */
function listItem(line: string): { ordered: boolean; content: string } | null {
  if ((line.startsWith('- ') || line.startsWith('* ')) && line.length > 2) {
    return { ordered: false, content: line.slice(2).trim() };
  }
  let digits = 0;
  while (digits < line.length && digits < 9 && line.charCodeAt(digits) >= 48 && line.charCodeAt(digits) <= 57) digits += 1;
  if (digits > 0 && line[digits] === '.' && line[digits + 1] === ' ' && line.length > digits + 2) {
    return { ordered: true, content: line.slice(digits + 2).trim() };
  }
  return null;
}

/**
 * Parses text typed by the person into the safe-subset tree. Never throws, never returns HTML, and treats every character
 * that is not one of the recognized patterns as literal text.
 */
export function parseSafeText(input: string): RichText {
  const lines = input.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ({ type: 'paragraph'; children: MutableInline[] } | { type: 'list'; ordered: boolean; items: MutableInline[][] })[] = [];
  let paragraph: string[] = [];
  let list: { type: 'list'; ordered: boolean; items: MutableInline[][] } | undefined;

  const flushParagraph = (): void => {
    if (paragraph.length === 0) return;
    const children: MutableInline[] = [];
    paragraph.forEach((text, index) => {
      if (index > 0) children.push({ type: 'break' });
      appendNodes(children, parseInline(text));
    });
    blocks.push({ type: 'paragraph', children });
    paragraph = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '') {
      flushParagraph();
      list = undefined;
      continue;
    }
    const item = listItem(line);
    if (item === null) {
      list = undefined;
      paragraph.push(line);
      continue;
    }
    flushParagraph();
    if (list?.ordered !== item.ordered) {
      list = { type: 'list', ordered: item.ordered, items: [] };
      blocks.push(list);
    }
    list.items.push(parseInline(item.content));
  }
  flushParagraph();
  return blocks;
}

/** The visible text of a tree with no formatting, for search and plain exports. Items and paragraphs end with a newline. */
export function richTextToPlain(tree: RichText): string {
  const inline = (nodes: readonly InlineNode[]): string =>
    nodes
      .map((n) => (n.type === 'text' ? n.text : n.type === 'break' ? '\n' : inline(n.children)))
      .join('');
  return tree
    .map((b) => (b.type === 'paragraph' ? inline(b.children) + '\n' : b.items.map((i) => inline(i) + '\n').join('')))
    .join('');
}
