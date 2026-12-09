import { describe, expect, it } from 'vitest';
import { mergeInboxPages } from './list-pages';

describe('mergeInboxPages', () => {
  it('keeps page order and lets the refreshed first page win duplicates', () => {
    const fresh = { items: [{ id: 'b', v: 2 }, { id: 'a', v: 2 }] };
    const stale = { items: [{ id: 'a', v: 1 }, { id: 'c', v: 1 }] };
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
