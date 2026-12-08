import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

// The same presentation policy must reach TypeScript and the browser's .mjs
// source. A hand-written `remaining < threshold` is a COPY of the rule: one
// such copy already made evergreen-check pass at the exact ledger the engine
// alarmed. Type-aware rules below remain limited to tsconfig.eslint.json files.
const POLICY_RESTRICTIONS = [
  {
    selector: 'ExportDefaultDeclaration',
    message: 'No default exports (docs/CONVENTIONS.md). Use a named export.',
  },
  {
    selector:
      'BinaryExpression[operator=/^[<>]=?$/] > :matches(Identifier, MemberExpression)[name=/remaining|threshold/i]',
    message:
      'Call needsAction()/hasExpired() from @evergreen-stellar/core — never hand-write a TTL threshold or expiry comparison (docs/CONVENTIONS.md § One home for a policy).',
  },
  {
    selector:
      'BinaryExpression[operator=/^[<>]=?$/] > MemberExpression[property.name=/remaining|[Tt]hreshold|Below$/]',
    message:
      'Call needsAction()/hasExpired() from @evergreen-stellar/core — never hand-write a TTL threshold or expiry comparison (docs/CONVENTIONS.md § One home for a policy).',
  },
];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/target/**',
      '**/*.tsbuildinfo',
      // Build output, not source. `apps/web/build.mjs` writes the dashboard
      // here and Cloudflare Pages publishes it, so the files are committed —
      // but they are minified bundles, and linting one reports 132 problems
      // about code nobody wrote. Their sources under `apps/web/src/` are linted.
      // Build output, gitignored since PH2-BL-08 (Pages builds it).
      'apps/dashboard/public/**',
      // `wrangler pages dev` writes a local worker bundle here. It is not source.
      '.wrangler/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    // Type-aware linting for our own TypeScript only. Config files and scripts
    // are deliberately excluded — they aren't part of any package's program.
    files: [
      'packages/*/src/**/*.ts',
      'packages/*/test/**/*.ts',
      'apps/*/**/*.ts',
      'functions/**/*.ts',
      '*.config.ts',
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.eslint.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // The rules docs/CONVENTIONS.md § TypeScript actually promises.
      'no-restricted-syntax': ['error', ...POLICY_RESTRICTIONS],
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },

  {
    // The dashboard's rendered pages are .mjs. They need the same policy rule,
    // but not TypeScript's project-aware rules (these files are not in its TS program).
    files: ['apps/*/**/*.mjs', 'apps/*/**/*.js'],
    rules: { 'no-restricted-syntax': ['error', ...POLICY_RESTRICTIONS] },
  },

  {
    // `ttl.ts` IS the one home. The predicates have to write the comparison
    // somewhere, and this is the somewhere — which is the whole point of the
    // rule above: exactly one file may, and every other module must call it.
    files: ['packages/core/src/ttl.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ExportDefaultDeclaration',
          message: 'No default exports (docs/CONVENTIONS.md). Use a named export.',
        },
      ],
    },
  },

  {
    // Vite/Vitest configs are the one place a default export is required.
    files: ['*.config.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },

  prettier,
);
