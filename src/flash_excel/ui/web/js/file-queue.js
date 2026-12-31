// The file list of the Processing page grows with each pick or drop, so files
// from different folders can be queued together. Paths are compared without
// case, as Windows does.

/** @typedef {{ path: string, columns?: any[] }} QueuedFile */

const keyOf = (file) => String(file.path).toLowerCase();

/**
 * Append the files not already in the list.
 *
 * @param {QueuedFile[]} current
 * @param {QueuedFile[]} incoming
 * @returns {{ files: QueuedFile[], added: QueuedFile[], dupes: number }}
 */
export function mergeFiles(current, incoming) {
  const seen = new Set(current.map(keyOf));
  const added = [];
  let dupes = 0;
  for (const file of incoming) {
    const key = keyOf(file);
    if (seen.has(key)) {
      dupes++;
      continue;
    }
    seen.add(key);
    added.push(file);
  }
  return { files: [...current, ...added], added, dupes };
}
