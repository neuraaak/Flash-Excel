// Python pushes its events through a single global, window.flashEvent (see
// FlashExcelAPI._push). Both pages are mounted at once, so each subscribes
// here instead of assigning the global, which let the last page mounted
// silently take every event from the other.

const listeners = new Set();

function dispatch(type, data) {
  for (const listener of listeners) {
    try {
      listener(type, data);
    } catch (e) {
      console.error('[flashEvent]', type, e);
    }
  }
}

/**
 * Receive every event pushed by Python.
 * @param {(type: string, data: object) => void} listener
 * @returns {() => void} Call it to stop receiving events.
 */
export function onFlashEvent(listener) {
  globalThis.flashEvent = dispatch;
  listeners.add(listener);
  return () => listeners.delete(listener);
}
