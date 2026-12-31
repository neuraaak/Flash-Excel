import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FUNCTIONS,
  canonicalFormula,
  fnHint,
  fnLabel,
  localizeFormula,
} from '../../../src/flash_excel/ui/web/js/formula-i18n.js';

test('every function round-trips between the two languages', () => {
  for (const fn of FUNCTIONS) {
    const fr = `${fn.name}(x)`;
    const en = localizeFormula(fr, 'en');
    assert.equal(en, `${fn.en}(x)`);
    assert.equal(localizeFormula(en, 'fr'), fr);
  }
});

test('English and French names are unique', () => {
  assert.equal(new Set(FUNCTIONS.map((f) => f.name)).size, FUNCTIONS.length);
  assert.equal(new Set(FUNCTIONS.map((f) => f.en)).size, FUNCTIONS.length);
});

test('nested calls are all translated', () => {
  assert.equal(
    localizeFormula('MAJUSCULE(CONCATENER(prenom, " ", GAUCHE(nom, 1)))', 'en'),
    'UPPER(CONCAT(prenom, " ", LEFT(nom, 1)))',
  );
});

test('a column named like a function is not a call and stays as it is', () => {
  assert.equal(
    localizeFormula('CONCAT(YEAR, LEFT(LEFT, 1))', 'fr'),
    'CONCATENER(YEAR, GAUCHE(LEFT, 1))',
  );
});

test('quoted text and bracketed columns are left alone', () => {
  const src = `SI([IF (x)] > 0, "SI(a)", 'IF(b)')`;
  assert.equal(localizeFormula(src, 'en'), `IF([IF (x)] > 0, "SI(a)", 'IF(b)')`);
});

test('escaped quotes do not end a text early', () => {
  assert.equal(localizeFormula('CONCAT("a\\"IF(", b)', 'fr'), 'CONCATENER("a\\"IF(", b)');
});

test('attribute calls and col() are not renamed', () => {
  assert.equal(localizeFormula('col("SI") + x.IF(1)', 'en'), 'col("SI") + x.IF(1)');
});

test('a space before the parenthesis still marks a call', () => {
  assert.equal(localizeFormula('IF (a > 1, 1, 0)', 'fr'), 'SI (a > 1, 1, 0)');
});

test('numbers and operators pass through', () => {
  assert.equal(localizeFormula('ROUND(n * 1.5e2, 2) // 3', 'fr'), 'ARRONDI(n * 1.5e2, 2) // 3');
});

test('empty and missing formulas give an empty text', () => {
  assert.equal(localizeFormula('', 'en'), '');
  assert.equal(localizeFormula(undefined, 'en'), '');
});

test('the stored form is always French', () => {
  assert.equal(
    canonicalFormula('IF(TODAY() > d, "late", "ok")'),
    'SI(AUJOURD_HUI() > d, "late", "ok")',
  );
  assert.equal(canonicalFormula('SI(a, 1, 0)'), 'SI(a, 1, 0)');
});

test('labels and hints follow the locale', () => {
  const today = FUNCTIONS.find((f) => f.name === 'AUJOURD_HUI');
  const si = FUNCTIONS.find((f) => f.name === 'SI');
  assert.equal(fnLabel(today, 'fr'), "AUJOURD'HUI");
  assert.equal(fnLabel(today, 'en'), 'TODAY');
  assert.equal(fnHint(si, 'fr'), 'SI(cond, alors, sinon)');
  assert.equal(fnHint(si, 'en'), 'IF(cond, then, else)');
});
