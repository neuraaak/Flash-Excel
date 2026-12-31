// vue-i18n instance of the application. Components use $t() and $i18n, which
// it installs on every one of them; other modules receive a `t` function.
import { createI18n } from '../vendor/vue-i18n.esm-browser.prod.js';
import { DEFAULT_LOCALE, LANGUAGES, matchLocale, pluralRule } from './languages.js';

export const i18n = createI18n({
  legacy: false,
  locale: DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  pluralRules: Object.fromEntries(LANGUAGES.map(({ code }) => [code, pluralRule(code)])),
});

// XMLHttpRequest, because the page is opened from disk: fetch() refuses file://
// and JSON modules need a more recent WebView2 than the rest of the interface.
function readJson(url) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('GET', url);
    request.responseType = 'json';
    request.onload = () =>
      request.response ? resolve(request.response) : reject(new Error(`invalid JSON: ${url}`));
    request.onerror = () => reject(new Error(`cannot read ${url}`));
    request.send();
  });
}

// Not `availableLocales`: vue-i18n lists the initial locale before its messages.
const loaded = new Set();

async function loadMessages(locale) {
  if (loaded.has(locale)) return;
  i18n.global.setLocaleMessage(
    locale,
    await readJson(new URL(`./locales/${locale}.json`, import.meta.url)),
  );
  loaded.add(locale);
}

/** Show the interface in the offered language closest to a BCP 47 tag. */
export async function setLocale(tag) {
  const locale = matchLocale(tag);
  await Promise.all([loadMessages(DEFAULT_LOCALE), loadMessages(locale)]);
  i18n.global.locale.value = locale;
  document.documentElement.lang = locale;
}
