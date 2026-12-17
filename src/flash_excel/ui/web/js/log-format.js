// Splits a console message into coloured segments:
//  - a trailing parenthetical, such as a step's row counts, is dimmed;
//  - what follows the last "→", such as an output path, is highlighted;
//  - 'quoted' names, such as a preset or a step, are highlighted.

const QUOTED = /'[^']+'/g;

function quotedSegments(text) {
  const segments = [];
  let last = 0;
  for (const match of text.matchAll(QUOTED)) {
    if (match.index > last) segments.push({ text: text.slice(last, match.index), cls: '' });
    segments.push({ text: match[0], cls: 'hl' });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), cls: '' });
  return segments;
}

/** @returns {{ text: string, cls: '' | 'hl' | 'dim' }[]} */
export function logSegments(message) {
  let text = String(message ?? '');
  let tail = null;
  const paren = text.match(/\s\([^()]*\)$/);
  if (paren) {
    tail = { text: paren[0], cls: 'dim' };
    text = text.slice(0, paren.index);
  }
  const segments = [];
  const arrow = text.lastIndexOf(' → ');
  if (arrow !== -1 && arrow + 3 < text.length) {
    segments.push(...quotedSegments(text.slice(0, arrow + 3)));
    segments.push({ text: text.slice(arrow + 3), cls: 'hl' });
  } else {
    segments.push(...quotedSegments(text));
  }
  if (tail) segments.push(tail);
  return segments.filter(segment => segment.text);
}
