import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import Processing from '../../../src/flash_excel/ui/web/js/pages/Processing.js';
import { installMemoryStorage } from './memory-storage.mjs';

beforeEach(() => {
  installMemoryStorage();
});

function page() {
  const instance = {
    ...Processing.data(),
    totalSteps: 4,
    autoScroll: false,
    runState: 'running',
    fileStates: [
      { status: 'pending', progress: 0 },
      { status: 'pending', progress: 0 },
    ],
    $t: (key, params) => `${key} ${JSON.stringify(params ?? {})}`,
  };
  for (const [name, method] of Object.entries(Processing.methods))
    instance[name] = method.bind(instance);
  return instance;
}

test('step progress belongs to the event file', () => {
  const instance = page();
  instance.onFlashEvent('step', {
    file_index: 1,
    step_index: 1,
    step_name: 'drop_columns',
    rows_in: 10,
    rows_out: 10,
  });
  assert.deepEqual(instance.fileStates, [
    { status: 'pending', progress: 0 },
    { status: 'running', progress: 50 },
  ]);
  assert.equal(instance.logs[0].level, 'step');
});

test('a completed file adds its row count and finishes its progress', () => {
  const instance = page();
  instance.stats.rows_out = 7;
  instance.onFlashEvent('done', {
    file_index: 1,
    rows_out: 10,
    elapsed_s: 1,
    output_path: 'output.csv',
  });
  assert.equal(instance.stats.rows_out, 17);
  assert.deepEqual(instance.fileStates[1], { status: 'done', progress: 100 });
  assert.equal(instance.fileStates[0].status, 'pending');
});

test('batch completion skips unfinished files and preserves an explicit stop', () => {
  const instance = page();
  instance.fileStates[0] = { status: 'done', progress: 100 };
  instance.onFlashEvent('batch_done', { succeeded: 1, total: 2, elapsed_s: 3 });
  assert.equal(instance.runState, 'error');
  assert.equal(instance.fileStates[0].status, 'done');
  assert.equal(instance.fileStates[1].status, 'skipped');
  assert.equal(instance.stats.elapsed_s, 3);
  instance.runState = 'stopped';
  instance.onFlashEvent('batch_done', { succeeded: 2, total: 2, elapsed_s: 4 });
  assert.equal(instance.runState, 'stopped');
});

test('a successful batch finishes the run', () => {
  const instance = page();
  instance.onFlashEvent('batch_done', { succeeded: 2, total: 2, elapsed_s: 3 });
  assert.equal(instance.runState, 'done');
});

for (const [mode, fatal, expected] of [
  ['skip', false, 'skipped'],
  ['ignore', false, 'skipped'],
  ['stop', false, 'error'],
  ['skip', true, 'error'],
]) {
  test(`file error: mode=${mode}, fatal=${fatal}`, () => {
    const instance = page();
    instance.outputConfig.error_mode = mode;
    instance.onFlashEvent('error', { file_index: 1, message: 'Invalid column', fatal });
    assert.equal(instance.stats.errors, 1);
    assert.equal(instance.fileStates[1].status, expected);
    assert.equal(instance.fileStates[0].status, 'pending');
    assert.equal(instance.logs[0].message, 'Invalid column');
  });
}

test('dropped files are ignored during a run and accepted when idle', () => {
  const instance = page();
  const files = [{ path: 'input.csv' }];
  instance.onFlashEvent('files_dropped', { files });
  assert.deepEqual(instance.files, []);
  instance.runState = 'idle';
  instance.onFlashEvent('files_dropped', { files });
  assert.deepEqual(instance.files, files);
  assert.deepEqual(instance.fileStates, [{ status: 'pending', progress: 0 }]);
});

test('log events count warnings and support translated or raw messages', () => {
  const instance = page();
  instance.onFlashEvent('log', { level: 'warn', message: 'Raw warning' });
  instance.onFlashEvent('log', { level: 'info', key: 'log.run_stopped', params: { count: 2 } });
  assert.equal(instance.stats.warnings, 1);
  assert.equal(instance.logs[0].message, 'Raw warning');
  assert.match(instance.logs[1].message, /log\.run_stopped.*2/);
});

