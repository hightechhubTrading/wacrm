import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const order = vi.fn();
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ order }) }) }),
  }),
}));
const { loadTags, loadMembers, forgetSharedLists } =
  await import('./shared-lists');

beforeEach(() => {
  vi.useFakeTimers();
  forgetSharedLists();
  order.mockReset().mockResolvedValue({ data: [], error: null });
});
afterEach(() => vi.useRealTimers());

it('shares one request per list and account until it expires or is forgotten', async () => {
  await Promise.all([loadTags('a'), loadTags('a')]);
  expect(order).toHaveBeenCalledTimes(1);
  await loadTags('b');
  await loadMembers('a');
  expect(order).toHaveBeenCalledTimes(3);
  vi.advanceTimersByTime(60_000);
  await loadTags('a');
  expect(order).toHaveBeenCalledTimes(4);
  forgetSharedLists();
  await loadTags('a');
  expect(order).toHaveBeenCalledTimes(5);
});

it('does not cache a failure', async () => {
  order.mockResolvedValueOnce({ data: null, error: new Error('offline') });
  await expect(loadTags('a')).rejects.toThrow('offline');
  await expect(loadTags('a')).resolves.toEqual([]);
  expect(order).toHaveBeenCalledTimes(2);
});
