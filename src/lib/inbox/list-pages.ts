/** Flatten keyset pages into one row list. Earlier (fresher) pages win. */
export function mergeInboxPages<T extends { id: string }>(
  pages: { items: T[] }[]
): T[] {
  const rows = new Map<string, T>();
  for (const page of pages)
    for (const row of page.items) if (!rows.has(row.id)) rows.set(row.id, row);
  return [...rows.values()];
}

/** Sales queue counts are global aggregates; reuse them briefly across refreshes. */
export const SALES_COUNTS_TTL_MS = 30_000;
