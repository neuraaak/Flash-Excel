import test from 'node:test';
import assert from 'node:assert/strict';

import { outputName } from '../../../src/flash_excel/ui/web/js/output-name.js';

test('keep reuses the source extension, case included', () => {
  assert.equal(outputName('Ventes.XLSM', 'keep', '{name}_clean'), 'Ventes_clean.XLSM');
});

test('a chosen format replaces the extension', () => {
  assert.equal(outputName('ventes.xlsx', 'csv', '{name}_out'), 'ventes_out.csv');
});

test('only the last dot starts the extension', () => {
  assert.equal(outputName('ticks.2024.01.csv', 'parquet', '{name}'), 'ticks.2024.01.parquet');
});

test('a source without extension falls back to xlsx when kept', () => {
  assert.equal(outputName('export', 'keep', '{name}_clean'), 'export_clean.xlsx');
});

test('a pattern without {name} is used as it is', () => {
  assert.equal(outputName('a.csv', 'xlsx', 'result'), 'result.xlsx');
});
