import { defineComponent } from '../../vendor/vue.esm-browser.prod.js';
export default defineComponent({
  name: 'SortTable',
  props: {
    columns: { type: Array, default: () => [] },
    payload: { type: Object, default: () => ({}) },
  },
  emits: ['update:payload'],
  data() {
    return { rows: [] };
  },
  computed: {
    usedCols() {
      return new Set(this.rows.map((r) => r.col).filter(Boolean));
    },
    availableForNew() {
      return this.columns.filter((c) => !this.usedCols.has(c));
    },
  },
  watch: {
    payload: {
      immediate: true,
      handler(v) {
        const by = v.by || [];
        const desc = v.descending;
        this.rows = by.map((col, i) => ({ col, desc: Array.isArray(desc) ? !!desc[i] : !!desc }));
      },
    },
  },
  methods: {
    emit() {
      const valid = this.rows.filter((r) => r.col);
      this.$emit('update:payload', {
        action: 'sort_rows',
        by: valid.map((r) => r.col),
        descending: valid.map((r) => r.desc),
      });
    },
    availableForRow(row) {
      return this.columns.filter((c) => c === row.col || !this.usedCols.has(c));
    },
    setDir(i, desc) {
      this.rows[i].desc = desc;
      this.emit();
    },
    addRow() {
      const next = this.availableForNew[0] || this.columns[0] || '';
      this.rows.push({ col: next, desc: false });
      this.emit();
    },
    removeRow(i) {
      this.rows.splice(i, 1);
      this.emit();
    },
  },
  template: `
    <div>
      <div class="panel-sub">{{ $t('table.sort_keys') }}</div>
      <div class="rule-list">
        <div v-for="(r, i) in rows" :key="i" class="rule-row" style="grid-template-columns:1fr auto var(--ctl-h);">
          <span class="select-wrap">
            <select v-model="r.col" @change="emit">
              <option v-if="r.col && !columns.includes(r.col)" :value="r.col">{{ r.col }}</option>
              <option v-for="c in availableForRow(r)" :key="c" :value="c">{{ c }}</option>
            </select>
          </span>
          <span class="seg">
            <button :class="{ active: !r.desc }" @click="setDir(i, false)">{{ $t('table.asc') }}</button>
            <button :class="{ active: r.desc }"  @click="setDir(i, true)">{{ $t('table.desc') }}</button>
          </span>
          <button class="rule-del" @click="removeRow(i)" :title="$t('table.remove')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
      </div>
      <button class="add-rule" @click="addRow" :disabled="availableForNew.length === 0">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        {{ $t('table.add_rule') }}
      </button>
      <div class="panel-hint">{{ $t('table.sort_hint') }}</div>
    </div>
  `,
});
