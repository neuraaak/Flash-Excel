import test from 'node:test';
import assert from 'node:assert/strict';

import { updateNotice } from '../../../src/flash_excel/ui/web/js/update-notice.js';

const NONE = { available: false, version: null, error: null };
const DOWN = { available: false, version: null, error: 'timeout' };
const LATEST = { newer: false, version: '1.6.1', url: 'u', error: null };
const NEWER = { newer: true, version: '1.7.0', url: 'https://github.com/r/v1.7.0', error: null };
const OFFLINE = { newer: false, version: null, url: null, error: 'offline' };

test('an installable update wins over the release page', () => {
  assert.deepEqual(updateNotice({ available: true, version: '1.7.0', error: null }, NEWER), { kind: 'apply', version: '1.7.0' });
});

test('a newer release is shown when eztuf has nothing to install', () => {
  assert.deepEqual(updateNotice(NONE, NEWER), { kind: 'release', version: '1.7.0', url: NEWER.url, reason: null });
});

test('a newer release says why when the update server is down', () => {
  assert.equal(updateNotice(DOWN, NEWER).reason, 'timeout');
});

test('server down but up to date on GitHub: nothing to say', () => {
  assert.equal(updateNotice(DOWN, LATEST), null);
});

test('both checks failing reports the update server as unreachable', () => {
  assert.deepEqual(updateNotice(DOWN, OFFLINE), { kind: 'unreachable', reason: 'timeout' });
  assert.deepEqual(updateNotice(DOWN, null), { kind: 'unreachable', reason: 'timeout' });
});

test('up to date everywhere, or only GitHub offline: nothing to say', () => {
  assert.equal(updateNotice(NONE, LATEST), null);
  assert.equal(updateNotice(NONE, OFFLINE), null);
  assert.equal(updateNotice(null, null), null);
});
