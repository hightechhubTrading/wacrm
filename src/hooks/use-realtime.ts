'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Message, Conversation } from '@/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface RealtimeEvent<T> {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: T;
  old: Partial<T>;
}

interface UseRealtimeOptions {
  channelName: string;
  onMessageEvent?: (event: RealtimeEvent<Message>) => void;
  onConversationEvent?: (event: RealtimeEvent<Conversation>) => void;
  onReconnect?: () => void;
  /** e.g. `account_id=eq.<id>`: Realtime then RLS-checks only matching rows. */
  conversationFilter?: string;
  /**
   * Filter for the messages table, e.g. `conversation_id=eq.<id>` (messages has
   * no account_id). `null` skips the messages subscription entirely; leaving it
   * undefined keeps the legacy unfiltered subscription.
   */
  messageFilter?: string | null;
  /** Set false for a messages-only channel. */
  conversations?: boolean;
  /** Fires on every transition to SUBSCRIBED, including the first. */
  onSubscribed?: () => void;
  enabled?: boolean;
}

export function useRealtime({
  channelName,
  onMessageEvent,
  onConversationEvent,
  onReconnect,
  conversationFilter,
  messageFilter,
  conversations = true,
  onSubscribed,
  enabled = true,
}: UseRealtimeOptions) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastConnectedAt, setLastConnectedAt] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retryConnection = useCallback(
    () => setAttempt((value) => value + 1),
    []
  );

  // Store latest callbacks in refs to avoid re-subscribing when the
  // parent re-renders with fresh closures. Assigned inside an effect
  // so the mutation doesn't happen during render (React 19's refs
  // rule) — subscribers only read `.current` inside async Realtime
  // callbacks, which always run after the render that updates it.
  const onReconnectRef = useRef(onReconnect);
  const onMessageRef = useRef(onMessageEvent);
  const onConversationRef = useRef(onConversationEvent);
  const onSubscribedRef = useRef(onSubscribed);
  useEffect(() => {
    onSubscribedRef.current = onSubscribed;
    onReconnectRef.current = onReconnect;
    onMessageRef.current = onMessageEvent;
    onConversationRef.current = onConversationEvent;
  });

  useEffect(() => {
    if (!enabled) return;

    const supabase = createClient();

    let hasConnected = attempt > 0;
    let disposed = false;
    let connected = false;
    let builder = supabase.channel(channelName);
    if (messageFilter !== null) {
      builder = builder.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          ...(messageFilter ? { filter: messageFilter } : {}),
        },
        (payload) => {
          onMessageRef.current?.({
            eventType: payload.eventType as RealtimeEvent<Message>['eventType'],
            new: payload.new as Message,
            old: payload.old as Partial<Message>,
          });
        }
      );
    }
    if (conversations) {
      builder = builder.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations',
          ...(conversationFilter ? { filter: conversationFilter } : {}),
        },
        (payload) => {
          onConversationRef.current?.({
            eventType:
              payload.eventType as RealtimeEvent<Conversation>['eventType'],
            new: payload.new as Conversation,
            old: payload.old as Partial<Conversation>,
          });
        }
      );
    }
    const channel = builder.subscribe((status) => {
      if (disposed) return;
      const next = status === 'SUBSCRIBED';
      if (next && !connected) {
        if (hasConnected) onReconnectRef.current?.();
        onSubscribedRef.current?.();
        hasConnected = true;
        setLastConnectedAt(Date.now());
      }
      connected = next;
      setIsConnected(next);
    });

    channelRef.current = channel;

    return () => {
      disposed = true;
      supabase.removeChannel(channel);
      channelRef.current = null;
      setIsConnected(false);
    };
  }, [
    channelName,
    conversationFilter,
    messageFilter,
    conversations,
    enabled,
    attempt,
  ]);

  const unsubscribe = useCallback(() => {
    if (channelRef.current) {
      const supabase = createClient();
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
      setIsConnected(false);
    }
  }, []);

  return { isConnected, lastConnectedAt, retryConnection, unsubscribe };
}
