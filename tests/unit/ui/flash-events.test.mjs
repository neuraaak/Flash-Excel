import test from 'node:test';
import assert from 'node:assert/strict';

import { onFlashEvent } from '../../../src/flash_excel/ui/web/js/flash-events.js';

test('every subscribed page receives the events pushed by Python', () => {
  const presets = [];
  const processing = [];
  const stopPresets = onFlashEvent((type, data) => presets.push([type, data]));
  const stopProcessing = onFlashEvent((type, data) => processing.push([type, data]));
  globalThis.flashEvent('file_schema', { file: { path: 'a.csv' } });
  assert.deepEqual(presets, [['file_schema', { file: { path: 'a.csv' } }]]);
  assert.deepEqual(processing, presets);
  stopPresets();
  stopProcessing();
});

test('an unsubscribed page stops receiving events', () => {
  const seen = [];
  const stop = onFlashEvent((type) => seen.push(type));
  stop();
  globalThis.flashEvent('log', {});
  assert.deepEqual(seen, []);
});

test('a failing listener does not keep the event from the others', (t) => {
  t.mock.method(console, 'error', () => {});
  const seen = [];
  const stopBad = onFlashEvent(() => {
    throw new Error('boom');
  });
  const stopGood = onFlashEvent((type) => seen.push(type));
  globalThis.flashEvent('done', {});
  assert.deepEqual(seen, ['done']);
  stopBad();
  stopGood();
});

test('the Presets page still gets the dropped file once Processing is mounted', async () => {
  const { default: Presets } = await import('../../../src/flash_excel/ui/web/js/pages/Presets.js');
  const accepted = [];
  const presets = { acceptFile: (file) => accepted.push(file) };
  Presets.mounted.call(presets);
  // Processing mounts after Presets, as in index.html.
  const stopProcessing = onFlashEvent(() => {});
  globalThis.flashEvent('file_schema', { file: { path: 'a.csv', columns: ['x'] } });
  assert.deepEqual(accepted, [{ path: 'a.csv', columns: ['x'] }]);
  Presets.beforeUnmount.call(presets);
  stopProcessing();
});
