// Name of the file a run writes for a source, as io/writer.py's
// resolve_output_path builds it, so the run panel can show it beforehand.

/**
 * @param {string} sourceName  Source file name, e.g. "ventes.xlsx".
 * @param {string} format      'keep', 'xlsx', 'csv' or 'parquet'.
 * @param {string} pattern     Output stem, where {name} is the source stem.
 * @returns {string}
 */
export function outputName(sourceName, format, pattern) {
  const dot = sourceName.lastIndexOf('.');
  const stem = dot > 0 ? sourceName.slice(0, dot) : sourceName;
  const sourceExt = dot > 0 ? sourceName.slice(dot + 1) : '';
  const extension = format === 'keep' ? (sourceExt || 'xlsx') : format;
  return `${pattern.replaceAll('{name}', stem)}.${extension}`;
}
