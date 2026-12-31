import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createRenderer,
  h,
  nextTick,
  reactive,
} from '../../../src/flash_excel/ui/web/js/vendor/vue.esm-browser.prod.js';
import ActionSteps, {
  applyStepToColumns,
  applyStepToSchema,
} from '../../../src/flash_excel/ui/web/js/components/ActionSteps.js';
import ReorderTable from '../../../src/flash_excel/ui/web/js/components/tables/ReorderTable.js';

// Mount the component's state and watchers with Vue, without a browser DOM.
function mountState(t, component, props, event) {
  const state = reactive(props);
  const renderer = createRenderer({
    createComment: () => ({}),
    insert() {},
    remove() {},
    parentNode: () => null,
    nextSibling: () => null,
  });
  let instance;
  const stateComponent = { ...component, render: () => null };
  const app = renderer.createApp({
    render() {
      return h(stateComponent, {
        ...state,
        [event]: (value) => {
          if (event === 'onUpdate:payloads') state.payloads = value;
          else state.payload = value;
        },
        ref: (value) => {
          instance = value;
        },
      });
    },
  });
  app.config.globalProperties.$t = (key) => key;
  app.mount({});
  t.after(() => app.unmount());
  return {
    state,
    get instance() {
      return instance;
    },
  };
}

test('opening a 111-column preset completes its saved 102-column order', async (t) => {
  const columns = Array.from({ length: 111 }, (_, i) => `column_${i}`);
  const leading = columns.slice(0, 102).reverse();
  const mounted = mountState(
    t,
    ActionSteps,
    {
      columns,
      payloads: {
        select_columns: { action: 'select_columns', columns },
        reorder_columns: { action: 'reorder_columns', columns: leading },
      },
    },
    'onUpdate:payloads',
  );
  await nextTick();
  assert.equal(mounted.instance.countFor('select_columns'), 111);
  assert.equal(mounted.instance.countFor('reorder_columns'), 111);
  assert.deepEqual(mounted.state.payloads.reorder_columns.columns, [
    ...leading,
    ...columns.slice(102),
  ]);
  mounted.instance.activeAction = 'reorder_columns';
  assert.equal(mounted.instance.activeColumnCount, 111);
});

test('upstream changes preserve order, remove unavailable columns and append new ones', async (t) => {
  const mounted = mountState(
    t,
    ActionSteps,
    {
      columns: ['a', 'b', 'c', 'd'],
      payloads: {
        select_columns: { columns: ['a', 'b', 'c'] },
        reorder_columns: { action: 'reorder_columns', columns: ['c', 'a', 'b'] },
      },
    },
    'onUpdate:payloads',
  );
  mounted.state.payloads.select_columns.columns = ['a', 'b', 'd'];
  await nextTick();
  assert.deepEqual(mounted.state.payloads.reorder_columns.columns, ['a', 'b', 'd']);
  mounted.state.payloads.add_computed_column = { items: [{ target: 'computed' }] };
  mounted.state.payloads.drop_columns = { columns: ['a'] };
  await nextTick();
  assert.deepEqual(mounted.state.payloads.reorder_columns.columns, ['b', 'd', 'computed']);
  assert.equal(mounted.instance.countFor('reorder_columns'), 3);
  mounted.state.payloads.add_computed_column = undefined;
  mounted.state.payloads.drop_columns.columns = ['a', 'b', 'd'];
  await nextTick();
  assert.deepEqual(mounted.state.payloads.reorder_columns.columns, []);
  mounted.instance.activeAction = 'reorder_columns';
  assert.equal(mounted.instance.activeColumnCount, 0);
});

test('an unconfigured reorder stays inactive and a preset without source columns stays intact', async (t) => {
  const mounted = mountState(
    t,
    ActionSteps,
    {
      columns: ['a', 'b'],
      payloads: {},
    },
    'onUpdate:payloads',
  );
  await nextTick();
  assert.equal(mounted.instance.countFor('reorder_columns'), 0);
  assert.equal(mounted.state.payloads.reorder_columns, undefined);
  mounted.state.columns = [];
  mounted.state.payloads = { reorder_columns: { columns: ['b', 'a'] } };
  await nextTick();
  assert.deepEqual(mounted.state.payloads.reorder_columns.columns, ['b', 'a']);
});

test('the editor follows column changes while open and emits the complete moved order', async (t) => {
  const mounted = mountState(
    t,
    ReorderTable,
    {
      columns: ['a', 'b', 'c'],
      payload: { columns: ['b', 'a'] },
    },
    'onUpdate:payload',
  );
  assert.deepEqual(mounted.instance.order, ['b', 'a', 'c']);
  mounted.state.columns = ['a', 'c', 'd'];
  await nextTick();
  assert.deepEqual(mounted.instance.order, ['a', 'c', 'd']);
  mounted.instance.move(2, -1);
  await nextTick();
  assert.deepEqual(mounted.state.payload.columns, ['a', 'd', 'c']);
  assert.deepEqual(mounted.instance.order, ['a', 'd', 'c']);
  mounted.instance.dragIndex = 2;
  mounted.instance.onDrop(0);
  await nextTick();
  assert.deepEqual(mounted.state.payload.columns, ['c', 'a', 'd']);
});

test('column and schema simulation retain unlisted columns like the engine', () => {
  const payload = { columns: ['c', 'a'] };
  const columns = ['a', 'b', 'c', 'd'];
  const schema = { a: 'String', b: 'Int64', c: 'Boolean', d: 'Float64' };
  assert.deepEqual(applyStepToColumns('reorder_columns', payload, columns), ['c', 'a', 'b', 'd']);
  assert.deepEqual(Object.entries(applyStepToSchema('reorder_columns', payload, schema)), [
    ['c', 'Boolean'],
    ['a', 'String'],
    ['b', 'Int64'],
    ['d', 'Float64'],
  ]);
});
