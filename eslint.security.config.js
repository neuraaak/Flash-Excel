// Security rules, run by `pnpm run security`: the JavaScript counterpart of
// Bandit. They are apart from eslint.config.js so that CI reports them in its
// security job, as it does for Python.
const nounsanitized = require('eslint-plugin-no-unsanitized');

module.exports = [
  nounsanitized.configs.recommended,
  {
    // Suppressions written for the rules of eslint.config.js.
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
    },
  },
  {
    // The templates are strings, which no plugin reads. File, column and
    // preset names come from the user's files: v-html would run their markup.
    files: ['src/flash_excel/ui/web/js/**/*.js'],
    // Renders the vendored icon set only.
    ignores: ['src/flash_excel/ui/web/js/components/LucideIcon.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TemplateElement[value.raw=/v-html/]',
          message: 'v-html renders raw HTML: use {{ }} instead.',
        },
      ],
    },
  },
  { ignores: ['**/vendor/', 'node_modules/'] },
];
