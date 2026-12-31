// What the footer says about updates. eztuf (`update`) installs them. When it
// failed, the latest GitHub release (`release`) tells whether there is a newer
// installer to download by hand.

/**
 * @param {{available: boolean, version: ?string, error: ?string, failed?: boolean}} update
 *   `failed`: the check had worked, but installing did not.
 * @param {{newer: boolean, version: ?string, url: ?string, error: ?string}|null} release
 *   null until GitHub has answered, or when it was not asked.
 * @returns {null | {kind: 'apply', version: string}
 *   | {kind: 'unreachable'|'failed', reason: string, installer: ?{version: string, url: string}}}
 */
export function updateNotice(update, release) {
  if (update.available) return { kind: 'apply', version: update.version };
  if (!update.error) return null;
  const installer = release?.newer ? { version: release.version, url: release.url } : null;
  return { kind: update.failed ? 'failed' : 'unreachable', reason: update.error, installer };
}
