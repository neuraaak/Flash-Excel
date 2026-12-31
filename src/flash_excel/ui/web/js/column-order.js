/** Keep the configured order, then append newly available columns. */
export function completeColumnOrder(order, columns) {
  const available = new Set(columns);
  const leading = order.filter((column) => available.has(column));
  return [...new Set([...leading, ...columns])];
}
