const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2022, sourceType: 'module' },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always'],
      // `debug` is allowed: it is how the UI traces itself in the pywebview
      // devtools. Plain `console.log` stays a warning.
      'no-console': ['warn', { allow: ['warn', 'error', 'info', 'debug'] }],
      'prefer-arrow-callback': 'error',
      // Left off on purpose: the existing concatenations are readable, and
      // --fix rewrites them into templates with stray padding.
      'prefer-template': 'off',
      'object-shorthand': ['error', 'always'],
    },
  },
  {
    files: ['src/flash_excel/ui/web/js/**/*.js'],
    languageOptions: {
      // `pywebview` is injected into the page by pywebview, not by the browser.
      globals: { ...globals.browser, pywebview: 'readonly' },
    },
  },
  {
    files: ['docs/javascripts/**/*.js'],
    languageOptions: {
      // Loaded as classic scripts: `document$` is the page stream of Zensical,
      // `Tablesort` the vendored library.
      sourceType: 'script',
      globals: { ...globals.browser, document$: 'readonly', Tablesort: 'readonly' },
    },
  },
  {
    files: ['tests/**/*.mjs'],
    // `document` is a stand-in the tests install.
    languageOptions: { globals: { ...globals.node, document: 'readonly' } },
  },
  {
    // The ESLint configurations themselves.
    files: ['*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    // Vendored third-party bundles (Vue, Tailwind, Lucide, tablesort): not
    // ours to lint. The other folders hold generated files.
    ignores: ['**/vendor/', '.venv/', 'site/', '.zensical-i18n/', 'build/', 'dist/', 'htmlcov/'],
  },
];
