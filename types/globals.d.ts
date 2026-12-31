// Names the JavaScript of the project uses without importing them. Read by
// `pnpm run typecheck` only: nothing here is shipped.
import type { createRunStatus } from '../src/flash_excel/ui/web/js/run-status.js';

declare global {
  // Injected by pywebview; every method answers with the {ok, data|error} dict
  // of FlashExcelAPI (ui/api.py).
  var pywebview:
    | {
        api?: Record<
          string,
          (...args: unknown[]) => Promise<{ ok: boolean; data?: any; error?: string }>
        >;
      }
    | undefined;
  // Called by Python for every run event (FlashExcelAPI._push).
  var flashEvent: ((type: string, data: any) => void) | undefined;

  // Documentation site: the page stream of Zensical, and vendored tablesort.
  const document$: { subscribe(listener: () => void): void };
  function Tablesort(table: Element): unknown;
}

declare module 'vue' {
  interface ComponentCustomProperties {
    // Provided by the root component in index.html.
    showToast(message: string, type?: string): void;
    runStatus: ReturnType<typeof createRunStatus>;
    // Set on the instance, outside data(): they must not be reactive.
    stopFlashEvents?: () => void;
    addNoteTimer?: ReturnType<typeof setTimeout>;
    // AppShell: resize observer and clock of the footer.
    _ro?: ResizeObserver;
    _clock?: ReturnType<typeof setInterval>;
    // Step tables: set while a table emits its own payload.
    _emitting?: boolean;
  }
}
