import { afterEach, expect, it, vi } from 'vitest';
import { inboundMediaSettled, trackInboundMedia } from './inbound-media';

afterEach(() => vi.useRealTimers());

const state = (promise: Promise<void>) => {
  const seen = { done: false };
  void promise.then(() => (seen.done = true));
  return seen;
};

it('waits for every pending attachment in that chat only', async () => {
  vi.useFakeTimers();
  const first = trackInboundMedia('a');
  const second = trackInboundMedia('a');
  const chat = state(inboundMediaSettled('a'));
  const other = state(inboundMediaSettled('b'));
  await vi.advanceTimersByTimeAsync(0);
  expect([chat.done, other.done]).toEqual([false, true]);
  first();
  await vi.advanceTimersByTimeAsync(0);
  expect(chat.done).toBe(false);
  second();
  await vi.advanceTimersByTimeAsync(0);
  expect(chat.done).toBe(true);
});

it('gives up after 30 seconds if processing never finishes', async () => {
  vi.useFakeTimers();
  trackInboundMedia('stuck');
  const chat = state(inboundMediaSettled('stuck'));
  await vi.advanceTimersByTimeAsync(29_000);
  expect(chat.done).toBe(false);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(chat.done).toBe(true);
  await expect(inboundMediaSettled('stuck')).resolves.toBeUndefined();
});
