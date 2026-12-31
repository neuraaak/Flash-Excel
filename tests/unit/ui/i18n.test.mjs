import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

import { LANGUAGES, matchLocale } from '../../../src/flash_excel/ui/web/js/i18n/languages.js';

const JS = new URL('../../../src/flash_excel/ui/web/js/', import.meta.url);

// What the import map of index.html does in the page.
registerHooks({
  resolve: (name, context, next) =>
    next(name === 'vue' ? new URL('vendor/vue.esm-browser.prod.js', JS).href : name, context),
});
// The page reads its files from disk with XMLHttpRequest.
globalThis.XMLHttpRequest = class {
  open(_method, url) {
    this.url = url;
  }
  send() {
    this.response = JSON.parse(readFileSync(new URL(this.url), 'utf8'));
    queueMicrotask(() => this.onload());
  }
};
const { i18n, setLocale } = await import(new URL('i18n/index.js', JS));
const { t } = i18n.global;
globalThis.document = { documentElement: {} }; // after Vue, which would use it
for (const { code } of LANGUAGES) await setLocale(code);

function keysOf(messages, prefix = '') {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [prefix + key] : keysOf(value, `${prefix}${key}.`),
  );
}

test('a language tag picks the closest offered language', () => {
  assert.equal(matchLocale('fr'), 'fr');
  assert.equal(matchLocale('fr-CA'), 'fr');
  assert.equal(matchLocale('FR'), 'fr');
  for (const unknown of ['de', '', null, undefined]) assert.equal(matchLocale(unknown), 'en');
});

test('switching language changes the texts and the language of the page', async () => {
  await setLocale('en');
  assert.equal(t('nav.settings'), 'Settings');
  await setLocale('fr-CA');
  assert.equal(t('nav.settings'), 'Paramètres');
  assert.equal(document.documentElement.lang, 'fr');
});

test('plurals follow the rules of the language', () => {
  const files = [0, 1, 2].map((count) =>
    ['en', 'fr'].map((locale) => t('proc.n_files', { count }, { locale })),
  );
  assert.deepEqual(files, [
    ['0 files', '0 fichier'],
    ['1 file', '1 fichier'],
    ['2 files', '2 fichiers'],
  ]);
});

test('every message can be displayed in every language', () => {
  for (const { code } of LANGUAGES) {
    for (const key of keysOf(i18n.global.getLocaleMessage(code))) {
      const text = t(key, { count: 2 }, { locale: code });
      assert.ok(text && text !== key, `${code}: ${key}`);
    }
  }
});

test('a missing translation falls back to English', () => {
  i18n.global.mergeLocaleMessage('en', { only: { english: 'Only in English' } });
  assert.equal(t('only.english', {}, { locale: 'fr' }), 'Only in English');
});
