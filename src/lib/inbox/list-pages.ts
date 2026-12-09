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

type MembershipFields = {
  status?: string | null;
  work_status?: string | null;
  assigned_agent_id?: string | null;
};

/**
 * True when a conversation update can move it between inbox views or agent
 * filters, which a page-1 refresh cannot correct for rows on later pages.
 * Unread flips are deliberately excluded: they happen on every inbound
 * message and only affect the unread/needs-reply views.
 */
export function conversationMembershipChanged(
  previous: MembershipFields,
  next: MembershipFields
): boolean {
  return (
    (previous.status ?? null) !== (next.status ?? null) ||
    (previous.work_status ?? null) !== (next.work_status ?? null) ||
    (previous.assigned_agent_id ?? null) !== (next.assigned_agent_id ?? null)
  );
}
