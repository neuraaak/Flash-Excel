// What the footer says about updates, from the two checks the app runs:
// eztuf (`update`, can install) and the latest GitHub release (`release`, can
// only point to its page). Both arrive before this is called.

/**
 * @param {{available: boolean, version: ?string, error: ?string}|null} update
 * @param {{newer: boolean, version: ?string, url: ?string, error: ?string}|null} release
 *   null when the call itself failed.
 * @returns {null | {kind: 'apply'|'release'|'unreachable', version?: string, url?: string, reason?: ?string}}
 */
export function updateNotice(update, release) {
  if (update?.available) return { kind: 'apply', version: update.version };
  if (release?.newer) {
    // Shown when eztuf has nothing to install: in dev, or when its server is
    // down. The reason says why the user has to download it by hand.
    return { kind: 'release', version: release.version, url: release.url, reason: update?.error ?? null };
  }
  // eztuf failed but GitHub answered and has nothing newer: the app is up to
  // date, so a warning would only be noise.
  if (update?.error && (!release || release.error)) return { kind: 'unreachable', reason: update.error };
  return null;
}
