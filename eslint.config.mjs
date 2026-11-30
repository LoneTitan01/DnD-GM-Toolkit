import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Rules from contracts/ui.md: every page uses packages/ui, and only packages/ui may import React Aria or
// define colours, type sizes and spacing. CSS files are checked by tools/check-css-tokens.mjs.

const reactAriaGroup = [
  'react-aria',
  'react-aria/*',
  'react-aria-components',
  'react-aria-components/*',
  '@react-aria/*',
  'react-stately',
  'react-stately/*',
  '@react-stately/*',
];

const camel = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const styleProperties = {
  colour: [
    'color',
    'background',
    'background-color',
    'background-image',
    'border',
    'border-color',
    'border-top',
    'border-right',
    'border-bottom',
    'border-left',
    'border-top-color',
    'border-right-color',
    'border-bottom-color',
    'border-left-color',
    'outline',
    'outline-color',
    'fill',
    'stroke',
    'box-shadow',
    'text-shadow',
    'caret-color',
    'accent-color',
    'text-decoration-color',
  ],
  'type size': ['font-size', 'font'],
  spacing: [
    'margin',
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'margin-block',
    'margin-inline',
    'padding',
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
    'padding-block',
    'padding-inline',
    'gap',
    'row-gap',
    'column-gap',
  ],
};

// A style value is allowed only when it is a design token (var(--...)) or a harmless keyword or zero.
const allowedValue = ':not([value.type="Literal"][value.value=/^(var\\(--.*|auto|inherit|initial|unset|none|transparent|currentColor|0)$/]):not([value.value=0])';
const insideInlineStyle = ':matches(JSXAttribute[name.name="style"], Property[key.name="style"])';

const styleSelectors = Object.entries(styleProperties).flatMap(([kind, names]) => {
  const keys = names.map((n) => `${camel(n)}|${n}`).join('|');
  const message = `Raw ${kind} in an inline style. Use a design token (var(--...)) from packages/ui instead.`;
  return [
    {
      selector: `${insideInlineStyle} Property[key.name=/^(${keys})$/]${allowedValue}`,
      message,
    },
    {
      selector: `${insideInlineStyle} Property[key.value=/^(${keys})$/]${allowedValue}`,
      message,
    },
  ];
});

const noRawColourLiterals = [
  {
    selector: 'Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
    message: 'Raw hex colour. Colours are design tokens defined in packages/ui.',
  },
  {
    selector: 'Literal[value=/^(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\\(/]',
    message: 'Raw colour function. Colours are design tokens defined in packages/ui.',
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/dist-local/**',
      '**/.tsbuild/**',
      '**/coverage/**',
      '**/test-results/**',
      '**/playwright-report/**',
      'specs/**',
      '.specify/**',
      '.claude/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [tseslint.configs.recommendedTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}', 'packages/ui/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['apps/local/**/*.ts', 'apps/service/**/*.ts', 'tests/**/*.ts', 'tools/**/*.ts', '*.config.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Everything except packages/ui: no React Aria, no raw colours, type sizes or spacing.
    files: ['apps/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
    ignores: ['packages/ui/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: reactAriaGroup,
              message: 'Import React Aria only inside packages/ui. Use a @gmtk/ui component instead.',
            },
          ],
        },
      ],
      'no-restricted-syntax': ['error', ...styleSelectors, ...noRawColourLiterals],
    },
  },
);
