import { describe, expect, it } from 'vitest';
import { conversationMembershipChanged, mergeInboxPages } from './list-pages';

describe('mergeInboxPages', () => {
  it('keeps page order and lets the refreshed first page win duplicates', () => {
    const fresh = {
      items: [
        { id: 'b', v: 2 },
        { id: 'a', v: 2 },
      ],
    };
    const stale = {
      items: [
        { id: 'a', v: 1 },
        { id: 'c', v: 1 },
      ],
    };
    expect(mergeInboxPages([fresh, stale])).toEqual([
      { id: 'b', v: 2 },
      { id: 'a', v: 2 },
      { id: 'c', v: 1 },
    ]);
  });

  it('returns an empty list for no pages', () => {
    expect(mergeInboxPages([])).toEqual([]);
  });
});

describe('conversationMembershipChanged', () => {
  const base = { status: 'open', work_status: 'new', assigned_agent_id: 'u1' };

  it('ignores preview and unread-only updates', () => {
    expect(conversationMembershipChanged(base, { ...base })).toBe(false);
  });

  it('detects status, work status and assignee changes', () => {
    expect(
      conversationMembershipChanged(base, { ...base, status: 'closed' })
    ).toBe(true);
    expect(
      conversationMembershipChanged(base, {
        ...base,
        work_status: 'site_visit',
      })
    ).toBe(true);
    expect(
      conversationMembershipChanged(base, { ...base, assigned_agent_id: 'u2' })
    ).toBe(true);
  });

  it('treats null and undefined as the same empty value', () => {
    expect(
      conversationMembershipChanged(
        { status: 'open', assigned_agent_id: undefined },
        { status: 'open', assigned_agent_id: null, work_status: null }
      )
    ).toBe(false);
  });
});
