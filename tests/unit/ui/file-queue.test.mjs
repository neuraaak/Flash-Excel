import test from 'node:test';
import assert from 'node:assert/strict';

import { mergeFiles } from '../../../src/flash_excel/ui/web/js/file-queue.js';

const a = { path: 'C:\\A\\one.xlsx' };
const b = { path: 'C:\\B\\two.csv' };

test('files from another folder are added after the current ones', () => {
  const { files, added, dupes } = mergeFiles([a], [b]);
  assert.deepEqual(files, [a, b]);
  assert.deepEqual(added, [b]);
  assert.equal(dupes, 0);
});

test('a file already listed is skipped, whatever its case', () => {
  const { files, added, dupes } = mergeFiles([a], [{ path: 'c:\\a\\ONE.xlsx' }, b]);
  assert.deepEqual(files, [a, b]);
  assert.deepEqual(added, [b]);
  assert.equal(dupes, 1);
});

test('the same file twice in one selection is added once', () => {
  const { files, dupes } = mergeFiles([], [b, { ...b }]);
  assert.equal(files.length, 1);
  assert.equal(dupes, 1);
});

test('the current list is not modified', () => {
  const current = [a];
  mergeFiles(current, [b]);
  assert.deepEqual(current, [a]);
});
