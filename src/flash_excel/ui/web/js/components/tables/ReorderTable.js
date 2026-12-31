import { defineComponent } from '../../vendor/vue.esm-browser.prod.js';
import { completeColumnOrder } from '../../column-order.js';

export default defineComponent({
  name: 'ReorderTable',
  props: {
    columns: { type: Array, default: () => [] },
    payload: { type: Object, default: () => ({}) },
  },
  emits: ['update:payload'],
  computed: {
    order() {
      const saved = this.payload.columns || [];
      return this.columns.length ? completeColumnOrder(saved, this.columns) : [...saved];
    },
  },
  data() {
    return { dragIndex: null, dragOverIndex: null };
  },
  methods: {
    move(i, dir) {
      const j = i + dir;
      if (j < 0 || j >= this.order.length) return;
      const next = [...this.order];
      [next[i], next[j]] = [next[j], next[i]];
      this.emitOrder(next);
    },
    emitOrder(columns) {
      this.$emit('update:payload', { action: 'reorder_columns', columns });
    },
    onDragStart(i, evt) {
      this.dragIndex = i;
      evt.dataTransfer.effectAllowed = 'move';
      evt.dataTransfer.setData('text/plain', String(i));
    },
    onDragOver(i) {
      this.dragOverIndex = i;
    },
    onDrop(i) {
      if (this.dragIndex === null || this.dragIndex === i) {
        this.dragOverIndex = null;
        return;
      }
      const next = [...this.order];
      const [moved] = next.splice(this.dragIndex, 1);
      next.splice(i, 0, moved);
      this.dragIndex = null;
      this.dragOverIndex = null;
      this.emitOrder(next);
    },
    onDragEnd() {
      this.dragIndex = null;
      this.dragOverIndex = null;
    },
  },
  template: `
    <div>
      <div class="panel-sub">{{ $t('table.col_order') }}</div>
      <div class="order-list">
        <div v-for="(col, i) in order" :key="col" class="order-row"
          :class="{ dragging: dragIndex === i, 'drag-over': dragOverIndex === i && dragIndex !== i }"
          draggable="true"
          @dragstart="onDragStart(i, $event)"
          @dragover.prevent="onDragOver(i)"
          @drop.prevent="onDrop(i)"
          @dragend="onDragEnd">
          <span class="order-grip" :title="$t('table.reorder')" style="cursor:grab">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>
          </span>
          <span class="order-idx">{{ i + 1 }}</span>
          <span class="order-dot"></span>
          <span class="order-name">{{ col }}</span>
          <span class="order-arrows">
            <span class="arr" :class="{ disabled: i === 0 }" @click="move(i, -1)" :title="$t('table.move_up')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg>
            </span>
            <span class="arr" :class="{ disabled: i === order.length - 1 }" @click="move(i, 1)" :title="$t('table.move_down')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
            </span>
          </span>
        </div>
      </div>
    </div>
  `,
});
