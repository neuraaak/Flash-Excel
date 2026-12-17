import SettingsModal from "./SettingsModal.js";
import LucideIcon from "./LucideIcon.js";
import { api } from "../api.js";
import { createRunStatus, runStatusLabel } from "../run-status.js";

export default {
  name: "AppShell",
  components: { SettingsModal, LucideIcon },
  props: {
    currentPage: { type: String, default: "processing" },
    // Run state of the Processing page, shown in the footer.
    runStatus: { type: Object, default: createRunStatus },
  },
  emits: ["navigate"],
  inject: ["i18n"],

  data() {
    return {
      showSettings: false,
      sidebarExpanded: false,
      _windowWide: false,
      version: "",
      update: { available: false, version: null, error: null },
      updating: false,
      now: Date.now(),
    };
  },

  mounted() {
    const BREAKPOINT = 860;
    const update = () => {
      const wide = window.innerWidth >= BREAKPOINT;
      if (wide !== this._windowWide) {
        this._windowWide = wide;
        this.sidebarExpanded = wide;
      }
    };
    this._ro = new ResizeObserver(update);
    this._ro.observe(document.documentElement);
    update();

    // Version + update check (waits for pywebview to be ready).
    if (globalThis.pywebview?.api) this._initVersion();
    else
      globalThis.addEventListener("pywebviewready", () => this._initVersion(), {
        once: true,
      });
  },

  beforeUnmount() {
    this._ro?.disconnect();
    clearInterval(this._clock);
  },
  watch: {
    // The elapsed time ticks only while a run is in progress.
    "runStatus.state": {
      immediate: true,
      handler(state) {
        clearInterval(this._clock);
        this._clock = null;
        if (state === "running") {
          this.now = Date.now();
          this._clock = setInterval(() => { this.now = Date.now(); }, 100);
        }
      },
    },
  },

  computed: {
    t() {
      return this.i18n.t;
    },
    runStatusText() {
      return runStatusLabel(this.runStatus, this.now, this.t);
    },
    // English sits at the site root (redirects to the latest version); the
    // French translation is served under /fr/ of that version.
    docsUrl() {
      const base = "https://neuraaak.github.io/Flash-Excel/";
      return this.i18n.locale.value === "fr" ? `${base}latest/fr/` : base;
    },
  },

  methods: {
    toggleSidebar() {
      this.sidebarExpanded = !this.sidebarExpanded;
    },

    async _initVersion() {
      try {
        const v = await api.getVersion();
        this.version = v.version;
      } catch (e) {
        console.debug("getVersion failed", e);
      }
      try {
        this.update = await api.checkUpdate();
      } catch (e) {
        console.debug("checkUpdate failed", e);
        this.update = { available: false, version: null, error: String(e?.message || e) };
      }
    },

    async applyUpdate() {
      if (this.updating) return;
      this.updating = true;
      try {
        await api.applyUpdate();
        // When the update applies, the app closes for the separate installer.
      } catch (e) {
        console.debug("applyUpdate failed", e);
        this.updating = false;
      }
    },
  },

  template: `
    <div class="app">

      <!-- Main (sidebar + page area) -->
      <div class="main">
        <nav class="sidebar" :class="{ expanded: sidebarExpanded }">

          <!-- Toggle -->
          <button class="nav-btn nav-toggle" @click="toggleSidebar" :title="t('nav.toggle_menu')">
            <span class="nav-ico">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
                <path d="M4 6h16M4 12h16M4 18h16"/>
              </svg>
            </span>
            <span class="nav-label">{{ t('nav.menu') }}</span>
          </button>

          <div class="nav-sep"></div>

          <!-- Processing -->
          <button class="nav-btn" :class="{ active: currentPage === 'processing' }"
            :title="t('nav.processing')" @click="$emit('navigate', 'processing')">
            <span class="nav-ico">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M13 2L4.5 13H11l-1 9 8.5-11.5H12z"/>
              </svg>
            </span>
            <span class="nav-label">{{ t('nav.processing') }}</span>
          </button>

          <!-- Presets -->
          <button class="nav-btn" :class="{ active: currentPage === 'presets' }"
            :title="t('nav.presets')" @click="$emit('navigate', 'presets')">
            <span class="nav-ico">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 7h6M5 12h10M5 17h6"/>
                <circle cx="17" cy="7" r="2"/>
                <circle cx="18" cy="17" r="2"/>
              </svg>
            </span>
            <span class="nav-label">{{ t('nav.presets') }}</span>
          </button>

          <div class="nav-spacer"></div>
          <div class="nav-sep"></div>

          <!-- Settings -->
          <button class="nav-btn" :class="{ active: showSettings }"
            :title="t('nav.settings')" @click="showSettings = true">
            <span class="nav-ico">
              <LucideIcon name="settings" :size="18" />
            </span>
            <span class="nav-label">{{ t('nav.settings') }}</span>
          </button>

        </nav>

        <div class="page-area">
          <slot />
        </div>
      </div>

      <!-- Footer -->
      <footer class="footer">
        <div class="footer-left">
          <span>{{ t('footer.made_with') }} <span class="heart">&#10084;</span> {{ t('footer.by') }} Neuraaak</span>
          <span class="footer-dot">&#8226;</span>
          <a class="footer-link" href="https://github.com/neuraaak/Flash-Excel" target="_blank" rel="noopener">{{ t('footer.repository') }}</a>
          <span class="footer-dot">&#8226;</span>
          <a class="footer-link" :href="docsUrl" target="_blank" rel="noopener">{{ t('footer.documentation') }}</a>
        </div>
        <div class="footer-status" :class="runStatus.state" role="status">
          <span class="dot"></span><span>{{ runStatusText }}</span>
        </div>
        <div class="footer-version">
          <a v-if="update.available" class="update-link" href="#" @click.prevent="applyUpdate"
             :title="t('update.to') + ' v' + update.version">
            {{ updating ? t('update.updating') : t('update.to') + ' v' + update.version }}
          </a>
          <span v-else-if="update.error" class="update-error" :title="update.error">
            {{ t('update.unreachable') }}
          </span>
          <span>v{{ version || '—' }}</span>
        </div>
      </footer>

      <!-- Settings popup -->
      <SettingsModal v-if="showSettings" @close="showSettings = false" />

    </div>
  `,
};
