import { defineComponent } from '../vendor/vue.esm-browser.prod.js';
import { api } from '../api.js';
import { stepLabel } from '../steps-registry.js';
import ExecutionModal from '../components/ExecutionModal.js';
import { logSegments } from '../log-format.js';
import { onFlashEvent } from '../flash-events.js';
import { mergeFiles } from '../file-queue.js';
import { outputName } from '../output-name.js';

const LEVEL_LABEL = { info: 'INFO', ok: 'OK', step: 'STEP', warn: 'WARN', err: 'ERROR' };

export default defineComponent({
  name: 'ProcessingPage',
  components: { ExecutionModal },
  inject: {
    showToast: 'showToast',
    // Shared with the footer, which shows the run state.
    runStatus: { default: null },
  },

  data() {
    return {
      LEVEL_LABEL,
      addNote: '', // "+2 added · 1 already listed", shown a moment after a pick
      schemaPending: null, // path of the dropped file whose columns are being read
      presets: [],
      selectedPresetPath: '',
      selectedPreset: null, // full preset dict from api.loadPreset
      files: [], // [{ path, file_name, size_bytes, columns, ... }]
      // Per-file run state, parallel to files[] and indexed by the
      // file_index every backend event carries.
      fileStates: [], // [{ status, progress }]
      outputConfig: {
        format: 'keep',
        folder: '',
        pattern: '{name}_clean',
        error_mode: 'skip',
      },
      runState: 'idle', // 'idle' | 'running' | 'done' | 'error' | 'stopped'
      stats: { rows_out: 0, warnings: 0, errors: 0, elapsed_s: null },
      logs: [],
      consoleCollapsed: false,
      consoleFilter: 'all',
      autoScroll: true,
      previewOpen: false,
      previewLoading: false,
      previewData: null,
      previewError: '',
      previewFileName: '',
      executionDraft: null,
      fileTypeIcons: {},
      panelWidth: Number(localStorage.getItem('flash-excel.run-panel-width')) || 300,
    };
  },

  computed: {
    STATUS_LABEL() {
      const t = this.$t;
      return {
        pending: t('proc.status_pending'),
        running: t('proc.status_running'),
        done: t('proc.status_done'),
        error: t('proc.status_error'),
        skipped: t('proc.status_skipped'),
      };
    },
    ERROR_OPTS() {
      const t = this.$t;
      return [
        { value: 'skip', label: t('proc.err_skip'), short: t('proc.err_skip_short') },
        { value: 'stop', label: t('proc.err_stop'), short: t('proc.err_stop_short') },
        { value: 'ignore', label: t('proc.err_ignore'), short: t('proc.err_ignore_short') },
      ];
    },
    filesDone() {
      return this.fileStates.filter((f) => f.status === 'done').length;
    },
    errorHelp() {
      return this.$t('proc.err_help_' + (this.outputConfig.error_mode || 'skip'));
    },
    // The first output file's name, so the pattern can be checked before a run.
    namePreview() {
      const first = this.files[0];
      return first
        ? outputName(
            first.file_name,
            this.outputConfig.format,
            this.outputConfig.pattern || '{name}',
          )
        : '';
    },
    totalSteps() {
      return this.selectedPreset?.steps?.length ?? 0;
    },
    stepNames() {
      return this.selectedPreset?.steps?.map((s) => s.action) ?? [];
    },
    canRun() {
      return (
        this.files.length > 0 &&
        !!this.selectedPresetPath &&
        this.runState !== 'running' &&
        !this.previewLoading
      );
    },
    // The footer bar covers the whole batch, not the file in flight.
    overallProgress() {
      if (!this.fileStates.length) return 0;
      const sum = this.fileStates.reduce((acc, f) => acc + f.progress, 0);
      return Math.round(sum / this.fileStates.length);
    },
    filteredLogs() {
      const f = this.consoleFilter;
      if (f === 'all') return this.logs;
      if (f === 'step') return this.logs.filter((l) => l.level === 'step');
      if (f === 'err') return this.logs.filter((l) => l.level === 'err');
      if (f === 'warn') return this.logs.filter((l) => l.level === 'warn' || l.level === 'err');
      return this.logs.filter((l) => ['info', 'ok'].includes(l.level));
    },
  },

  watch: {
    runState(state) {
      if (!this.runStatus) return;
      this.runStatus.state = state;
      if (state === 'running') {
        this.runStatus.startedAt = Date.now();
        this.runStatus.elapsed = null;
      }
    },
    'stats.elapsed_s'(elapsed) {
      if (this.runStatus) this.runStatus.elapsed = elapsed;
    },
  },
  mounted() {
    this.stopFlashEvents = onFlashEvent((type, data) => this.onFlashEvent(type, data));
    this.loadPresets();
    this.loadDefaultOutputFolder();
    this.loadFileTypeIcons();
  },

  beforeUnmount() {
    this.stopFlashEvents?.();
    clearTimeout(this.addNoteTimer);
  },

  methods: {
    startPanelResize(event) {
      const startX = event.clientX;
      const startWidth = this.panelWidth;
      const resize = (moveEvent) => {
        this.panelWidth = Math.min(520, Math.max(240, startWidth + startX - moveEvent.clientX));
      };
      const stop = () => {
        localStorage.setItem('flash-excel.run-panel-width', String(this.panelWidth));
        window.removeEventListener('pointermove', resize);
        window.removeEventListener('pointerup', stop);
      };
      window.addEventListener('pointermove', resize);
      window.addEventListener('pointerup', stop, { once: true });
    },

    async loadFileTypeIcons() {
      const [csv, excel] = await Promise.all([
        api.getFileTypeIconUri('csv'),
        api.getFileTypeIconUri('excel'),
      ]);
      this.fileTypeIcons = { csv, excel };
    },

    fileIconUrl(file) {
      return this.fileTypeIcons[this.fileExt(file.file_name) === 'csv' ? 'csv' : 'excel'];
    },

    openExecutionSettings() {
      if (!this.canRun) return;
      this.executionDraft = {
        presetPath: this.selectedPresetPath,
        files: this.files.map((file) => ({ path: file.path, file_name: file.file_name })),
        outputConfig: { ...this.outputConfig },
      };
    },

    async previewPreset() {
      if (!this.canRun) return;
      const file = this.files[0];
      this.previewFileName = file.file_name;
      this.previewData = null;
      this.previewError = '';
      this.previewOpen = true;
      this.previewLoading = true;
      this.$nextTick(() => /** @type {HTMLElement} */ (this.$refs.previewClose)?.focus());
      try {
        this.previewData = await api.previewPreset(this.selectedPresetPath, file.path);
      } catch (e) {
        this.previewError = e.message;
      } finally {
        this.previewLoading = false;
      }
    },

    async browseFolder() {
      try {
        const res = await api.openFolderDialog();
        if (!res.cancelled) this.outputConfig.folder = res.folder;
      } catch (e) {
        this.showToast(e.message, 'error');
      }
    },

    async loadDefaultOutputFolder() {
      // Shown rather than assumed: an empty or relative folder would be
      // written next to the executable, which auto-updates replace.
      try {
        const res = await api.getDefaultOutputFolder();
        if (!this.outputConfig.folder) this.outputConfig.folder = res.folder;
      } catch {
        /* the Python side resolves it anyway on run */
      }
    },

    async loadPresets() {
      try {
        this.presets = await api.getPresets();
        const stillExists = this.presets.some((p) => p.path === this.selectedPresetPath);
        if (!stillExists) {
          this.selectedPresetPath = '';
          this.selectedPreset = null;
        }
      } catch (e) {
        this.showToast(e.message, 'error');
      }
    },

    async onPresetChange() {
      if (!this.selectedPresetPath) {
        this.selectedPreset = null;
        return;
      }
      try {
        this.selectedPreset = await api.loadPreset(this.selectedPresetPath);
      } catch (e) {
        this.showToast(e.message, 'error');
      }
    },

    async openFile() {
      try {
        const data = await api.openFilesDialog();
        if (data?.cancelled) return;
        this.addFiles(data.files);
      } catch (e) {
        this.showToast(e.message, 'error');
      }
    },

    // Picks and drops add to the list, so files from several folders can be
    // queued together; a file already listed is skipped.
    addFiles(incoming) {
      const { files, added, dupes } = mergeFiles(this.files, incoming);
      this.files = files;
      this.resetRun();
      const parts = [];
      if (added.length) parts.push(this.$t('proc.files_added', { count: added.length }));
      if (dupes) parts.push(this.$t('proc.files_already_listed', { count: dupes }));
      this.addNote = parts.join(' · ');
      clearTimeout(this.addNoteTimer);
      this.addNoteTimer = setTimeout(() => {
        this.addNote = '';
      }, 2600);
      return added;
    },

    clearFiles() {
      this.files = [];
      this.resetRun();
    },
    removeFile(index) {
      if (this.runState === 'running') return;
      this.files.splice(index, 1);
      this.fileStates.splice(index, 1);
    },
    async copyLogs() {
      const text = this.filteredLogs
        .map(
          (log) =>
            `${log.time} ${LEVEL_LABEL[log.level] ?? log.level.toUpperCase()} ${log.message}`,
        )
        .join('\n');
      try {
        await navigator.clipboard.writeText(text);
        this.showToast(this.$t('proc.console_copied'));
      } catch (e) {
        this.showToast(e.message, 'error');
      }
    },
    logSegments,

    async runPreset() {
      if (!this.canRun) return;
      this.resetRun();
      this.runState = 'running';
      this.fileStates[0].status = 'running';
      try {
        await api.runPreset(
          this.selectedPresetPath,
          this.files.map((f) => f.path),
          this.outputConfig,
        );
      } catch (e) {
        this.runState = 'error';
        this.fileStates[0].status = 'error';
        this.pushLog('err', e.message);
      }
    },

    async stopRun() {
      try {
        await api.stopRun();
        this.runState = 'stopped';
      } catch (e) {
        this.showToast(e.message, 'error');
      }
    },

    onFlashEvent(type, data) {
      // Queue events come from a drop, not from a run: they must not mark a
      // row as running.
      if (type === 'files_dropped') {
        this.handleDroppedFilesEvent(data);
        return;
      }
      if (type === 'file_schema') {
        this.handleFileSchemaEvent(data);
        return;
      }
      if (type === 'file_rejected') {
        this.handleFileRejectedEvent(data);
        return;
      }

      // Every backend event carries the file it belongs to, so a batch
      // updates its own queue row and never the one before it.
      const file = this.fileStates[data.file_index];
      if (file?.status === 'pending') file.status = 'running';

      switch (type) {
        case 'step':
          this.handleStepEvent(data, file);
          break;
        case 'done':
          this.handleDoneEvent(data, file);
          break;
        case 'batch_done':
          this.handleBatchDoneEvent(data);
          break;
        case 'error':
          this.handleErrorEvent(data, file);
          break;
        case 'log':
          this.handleLogEvent(data);
          break;
      }
    },

    handleStepEvent(data, file) {
      const idx = data.step_index + 1;
      if (file) file.progress = this.totalSteps > 0 ? Math.round((idx / this.totalSteps) * 100) : 0;
      this.pushLog(
        'step',
        this.$t('log.step', {
          step: stepLabel(data.step_name, this.$t),
          rows_in: data.rows_in,
          rows_out: data.rows_out,
        }),
      );
    },

    handleDoneEvent(data, file) {
      if (file) {
        file.status = 'done';
        file.progress = 100;
      }
      this.stats.rows_out += data.rows_out;
      this.pushLog('ok', this.$t('log.done', { elapsed: data.elapsed_s, path: data.output_path }));
    },

    handleBatchDoneEvent(data) {
      this.stats.elapsed_s = data.elapsed_s;
      // Files left pending were never reached: the run stopped before them.
      for (const file of this.fileStates) {
        if (file.status === 'pending' || file.status === 'running') file.status = 'skipped';
      }
      if (this.runState === 'running') {
        this.runState = data.succeeded === data.total ? 'done' : 'error';
      }
    },

    handleErrorEvent(data, file) {
      const em = this.outputConfig.error_mode;
      this.stats.errors++;
      this.pushLog('err', data.message);
      // data.fatal: the worker gave up before the step loop, so no 'done'
      // will follow for this file whatever the error mode says.
      if (file) file.status = data.fatal || em === 'stop' ? 'error' : 'skipped';
    },

    handleDroppedFilesEvent(data) {
      // Python resolved the real paths: the browser's File objects have none.
      if (this.runState === 'running') return;
      const added = this.addFiles(data.files);
      this.schemaPending = added.find((f) => !f.columns?.length)?.path ?? null;
    },

    // The columns of the first readable file arrive after its row.
    handleFileSchemaEvent(data) {
      const index = this.files.findIndex((f) => f.path === data.file.path);
      if (index !== -1) this.files.splice(index, 1, data.file);
      this.schemaPending = null;
    },

    handleFileRejectedEvent(data) {
      if (this.runState === 'running') return;
      if (this.schemaPending === data.path) this.schemaPending = null;
      const index = this.files.findIndex((f) => f.path === data.path);
      if (index === -1) return;
      this.files.splice(index, 1);
      this.fileStates.splice(index, 1);
    },

    handleLogEvent(data) {
      if (data.level === 'warn') this.stats.warnings++;
      this.pushLog(data.level, data.key ? this.$t(data.key, data.params) : data.message);
    },

    pushLog(level, message) {
      const d = new Date();
      const time = [d.getHours(), d.getMinutes(), d.getSeconds()]
        .map((n) => String(n).padStart(2, '0'))
        .join(':');
      this.logs.push({ level, message, time });
      if (this.autoScroll) {
        this.$nextTick(() => {
          const el = /** @type {HTMLElement} */ (this.$refs.conBody);
          if (el) el.scrollTop = el.scrollHeight;
        });
      }
    },

    resetRun() {
      this.runState = 'idle';
      this.fileStates = this.files.map(() => ({ status: 'pending', progress: 0 }));
      this.stats = { rows_out: 0, warnings: 0, errors: 0, elapsed_s: null };
      this.logs = [];
    },

    fileSizeLabel(bytes) {
      if (!bytes) return '';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    },

    fileExt(name) {
      return name?.split('.').pop().toLowerCase() ?? '';
    },

    stepDisplay(action) {
      return stepLabel(action, this.$t);
    },
  },

  template: `
<div class="processing-page">

  <!-- Work column: files + console -->
  <section class="processing-work">

    <!-- Files area -->
    <div class="files-area">
      <div class="area-head">
        <h2>{{ $t('proc.input_file') }}</h2>
        <span class="ah-meta">{{ $t('proc.n_files', { count: files.length }) }}</span>
        <span v-if="addNote" class="add-note" role="status">{{ addNote }}</span>
        <span style="flex:1 1 auto"></span>
        <button v-if="files.length" class="link-btn" @click="openFile" :disabled="runState === 'running'">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
          {{ $t('proc.load_file') }}
        </button>
        <button v-if="files.length" class="link-btn danger"
          @click="clearFiles" :disabled="runState === 'running'">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
          {{ $t('file.clear') }}
        </button>
      </div>

      <!-- Drop zone -->
      <div v-if="!files.length" class="dropzone" @click="openFile">
        <span class="dz-ico">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 16V8M9 11l3-3 3 3"/>
            <path d="M20 16.5A4.5 4.5 0 0 0 18 8h-1.26A7 7 0 1 0 4 14.9"/>
          </svg>
        </span>
        <span>{{ $t('proc.dropzone') }}
          <span style="color:var(--text_secondary);font-weight:400">{{ $t('proc.dropzone_or') }}</span>
        </span>
      </div>

      <!-- File row -->
      <div v-if="files.length" class="file-queue">
        <div v-for="(file, i) in files" :key="file.path" class="file-row"
          :class="{ running: fileStates[i]?.status === 'running', error: fileStates[i]?.status === 'error' }">
          <img v-if="fileIconUrl(file)" class="file-ico" :src="fileIconUrl(file)" alt="">
          <div class="file-main">
            <div class="file-top">
              <span class="file-name">{{ file.file_name }}</span>
              <span class="file-size">{{ fileSizeLabel(file.size_bytes) }}</span>
            </div>
            <div v-if="file.columns?.length || file.path === schemaPending" class="file-sub">{{ file.columns?.length ? $t('proc.columns', { n: file.columns.length }) : '…' }}</div>
            <div class="file-prog"><i :style="{ width: (fileStates[i]?.progress ?? 0) + '%' }"></i></div>
          </div>
          <div class="file-right">
            <span class="status-badge" :class="fileStates[i]?.status ?? 'pending'">
              <span class="dot"></span>{{ STATUS_LABEL[fileStates[i]?.status ?? 'pending'] }}
            </span>
            <button class="row-x" @click="removeFile(i)" :disabled="runState === 'running'"
              :title="$t('proc.remove_file')" :aria-label="$t('proc.remove_file') + ': ' + file.file_name">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Empty state (shown below drop zone when no file) -->
      <div v-if="!files.length" class="empty-state" style="margin-top:14px">
        <span class="es-title">{{ $t('proc.no_file') }}</span>
        <span class="es-sub">{{ $t('proc.no_file_sub') }}</span>
      </div>
    </div>

    <!-- Console -->
    <div class="p-console" :class="{ collapsed: consoleCollapsed }">
      <div class="con-head" @click.self="consoleCollapsed = !consoleCollapsed">
        <span class="con-caret" @click="consoleCollapsed = !consoleCollapsed">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
        </span>
        <span class="con-title">
          <span class="con-live" :class="{ on: runState === 'running' }"></span>
          {{ $t('proc.console') }}
        </span>
        <div class="con-filters" @click.stop>
          <span v-for="f in ['all','info','step','warn','err']" :key="f"
            class="con-chip" :class="{ active: consoleFilter === f }"
            @click="consoleFilter = f">{{ f[0].toUpperCase() + f.slice(1) }}</span>
        </div>
        <span style="flex:1 1 auto"></span>
        <span class="con-tool" :class="{ active: autoScroll }" title="Auto-scroll"
          @click.stop="autoScroll = !autoScroll">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12l7 7 7-7"/></svg>
        </span>
        <span class="con-tool" :title="$t('proc.console_copy')" @click.stop="copyLogs">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        </span>
        <span class="con-tool" title="Clear console"
          @click.stop="logs = []; pushLog('info', $t('log.console_cleared'))">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
        </span>
      </div>
      <div class="con-body" ref="conBody">
        <div v-for="(log, i) in filteredLogs" :key="i"
          class="log-line"
          :class="'l-' + log.level">
          <span class="log-time">{{ log.time }}</span>
          <span class="log-lvl" :class="'lvl-' + log.level">
            {{ LEVEL_LABEL[log.level] ?? log.level.toUpperCase() }}
          </span>
          <span class="log-msg" :title="log.message"><span v-for="(seg, j) in logSegments(log.message)" :key="j" :class="seg.cls">{{ seg.text }}</span></span>
        </div>
      </div>
    </div>

  </section>

  <!-- Run panel -->
  <div class="run-panel-resizer" @pointerdown="startPanelResize"></div>
  <aside class="run-panel" :style="{ flexBasis: panelWidth + 'px' }">
    <div class="rp-scroll">

      <!-- 1. Preset -->
      <section class="rp-card">
        <header class="rp-head">
          <span class="rp-num">1</span>
          <span class="rp-title">{{ $t('proc.preset') }}</span>
          <span v-if="selectedPreset" class="rp-aside">{{ $t('proc.actions', { n: totalSteps }) }}</span>
        </header>
        <div style="position:relative">
          <select style="appearance:none;-webkit-appearance:none;width:100%;height:34px;background:var(--surface_sunken);border:2px solid var(--border_subtle);border-radius:5px;color:var(--text_primary);font-family:inherit;font-size:13px;padding:0 30px 0 11px;cursor:pointer;outline:none;transition:border-color .12s"
            v-model="selectedPresetPath" @change="onPresetChange" :aria-label="$t('proc.preset')">
            <option value="">{{ $t('proc.preset_ph') }}</option>
            <option v-for="p in presets" :key="p.path" :value="p.path">
              {{ p.name }} — {{ p.label }} — {{ $t('proc.actions', { n: p.step_count }) }}
            </option>
          </select>
          <span style="position:absolute;right:11px;top:50%;width:7px;height:7px;border-right:2px solid var(--text_secondary);border-bottom:2px solid var(--text_secondary);transform:translateY(-70%) rotate(45deg);pointer-events:none"></span>
        </div>
        <div v-if="selectedPreset" class="pb-ops">
          <span v-for="s in stepNames" :key="s" class="op-tag">{{ stepDisplay(s) }}</span>
        </div>
      </section>

      <!-- 2. Output -->
      <section class="rp-card">
        <header class="rp-head">
          <span class="rp-num">2</span>
          <span class="rp-title">{{ $t('proc.output') }}</span>
        </header>
        <label class="field">
          <span class="field-label">{{ $t('proc.format') }}</span>
          <div style="position:relative">
            <select style="appearance:none;-webkit-appearance:none;width:100%;height:34px;background:var(--surface_sunken);border:2px solid var(--border_subtle);border-radius:5px;color:var(--text_primary);font-family:inherit;font-size:13px;padding:0 30px 0 11px;cursor:pointer;outline:none;transition:border-color .12s" v-model="outputConfig.format">
              <option value="keep">{{ $t('proc.fmt_keep') }}</option>
              <option value="xlsx">.xlsx (Excel)</option>
              <option value="csv">.csv (UTF-8)</option>
              <option value="parquet">.parquet</option>
            </select>
            <span style="position:absolute;right:11px;top:50%;width:7px;height:7px;border-right:2px solid var(--text_secondary);border-bottom:2px solid var(--text_secondary);transform:translateY(-70%) rotate(45deg);pointer-events:none"></span>
          </div>
        </label>
        <div class="field">
          <span class="field-label">{{ $t('proc.dest_folder') }}</span>
          <div class="input-with-btn">
            <input class="input" v-model="outputConfig.folder" :aria-label="$t('proc.dest_folder')" />
            <button class="icon-btn" :title="$t('proc.browse_folder')" :aria-label="$t('proc.browse_folder')" @click="browseFolder">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
            </button>
          </div>
        </div>
        <label class="field">
          <span class="field-label">{{ $t('proc.naming_pattern') }}</span>
          <input class="input" v-model="outputConfig.pattern" />
          <span v-if="namePreview" class="name-preview" :title="$t('proc.name_preview')">→ {{ namePreview }}</span>
        </label>
      </section>

      <!-- 3. On error -->
      <section class="rp-card">
        <header class="rp-head">
          <span class="rp-num">3</span>
          <span class="rp-title">{{ $t('proc.on_error') }}</span>
        </header>
        <div class="seg seg-full" role="radiogroup" :aria-label="$t('proc.on_error')">
          <button v-for="opt in ERROR_OPTS" :key="opt.value" type="button" role="radio"
            :aria-checked="outputConfig.error_mode === opt.value"
            :class="{ active: outputConfig.error_mode === opt.value }"
            :title="opt.label" @click="outputConfig.error_mode = opt.value">{{ opt.short }}</button>
        </div>
        <p class="rp-help">{{ errorHelp }}</p>
      </section>

      <button class="rp-link" @click="openExecutionSettings" :disabled="!canRun" :title="$t('execution.intro')">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        <span>{{ $t('execution.open_link') }}</span>
        <svg class="rp-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>
      </button>

    </div>

    <!-- Footer: progress, stats, run buttons -->
    <div class="rp-foot">
      <div class="run-head">
        <span>{{ $t('proc.files_progress', { done: filesDone, total: files.length, count: files.length }) }}</span>
        <span class="run-pct">{{ overallProgress }}%</span>
      </div>
      <div class="ov-bar"><i :style="{ width: overallProgress + '%' }"></i></div>
      <div class="mini-stats">
        <div class="ms ok">
          <span class="ms-v">{{ stats.rows_out.toLocaleString('en-US') }}</span>
          <span class="ms-l" :title="$t('proc.stat_rows')">{{ $t('proc.stat_rows_short') }}</span>
        </div>
        <div class="ms" :class="stats.errors > 0 ? 'err' : ''">
          <span class="ms-v">{{ stats.errors }}</span>
          <span class="ms-l" :title="$t('proc.stat_errors')">{{ $t('proc.stat_errors_short') }}</span>
        </div>
        <div class="ms" :class="stats.warnings > 0 ? 'warn' : ''">
          <span class="ms-v">{{ stats.warnings }}</span>
          <span class="ms-l" :title="$t('proc.stat_warnings')">{{ $t('proc.stat_warnings_short') }}</span>
        </div>
        <div class="ms">
          <span class="ms-v">{{ stats.elapsed_s != null ? stats.elapsed_s + 's' : '—' }}</span>
          <span class="ms-l" :title="$t('proc.stat_elapsed')">{{ $t('proc.stat_elapsed_short') }}</span>
        </div>
      </div>
      <div class="run-actions">
        <button class="btn preview-button run-side" @click="previewPreset" :disabled="!canRun"
          :title="$t('proc.preview')" :aria-label="$t('proc.preview')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        <button class="btn primary run-go" @click="runPreset" :disabled="!canRun">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          {{ $t('proc.run') }}
        </button>
        <button class="btn danger-hover run-stop" @click="stopRun" :disabled="runState !== 'running'"
          :title="$t('proc.stop')" :aria-label="$t('proc.stop')">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
        </button>
      </div>
    </div>
  </aside>

<ExecutionModal v-if="executionDraft" :execution="executionDraft" @close="executionDraft = null" />

<teleport to="body">
  <div v-if="previewOpen" class="modal-overlay" @click.self="previewOpen = false" @keydown.esc.stop="previewOpen = false">
    <div class="modal preview-dialog" role="dialog" aria-modal="true" aria-labelledby="preview-title">
      <div class="modal-head">
        <h3 id="preview-title">{{ $t('proc.preview_title') }}</h3>
        <button class="icon-btn" ref="previewClose" @click="previewOpen = false" :aria-label="$t('proc.preview_close')">×</button>
      </div>
      <div class="preview-body" :aria-busy="previewLoading">
        <p class="preview-hint">{{ $t('proc.preview_hint', { file: previewFileName }) }}</p>
        <p v-if="previewLoading" role="status">{{ $t('proc.preview_loading') }}</p>
        <p v-else-if="previewError" class="preview-error" role="alert">{{ $t('proc.preview_error', { error: previewError }) }}</p>
        <template v-else-if="previewData">
          <p v-if="!previewData.rows.length" class="preview-empty" role="status">{{ $t('proc.preview_empty') }}</p>
          <template v-else>
            <p class="preview-hint">{{ $t('proc.preview_count', { count: previewData.rows.length }) }}</p>
            <div class="preview-table-scroll" tabindex="0" :aria-label="$t('proc.preview_title')">
              <table class="preview-table">
                <thead><tr><th v-for="column in previewData.columns" :key="column" scope="col">{{ column }}</th></tr></thead>
                <tbody>
                  <tr v-for="(row, index) in previewData.rows" :key="index">
                    <td v-for="column in previewData.columns" :key="column" :class="{ 'preview-null': row[column] === null }">
                      {{ row[column] === null ? $t('proc.preview_null') : row[column] }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </template>
      </div>
    </div>
  </div>
</teleport>
</div>
  `,
});
