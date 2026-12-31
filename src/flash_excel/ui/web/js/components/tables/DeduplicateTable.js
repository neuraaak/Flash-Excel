import { defineComponent } from '../../vendor/vue.esm-browser.prod.js';
export default defineComponent({
  name: 'DeduplicateTable',
  props: {
    columns: { type: Array, default: () => [] },
    payload: { type: Object, default: () => ({}) },
  },
  emits: ['update:payload'],
  computed: {
    keep() {
      return this.payload.keep || 'first';
    },
    subset() {
      return this.payload.subset || [];
    },
    effectiveColumns() {
      return this.columns.length ? this.columns : this.subset;
    },
  },
  methods: {
    isOn(col) {
      return this.subset.includes(col);
    },
    emit(subset, keep) {
      this.$emit('update:payload', { action: 'deduplicate_rows', subset, keep });
    },
    toggle(col) {
      const set = new Set(this.subset);
      if (set.has(col)) set.delete(col);
      else set.add(col);
      this.emit(
        this.effectiveColumns.filter((c) => set.has(c)),
        this.keep,
      );
    },
    setKeep(v) {
      this.emit(this.subset, v);
    },
  },
  template: `
    <div>
      <div class="panel-sub">{{ $t('table.dedupe_cols') }}</div>
      <div class="toggle-list">
        <div v-for="col in effectiveColumns" :key="col" class="toggle-row" :class="{ on: isOn(col) }">
          <span class="tr-name">{{ col }}</span>
          <label class="switch">
            <input type="checkbox" :checked="isOn(col)" @change="toggle(col)">
            <span class="track"></span>
          </label>
        </div>
      </div>
      <div class="field" style="margin-top:16px;">
        <span class="field-label">{{ $t('table.dedupe_keep_label') }}</span>
        <span class="seg">
          <button :class="{ active: keep === 'first' }" @click="setKeep('first')">{{ $t('table.dedupe_first') }}</button>
          <button :class="{ active: keep === 'last' }"  @click="setKeep('last')">{{ $t('table.dedupe_last') }}</button>
        </span>
      </div>
      <div class="panel-hint">{{ $t('table.dedupe_hint') }}</div>
    </div>
  `,
});
