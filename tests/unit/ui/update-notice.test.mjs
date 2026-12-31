import test from 'node:test';
import assert from 'node:assert/strict';

import { updateNotice } from '../../../src/flash_excel/ui/web/js/update-notice.js';

const NONE = { available: false, version: null, error: null };
const DOWN = { available: false, version: null, error: 'timeout' };
const LATEST = { newer: false, version: '1.6.1', url: 'u', error: null };
const NEWER = { newer: true, version: '1.7.0', url: 'https://github.com/r/v1.7.0', error: null };
const OFFLINE = { newer: false, version: null, url: null, error: 'offline' };

test('server reachable with a new version: it can be installed', () => {
  assert.deepEqual(updateNotice({ available: true, version: '1.7.0', error: null }, null), {
    kind: 'apply',
    version: '1.7.0',
  });
});

test('server reachable and up to date: nothing to say', () => {
  assert.equal(updateNotice(NONE, null), null);
});

test('server down with a newer release: both the failure and the installer', () => {
  assert.deepEqual(updateNotice(DOWN, NEWER), {
    kind: 'unreachable',
    reason: 'timeout',
    installer: { version: '1.7.0', url: NEWER.url },
  });
});

test('server down without a newer release known: only the failure', () => {
  for (const release of [LATEST, OFFLINE, null]) {
    assert.deepEqual(updateNotice(DOWN, release), {
      kind: 'unreachable',
      reason: 'timeout',
      installer: null,
    });
  }
});

test('a failed installation is not reported as an unreachable server', () => {
  const notice = updateNotice({ ...DOWN, failed: true }, NEWER);
  assert.equal(notice.kind, 'failed');
  assert.equal(notice.installer.version, '1.7.0');
});
