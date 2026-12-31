import assert from 'node:assert/strict';
import test from 'node:test';
import { createRunStatus, runStatusLabel } from '../../../src/flash_excel/ui/web/js/run-status.js';

const t = (key, params) => `${key} ${JSON.stringify(params ?? {})}`;

test('an idle run shows the idle label', () => {
  assert.equal(runStatusLabel(createRunStatus(), 0, t), 'footer.status_idle {}');
});

test('a running batch shows the time since it started', () => {
  const status = { state: 'running', startedAt: 1000, elapsed: null };
  assert.equal(runStatusLabel(status, 4250, t), 'footer.status_running {"elapsed":"3.3"}');
});

test('a finished batch shows the elapsed time it reported', () => {
  assert.equal(
    runStatusLabel({ state: 'done', startedAt: 0, elapsed: 4.1 }, 0, t),
    'footer.status_done {"elapsed":4.1}',
  );
  assert.equal(
    runStatusLabel({ state: 'error', startedAt: 0, elapsed: null }, 0, t),
    'footer.status_error {"elapsed":"—"}',
  );
  assert.equal(
    runStatusLabel({ state: 'stopped', startedAt: 0, elapsed: 2 }, 0, t),
    'footer.status_stopped {}',
  );
});
