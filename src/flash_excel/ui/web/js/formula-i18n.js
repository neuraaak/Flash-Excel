// Function names of the computed-column formulas, in both languages.
//
// Presets store the French (canonical) names, after the French version of
// Excel; the engine accepts the English ones too. The editor shows a formula
// in the interface language and stores it back in French, the way Excel shows
// =SI() or =IF() for the same workbook. Mirrors FUNCTION_NAMES in
// core/steps/computed.py: a parity test keeps the two in step.

export const FUNCTIONS = [
  { name: 'CONCATENER', en: 'CONCAT', cat: 'text', args: 'col1, col2, …' },
  { name: 'MAJUSCULE', en: 'UPPER', cat: 'text', args: 'col' },
  { name: 'MINUSCULE', en: 'LOWER', cat: 'text', args: 'col' },
  { name: 'GAUCHE', en: 'LEFT', cat: 'text', args: 'col, n' },
  { name: 'DROITE', en: 'RIGHT', cat: 'text', args: 'col, n' },
  { name: 'NBCAR', en: 'LEN', cat: 'text', args: 'col' },
  { name: 'SUPPRESPACE', en: 'TRIM', cat: 'text', args: 'col' },
  { name: 'ARRONDI', en: 'ROUND', cat: 'math', args: 'col, n' },
  { name: 'ABS', en: 'ABS', cat: 'math', args: 'col' },
  { name: 'MULTIPLIER', en: 'MULTIPLY', cat: 'math', args: 'col, n' },
  { name: 'AJOUTER', en: 'ADD', cat: 'math', args: 'col1, col2' },
  { name: 'ANNEE', en: 'YEAR', cat: 'date', args: 'col' },
  { name: 'MOIS', en: 'MONTH', cat: 'date', args: 'col' },
  { name: 'JOUR', en: 'DAY', cat: 'date', args: 'col' },
  { name: 'AUJOURD_HUI', en: 'TODAY', cat: 'date', args: '', label: "AUJOURD'HUI" },
  { name: 'SI', en: 'IF', cat: 'logic', args: 'cond, then, else', argsFr: 'cond, alors, sinon' },
];

const TO_FR = new Map(FUNCTIONS.map(f => [f.en, f.name]));
const TO_EN = new Map(FUNCTIONS.map(f => [f.name, f.en]));

/** The function's name as typed in the given locale. */
export function fnName(fn, locale) {
  return locale === 'fr' ? fn.name : fn.en;
}

/** The name shown on a chip: AUJOURD'HUI reads better than AUJOURD_HUI. */
export function fnLabel(fn, locale) {
  return locale === 'fr' ? (fn.label || fn.name) : fn.en;
}

/** The call signature shown as a hint, e.g. "LEFT(col, n)". */
export function fnHint(fn, locale) {
  const args = locale === 'fr' ? (fn.argsFr || fn.args) : fn.args;
  return `${fnName(fn, locale)}(${args})`;
}

// Each scanner reads one token starting at `i` and returns the index after it.
function skipQuoted(expr, i) {
  const quote = expr[i];
  let j = i + 1;
  while (j < expr.length && expr[j] !== quote) j += expr[j] === '\\' ? 2 : 1;
  return j + 1;
}

function skipBracketed(expr, i) {
  const end = expr.indexOf(']', i);
  return end === -1 ? expr.length : end + 1;
}

function skipWhile(expr, i, pattern) {
  let j = i;
  while (j < expr.length && pattern.test(expr[j])) j++;
  return j;
}

/** True when the name ending at `end` is called: an opening parenthesis follows. */
function isCall(expr, end) {
  return expr[skipWhile(expr, end, /\s/)] === '(';
}

/**
 * Rewrite the function names of a formula into one language.
 *
 * Only a name followed by "(" is a function: a column called YEAR or LEFT is
 * left as it is. Text between quotes, [bracketed column names] and attribute
 * names (after a dot) are never touched.
 *
 * @param {string} expression
 * @param {'fr'|'en'} locale  Target language.
 * @returns {string}
 */
export function localizeFormula(expression, locale) {
  if (!expression) return expression ?? '';
  const table = locale === 'fr' ? TO_FR : TO_EN;
  let out = '';
  let i = 0;
  while (i < expression.length) {
    const ch = expression[i];
    let next;
    if (ch === '"' || ch === "'") next = skipQuoted(expression, i);
    else if (ch === '[') next = skipBracketed(expression, i);
    // A number such as 1e5 must not be read as the start of a name.
    else if (/\d/.test(ch)) next = skipWhile(expression, i, /[\w.]/);
    else if (/[A-Za-z_]/.test(ch)) {
      next = skipWhile(expression, i, /\w/);
      const word = expression.slice(i, next);
      if (table.has(word) && isCall(expression, next) && !/\.\s*$/.test(out)) {
        out += table.get(word);
        i = next;
        continue;
      }
    } else next = i + 1;
    out += expression.slice(i, next);
    i = next;
  }
  return out;
}

/** The stored form of a formula: French names, whatever was typed. */
export function canonicalFormula(expression) {
  return localizeFormula(expression, 'fr');
}
