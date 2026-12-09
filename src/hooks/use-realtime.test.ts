import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  effects: [] as (() => void | (() => void))[],
  subscriptions: [] as Record<string, unknown>[],
  status: null as null | ((status: string) => void),
  removeChannel: vi.fn(),
}));
vi.mock('react', () => ({
  useEffect: (effect: () => void | (() => void)) => h.effects.push(effect),
  useCallback: (callback: unknown) => callback,
  useRef: (initial: unknown) => ({ current: initial }),
  useState: (initial: unknown) => [initial, vi.fn()],
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    channel: () => {
      const builder = {
        on: (_type: string, config: Record<string, unknown>) => {
          h.subscriptions.push(config);
          return builder;
        },
        subscribe: (callback: (status: string) => void) => {
          h.status = callback;
          return builder;
        },
      };
      return builder;
    },
    removeChannel: h.removeChannel,
  }),
}));

import { useRealtime } from './use-realtime';

function mount(options: Parameters<typeof useRealtime>[0]) {
  useRealtime(options);
  for (const effect of h.effects) effect();
}

beforeEach(() => {
  h.effects.length = 0;
  h.subscriptions.length = 0;
  h.status = null;
});

describe('useRealtime subscriptions', () => {
  it('keeps both tables unfiltered by default', () => {
    mount({ channelName: 'a' });
    expect(h.subscriptions.map((s) => [s.table, s.filter])).toEqual([
      ['messages', undefined],
      ['conversations', undefined],
    ]);
  });

  it('skips messages when messageFilter is null and filters conversations', () => {
    mount({
      channelName: 'a',
      messageFilter: null,
      conversationFilter: 'account_id=eq.1',
    });
    expect(h.subscriptions.map((s) => [s.table, s.filter])).toEqual([
      ['conversations', 'account_id=eq.1'],
    ]);
  });

  it('builds a messages-only channel scoped to one conversation', () => {
    mount({
      channelName: 'thread',
      conversations: false,
      messageFilter: 'conversation_id=eq.c1',
    });
    expect(h.subscriptions.map((s) => [s.table, s.filter])).toEqual([
      ['messages', 'conversation_id=eq.c1'],
    ]);
  });

  it('reports every subscribe, and a reconnect only after the first', () => {
    const onSubscribed = vi.fn();
    const onReconnect = vi.fn();
    mount({ channelName: 'a', onSubscribed, onReconnect });

    h.status?.('SUBSCRIBED');
    expect(onSubscribed).toHaveBeenCalledTimes(1);
    expect(onReconnect).not.toHaveBeenCalled();

    h.status?.('CLOSED');
    h.status?.('SUBSCRIBED');
    expect(onSubscribed).toHaveBeenCalledTimes(2);
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  it('does not subscribe while disabled', () => {
    mount({ channelName: 'a', enabled: false });
    expect(h.subscriptions).toEqual([]);
  });
});
