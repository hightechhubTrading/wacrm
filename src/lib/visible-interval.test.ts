import { afterEach, expect, it, vi } from 'vitest';
import { visibleInterval } from './visible-interval';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('sleeps while hidden, catches up once on return, and stops on cleanup', () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', doc);
  const show = (state: string) => {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  const run = vi.fn();
  const stop = visibleInterval(run, 1000);

  vi.advanceTimersByTime(1000);
  expect(run).toHaveBeenCalledTimes(1);
  show('hidden');
  vi.advanceTimersByTime(5000);
  expect(run).toHaveBeenCalledTimes(1);
  show('visible');
  expect(run).toHaveBeenCalledTimes(2);
  // A quick switch with no skipped tick costs nothing.
  show('hidden');
  show('visible');
  expect(run).toHaveBeenCalledTimes(2);
  stop();
  vi.advanceTimersByTime(5000);
  expect(run).toHaveBeenCalledTimes(2);
});
