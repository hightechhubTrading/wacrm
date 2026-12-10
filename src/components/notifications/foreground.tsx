'use client';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/lib/supabase/client';
import type { Notification } from '@/types';
import { toast } from 'sonner';
import { quietNow, targetHref } from '@/lib/notifications/policy';
import {
  desktopAlertKey,
  desktopAlertsEnabled,
} from '@/lib/notifications/desktop';

export function NotificationForeground() {
  const { accountId, user, accountRole } = useAuth();
  const t = useTranslations('NotificationCenter');
  useEffect(() => {
    if (!accountId || !user?.id || !accountRole || accountRole === 'viewer')
      return;
    const desktopKey = desktopAlertKey(accountId, user.id);
    const focused = () =>
      document.visibilityState === 'visible' && document.hasFocus();
    const db = createClient();
    let stopped = false;
    let settings: {
      foreground: boolean;
      categories: string[];
      sound: boolean;
      supervise: boolean;
      quiet: Parameters<typeof quietNow>[0];
    } | null = {
      // Server defaults, so alerts still work if settings fail to load.
      foreground: true,
      categories: ['assignments', 'attention', 'followups', 'system', 'jobs'],
      sound: true,
      supervise: false,
      quiet: null,
    };
    const started = Date.now();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const load = async () => {
      try {
        const response = await fetch('/api/notifications/settings', {
          cache: 'no-store',
        });
        if (response.ok && !stopped) settings = await response.json();
      } catch {
        /* Center remains available if interruption policy cannot be loaded. */
      }
    };
    void load();
    window.addEventListener('notification-preferences-changed', load);
    let audio: AudioContext | undefined;
    try {
      audio = new AudioContext();
    } catch {
      /* This browser does not support Web Audio. */
    }
    const unlockSound = () => {
      // Browsers only show the permission prompt from a user gesture.
      if (
        window.isSecureContext &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'default'
      )
        void Notification.requestPermission().catch(() => {});
      if (audio?.state === 'running') return;
      try {
        audio ??= new AudioContext();
        void audio.resume().catch(() => {});
      } catch {
        /* This browser does not support Web Audio. */
      }
    };
    window.addEventListener('click', unlockSound, true);
    window.addEventListener('keydown', unlockSound, true);
    // resume() is async and stays pending until the browser allows sound
    // (any earlier click on the page counts), so wait briefly for it.
    const soundReady = async () => {
      if (!audio) return false;
      if (audio.state !== 'running')
        await Promise.race([
          audio.resume().catch(() => {}),
          new Promise((done) => setTimeout(done, 400)),
        ]);
      return audio.state === 'running';
    };
    // Loud two-tone chime, played twice; a square wave carries over room noise.
    const play = () => {
      const context = audio;
      if (!context || context.state !== 'running') return;
      const now = context.currentTime;
      [880, 1320, 880, 1320].forEach((frequency, index) => {
        const start = now + index * 0.22 + (index > 1 ? 0.25 : 0);
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'square';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.7, start + 0.01);
        gain.gain.setValueAtTime(0.7, start + 0.16);
        gain.gain.linearRampToValueAtTime(0, start + 0.2);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
        oscillator.start(start);
        oscillator.stop(start + 0.2);
      });
    };
    const show = async (
      id: string,
      notice?: Notification,
      conversationId?: string
    ) => {
      if (
        stopped ||
        !settings ||
        !settings.categories.includes(notice?.category ?? 'assignments') ||
        quietNow(settings.quiet) ||
        !(desktopAlertsEnabled(desktopKey) || settings.foreground) ||
        !navigator.locks
      )
        return;
      // Let a focused CRM tab claim the alert before background tabs do.
      if (!focused()) await new Promise((done) => setTimeout(done, 500));
      const conversation = notice?.conversation_id ?? conversationId;
      const loud = settings.sound && (await soundReady());
      if (
        focused() &&
        notice?.priority !== 'high' &&
        location.pathname === '/inbox' &&
        new URLSearchParams(location.search).get('c') === conversation
      )
        return;
      await navigator.locks.request(
        `crm-notifications:${accountId}:${user.id}`,
        // Wait for the lock: alerts arriving together must all be shown.
        () => {
          if (stopped || !settings) return;
          const desktop = desktopAlertsEnabled(desktopKey) && !focused();
          if (!(desktop || settings.foreground)) return;
          const key = `crm-notification:${accountId}:${user.id}`;
          try {
            // Recent ids shared by all CRM tabs, so each alert shows once.
            const seen: unknown = JSON.parse(localStorage.getItem(key) || '[]');
            const recent = Array.isArray(seen) ? seen : [];
            if (recent.includes(id)) return;
            localStorage.setItem(
              key,
              JSON.stringify([id, ...recent].slice(0, 50))
            );
          } catch {
            return;
          }
          const href = notice
            ? targetHref(notice)
            : `/inbox?c=${encodeURIComponent(conversation!)}`;
          if (loud) play();
          if (desktop) {
            try {
              const alert = new Notification(t('desktopTitle'), {
                body: t(notice ? 'desktopBody' : 'newMessages'),
                tag: `crm:${accountId}:${user.id}:${conversation ?? id}`,
                // The in-page chime is louder; use the OS sound only while
                // the browser still blocks page audio (no click since load).
                silent: !settings.sound || loud,
              });
              alert.onclick = () => {
                if (stopped) return;
                alert.close();
                window.focus();
                location.assign(href ?? '/notifications');
              };
              return;
            } catch {
              if (!settings.foreground) return;
            }
          }
          const title =
            notice?.copy_key && t.has(`eventTitles.${notice.copy_key}`)
              ? t(`eventTitles.${notice.copy_key}`)
              : (notice?.title ?? t('newMessages'));
          toast(title, {
            id: conversation ?? id,
            position: 'top-right',
            action: href
              ? { label: t('open'), onClick: () => location.assign(href) }
              : undefined,
          });
        }
      );
    };
    const channel = db
      .channel(`notification-foreground:${accountId}:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const row = payload.new as Notification;
          if (
            row.account_id === accountId &&
            Date.parse(row.created_at) >= started - 5000
          )
            void show(row.id, row);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          // Only customer messages notify; this skips agent/bot traffic server-side.
          filter: 'sender_type=eq.customer',
        },
        (payload) => {
          const row = payload.new as {
            id: string;
            conversation_id: string;
            sender_type: string;
            created_at: string;
          };
          if (
            row.sender_type !== 'customer' ||
            Date.parse(row.created_at) < started - 5000
          )
            return;
          const group = row.conversation_id;
          clearTimeout(timers.get(group));
          timers.set(
            group,
            setTimeout(() => {
              timers.delete(group);
              void (async () => {
                const { data, error } = await db
                  .from('conversations')
                  .select('id')
                  .eq('account_id', accountId)
                  .eq('id', group)
                  .maybeSingle();
                // Every staff member hears every new customer message; the
                // lookup only confirms the chat belongs to this account.
                if (!error && data) await show(row.id, undefined, group);
              })();
            }, 1500)
          );
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void load();
      });
    const timer = setInterval(() => void load(), 60000);
    return () => {
      stopped = true;
      clearInterval(timer);
      for (const timer of timers.values()) clearTimeout(timer);
      window.removeEventListener('notification-preferences-changed', load);
      window.removeEventListener('click', unlockSound, true);
      window.removeEventListener('keydown', unlockSound, true);
      if (audio) void audio.close().catch(() => {});
      void db.removeChannel(channel);
    };
  }, [accountId, user?.id, accountRole, t]);
  return null;
}
