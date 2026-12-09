/**
 * Team members and tags, shared by the components that load them side by side.
 *
 * shortcut: per-tab and time-based, so a teammate's edit can take up to a
 * minute to show. Subscribe to realtime changes if that ever matters.
 */
import { createClient } from '@/lib/supabase/client';
import type { Profile, Tag } from '@/types';

const TTL_MS = 60_000;
const entries = new Map<string, { at: number; value: Promise<unknown> }>();

function shared<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = entries.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as Promise<T>;
  const value = load();
  entries.set(key, { at: Date.now(), value });
  // Never cache a failure.
  value.catch(() => {
    if (entries.get(key)?.value === value) entries.delete(key);
  });
  return value;
}

/** Call after this tab writes a tag or a profile. */
export function forgetSharedLists(): void {
  entries.clear();
}

export function loadMembers(accountId: string): Promise<Profile[]> {
  return shared(`members:${accountId}`, async () => {
    // Profile RLS is row-level, so name the columns instead of `*`.
    const { data, error } = await createClient()
      .from('profiles')
      .select(
        'id, user_id, full_name, email, avatar_url, role, account_id, account_role, created_at'
      )
      .eq('account_id', accountId)
      .order('full_name');
    if (error) throw error;
    return (data ?? []) as Profile[];
  });
}

export function loadTags(accountId: string): Promise<Tag[]> {
  return shared(`tags:${accountId}`, async () => {
    const { data, error } = await createClient()
      .from('tags')
      .select('*')
      .eq('account_id', accountId)
      .order('name');
    if (error) throw error;
    return (data ?? []) as Tag[];
  });
}
