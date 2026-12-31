// Languages of the interface. `code` is a BCP 47 tag and names the file in
// locales/; `label` is the language's own name, never translated. To add a
// language: one line here and its locales/<code>.json.
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
];

/** The source language, and the fallback for a missing translation. */
export const DEFAULT_LOCALE = 'en';

/** The offered language closest to a BCP 47 tag: `fr-CA` gives `fr`. */
export function matchLocale(tag) {
  const wanted = String(tag ?? '').toLowerCase();
  const find = (code) => LANGUAGES.find((language) => language.code.toLowerCase() === code);
  return (find(wanted) ?? find(wanted.split('-')[0]))?.code ?? DEFAULT_LOCALE;
}

/** Rule for the "singular | plural" messages: in French, 0 is singular. */
export function pluralRule(locale) {
  const rules = new Intl.PluralRules(locale);
  return (count, forms) => (rules.select(count) === 'one' ? 0 : forms - 1);
}
