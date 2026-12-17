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
  const n = expression.length;
  while (i < n) {
    const ch = expression[i];
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < n && expression[j] !== ch) j += expression[j] === '\\' ? 2 : 1;
      out += expression.slice(i, j + 1);
      i = j + 1;
    } else if (ch === '[') {
      const end = expression.indexOf(']', i);
      const stop = end === -1 ? n : end + 1;
      out += expression.slice(i, stop);
      i = stop;
    } else if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /\w/.test(expression[j])) j++;
      const word = expression.slice(i, j);
      let k = j;
      while (k < n && /\s/.test(expression[k])) k++;
      const isCall = expression[k] === '(';
      const afterDot = /\.\s*$/.test(out);
      out += isCall && !afterDot && table.has(word) ? table.get(word) : word;
      i = j;
    } else if (/\d/.test(ch)) {
      // A number such as 1e5 must not be read as the start of a name.
      let j = i + 1;
      while (j < n && /[\w.]/.test(expression[j])) j++;
      out += expression.slice(i, j);
      i = j;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

/** The stored form of a formula: French names, whatever was typed. */
export function canonicalFormula(expression) {
  return localizeFormula(expression, 'fr');
}
