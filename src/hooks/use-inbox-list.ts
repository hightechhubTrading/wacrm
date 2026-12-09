'use client';
import { recordReliability } from '@/lib/inbox/reliability';
import { businessDayEnd } from '@/lib/business-time';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/lib/supabase/client';
import type { Conversation } from '@/types';
import { SALES_VIEWS, type SalesView } from '@/lib/inbox/sales-context';
import { mergeInboxPages, SALES_COUNTS_TTL_MS } from '@/lib/inbox/list-pages';

type Cursor = { k1: number; k2: number; kt: number; id: string };
type Page = {
  items: Conversation[];
  counts: Record<string, number>;
  companies: string[];
  total: number;
  nextCursor: Cursor | null;
};
export function useInboxList(
  query: {
    search: string;
    view: string;
    sort: string;
    tags: string[];
    company: string | null;
    agent: string | null;
  },
  /** Full reload: every loaded page is re-read (reconnect, focus, manual, retry). */
  reloadToken: number,
  onLoaded: (rows: Conversation[]) => void,
  /** Light reload: page 1 only; later pages are kept (realtime activity). */
  lightToken = 0
) {
  const { accountId, user, accountRole } = useAuth();
  const scope = `${accountId}:${user?.id}:${accountRole}`;
  const key = JSON.stringify([scope, query]);
  const callback = useRef(onLoaded);
  useEffect(() => {
    callback.current = onLoaded;
  });
  const [requested, setRequested] = useState({ key, pages: 1 });
  if (requested.key !== key) setRequested({ key, pages: 1 });
  const pages = requested.key === key ? requested.pages : 1;
  const cache = useRef({
    key: '',
    revision: '',
    pages: [] as Page[],
    stale: [] as Page[],
    full: 0,
    sales: null as Record<string, number> | null,
    salesAt: 0,
  });
  const [state, setState] = useState({
    key: '',
    busy: false,
    error: false,
    counts: {} as Record<string, number>,
    companies: [] as string[],
    hasMore: false,
    total: 0,
    salesLoading: false,
    salesError: false,
  });
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!accountId || !user?.id) return;
    const controller = new AbortController();
    const revision = `${reloadToken}:${lightToken}:${refresh}`;
    const prior = cache.current;
    const priorQuery = prior.key
      ? (JSON.parse(prior.key)[1] as typeof query)
      : null;
    const delay =
      (priorQuery && priorQuery.search !== JSON.parse(key)[1].search) ||
      (prior.key === key && prior.revision !== revision)
        ? 250
        : 0;

    // A refresh of the same query re-reads page 1 only; later pages are kept
    // (keyset cursors stay valid) and sales counts are reused while recent.
    const refreshing = prior.key === key && prior.revision !== revision;
    const keepSales =
      refreshing && Date.now() - prior.salesAt < SALES_COUNTS_TTL_MS;
    const current =
      prior.key === key && prior.revision === revision
        ? prior
        : {
            key,
            revision,
            pages: [] as Page[],
            full: reloadToken,
            // An interrupted refresh has no pages yet; carry its stale set on.
            // A full reload (new reloadToken) re-reads every page instead.
            stale:
              refreshing && prior.full === reloadToken
                ? prior.pages.length
                  ? prior.pages.slice(1)
                  : prior.stale
                : [],
            sales: keepSales ? prior.sales : null,
            salesAt: keepSales ? prior.salesAt : 0,
          };
    cache.current = current;
    const timer = setTimeout(async () => {
      const started = performance.now();
      setState((previous) => ({ ...previous, busy: true, error: false }));
      try {
        const args = JSON.parse(key)[1] as typeof query;
        const dayEnd = businessDayEnd();
        const needsSales = SALES_VIEWS.includes(args.view as SalesView);
        const canSales = ['owner', 'admin', 'agent'].includes(
          accountRole ?? ''
        );
        const parameters = {
          p_account: accountId,
          p_search: args.search,
          p_view: args.view,
          p_sort: args.sort,
          p_tags: args.tags,
          p_company: args.company,
          p_agent: args.agent,
          p_day_end: dayEnd.toISOString(),
        };
        while (current.pages.length < pages) {
          const previous = current.pages.at(-1);
          if (previous && !previous.nextCursor) break;
          const { data, error } = await createClient()
            .rpc('inbox_list', {
              ...parameters,
              p_cursor: previous?.nextCursor ?? null,
              p_limit: 50,
              p_sales: needsSales,
              p_metadata_only: false,
            })
            .abortSignal(controller.signal);
          if (error) throw error;
          if (controller.signal.aborted) return;
          current.pages.push(data as Page);
          if (current.pages.length === 1 && current.stale.length) {
            // If the list now fits on one page, the older pages are gone.
            if (current.pages[0].nextCursor)
              current.pages.push(...current.stale);
            current.stale = [];
          }
        }
        if (controller.signal.aborted) return;
        const first = current.pages[0],
          last = current.pages.at(-1);
        if (needsSales) {
          current.sales = first?.counts ?? {};
          current.salesAt = Date.now();
        }
        callback.current(mergeInboxPages(current.pages));
        recordReliability('queue.ready', performance.now() - started);
        setState({
          key,
          busy: false,
          error: false,
          counts: { ...(first?.counts ?? {}), ...(current.sales ?? {}) },
          companies: first?.companies ?? [],
          hasMore: !!last?.nextCursor,
          total: first?.total ?? 0,
          salesLoading: canSales && !current.sales,
          salesError: false,
        });
        if (canSales && !current.sales) {
          // Paint the useful list before the more expensive global queue counts.
          // These facts are cached for this query/revision and never download rows.
          try {
            const { data, error } = await createClient()
              .rpc('inbox_list', {
                ...parameters,
                p_cursor: null,
                p_limit: 50,
                p_sales: true,
                p_metadata_only: true,
              })
              .abortSignal(controller.signal);
            if (error) throw error;
            if (controller.signal.aborted) return;
            current.sales = (data as Page).counts;
            current.salesAt = Date.now();
            setState((previous) =>
              previous.key === key
                ? {
                    ...previous,
                    counts: { ...previous.counts, ...current.sales },
                    salesLoading: false,
                    salesError: false,
                  }
                : previous
            );
          } catch {
            if (!controller.signal.aborted)
              setState((previous) =>
                previous.key === key
                  ? { ...previous, salesLoading: false, salesError: true }
                  : previous
              );
          }
        }
      } catch {
        if (!controller.signal.aborted)
          recordReliability('queue.failed', performance.now() - started);
        if (!controller.signal.aborted)
          setState((previous) => ({
            ...previous,
            key,
            busy: false,
            error: true,
          }));
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    key,
    pages,
    reloadToken,
    lightToken,
    refresh,
    accountId,
    user?.id,
    accountRole,
  ]);
  useEffect(() => {
    const update = () => {
      if (document.visibilityState === 'visible')
        setRefresh((value) => value + 1);
    };
    const timer = setInterval(update, 60_000);
    window.addEventListener('group-work-updated', update);
    window.addEventListener('sales-followups-updated', update);
    return () => {
      clearInterval(timer);
      window.removeEventListener('group-work-updated', update);
      window.removeEventListener('sales-followups-updated', update);
    };
  }, []);
  return {
    loading: state.key !== key && !state.error,
    busy: state.busy,
    error: state.error,
    salesLoading: state.salesLoading,
    salesError: state.salesError,
    counts: state.key === key ? state.counts : {},
    companies: state.key === key ? state.companies : [],
    hasMore: state.key === key && state.hasMore,
    total: state.key === key ? state.total : 0,
    loadMore: () => setRequested({ key, pages: pages + 1 }),
  };
}
