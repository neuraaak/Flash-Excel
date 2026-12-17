import assert from 'node:assert/strict';
import test from 'node:test';
import { logSegments } from '../../../src/flash_excel/ui/web/js/log-format.js';

test('a step line dims its row counts', () => {
  assert.deepEqual(logSegments('Rename columns ✓ (100 → 90 rows)'), [
    { text: 'Rename columns ✓', cls: '' },
    { text: ' (100 → 90 rows)', cls: 'dim' },
  ]);
});

test('a done line highlights the output path', () => {
  assert.deepEqual(logSegments('Done in 0.42s → C:\\out\\a.xlsx'), [
    { text: 'Done in 0.42s → ', cls: '' },
    { text: 'C:\\out\\a.xlsx', cls: 'hl' },
  ]);
});

test('quoted names are highlighted and plain text is kept whole', () => {
  assert.deepEqual(logSegments("Preset 'Test' — 3 step(s)"), [
    { text: 'Preset ', cls: '' },
    { text: "'Test'", cls: 'hl' },
    { text: ' — 3 step(s)', cls: '' },
  ]);
  assert.deepEqual(logSegments('Console cleared.'), [{ text: 'Console cleared.', cls: '' }]);
  assert.deepEqual(logSegments(undefined), []);
});
