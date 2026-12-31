import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// The application ships copies of these libraries. package.json declares the
// same versions, so that `pnpm audit` and Dependabot cover them: this test
// keeps the two together. Tailwind and the icons are not npm files.
const COPIES = {
  'vue.esm-browser.prod.js': 'node_modules/vue/dist/vue.esm-browser.prod.js',
  'vue-i18n.esm-browser.prod.js': 'node_modules/vue-i18n/dist/vue-i18n.esm-browser.prod.js',
};

const ROOT = new URL('../../../', import.meta.url);
// Git may check the files out with CRLF on Windows.
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8').replaceAll('\r\n', '\n');

for (const [name, source] of Object.entries(COPIES)) {
  test(`the vendored ${name} is the version of package.json`, () => {
    const copy = `src/flash_excel/ui/web/js/vendor/${name}`;
    assert.ok(read(copy) === read(source), `outdated: copy ${source} to ${copy}`);
  });
}
