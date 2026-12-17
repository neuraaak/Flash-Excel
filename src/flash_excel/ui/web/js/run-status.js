// Footer label for the run state of the Processing page.
// The Processing page owns the state; the footer only reads it.

/** Fresh run status, as provided by the root component. */
export function createRunStatus() {
  return { state: 'idle', startedAt: null, elapsed: null };
}

/**
 * Footer text for a run status.
 *
 * @param {{ state: string, startedAt: number|null, elapsed: number|null }} status
 * @param {number} now - current time in milliseconds, for the running timer
 * @param {(key: string, params?: object) => string} t - translation function
 */
export function runStatusLabel(status, now, t) {
  if (status.state === 'running') {
    const seconds = status.startedAt ? Math.max(0, (now - status.startedAt) / 1000) : 0;
    return t('footer.status_running', { elapsed: seconds.toFixed(1) });
  }
  if (status.state === 'done') return t('footer.status_done', { elapsed: status.elapsed ?? '—' });
  if (status.state === 'error') return t('footer.status_error', { elapsed: status.elapsed ?? '—' });
  if (status.state === 'stopped') return t('footer.status_stopped');
  return t('footer.status_idle');
}