test('events without a matching file still update batch statistics', () => {
  const instance = page();
  instance.onFlashEvent('error', { file_index: 99, message: 'Batch failure', fatal: true });
  assert.equal(instance.stats.errors, 1);
  assert.ok(instance.fileStates.every((file) => file.status === 'pending'));
});

test('removing a file drops its run state with it, except during a run', () => {
  const instance = page();
  instance.files = [{ path: 'a.csv' }, { path: 'b.csv' }];
  instance.fileStates = [
    { status: 'done', progress: 100 },
    { status: 'pending', progress: 0 },
  ];
  instance.removeFile(0);
  assert.equal(instance.files.length, 2);
  instance.runState = 'idle';
  instance.removeFile(0);
  assert.deepEqual(instance.files, [{ path: 'b.csv' }]);
  assert.deepEqual(instance.fileStates, [{ status: 'pending', progress: 0 }]);
});

test('the run state reaches the footer status', () => {
  const instance = page();
  instance.runStatus = { state: 'idle', startedAt: null, elapsed: 3 };
  Processing.watch.runState.call(instance, 'running');
  assert.equal(instance.runStatus.state, 'running');
  assert.equal(instance.runStatus.elapsed, null);
  assert.ok(instance.runStatus.startedAt > 0);
  Processing.watch['stats.elapsed_s'].call(instance, 1.5);
  Processing.watch.runState.call(instance, 'done');
  assert.deepEqual([instance.runStatus.state, instance.runStatus.elapsed], ['done', 1.5]);
});

test('a drop never marks a queue row as running', () => {
  const instance = page();
  instance.runState = 'idle';
  instance.onFlashEvent('files_dropped', {
    file_index: 0,
    files: [
      { path: 'a.csv', columns: [] },
      { path: 'b.csv', columns: [] },
    ],
  });
  instance.onFlashEvent('file_schema', { file_index: 0, file: { path: 'a.csv', columns: ['x'] } });
  assert.deepEqual(
    instance.fileStates.map((f) => f.status),
    ['pending', 'pending'],
  );
});

test('the schema read after a drop fills in its own row', () => {
  const instance = page();
  instance.runState = 'idle';
  instance.onFlashEvent('files_dropped', {
    files: [
      { path: 'a.csv', columns: [] },
      { path: 'b.csv', columns: [] },
    ],
  });
  instance.onFlashEvent('file_schema', { file: { path: 'b.csv', columns: ['x', 'y'] } });
  assert.deepEqual(
    instance.files.map((f) => f.columns),
    [[], ['x', 'y']],
  );
});

test('a dropped file found unreadable leaves the queue', () => {
  const instance = page();
  instance.runState = 'idle';
  instance.onFlashEvent('files_dropped', { files: [{ path: 'bad.xlsx' }, { path: 'b.csv' }] });
  instance.onFlashEvent('file_rejected', { path: 'bad.xlsx' });
  assert.deepEqual(
    instance.files.map((f) => f.path),
    ['b.csv'],
  );
  assert.equal(instance.fileStates.length, 1);
});

test('drops add to the list instead of replacing it', () => {
  const instance = page();
  instance.runState = 'idle';
  instance.onFlashEvent('files_dropped', { files: [{ path: 'C:\\A\\one.xlsx', columns: [] }] });
  instance.onFlashEvent('files_dropped', {
    files: [
      { path: 'C:\\B\\two.csv', columns: [] },
      { path: 'c:\\a\\ONE.xlsx', columns: [] },
    ],
  });
  assert.deepEqual(
    instance.files.map((f) => f.path),
    ['C:\\A\\one.xlsx', 'C:\\B\\two.csv'],
  );
  assert.equal(instance.fileStates.length, 2);
  assert.match(instance.addNote, /proc\.files_added.*1.*proc\.files_already_listed.*1/);
  assert.equal(instance.schemaPending, 'C:\\B\\two.csv');
  instance.onFlashEvent('file_schema', { file: { path: 'C:\\B\\two.csv', columns: ['x'] } });
  assert.equal(instance.schemaPending, null);
  clearTimeout(instance.addNoteTimer);
});
