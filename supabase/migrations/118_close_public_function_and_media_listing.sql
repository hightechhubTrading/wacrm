-- ============================================================
-- 118: Close two leftovers that 076_security_boundaries missed.
--
-- 1. _bcast_bump (005) is SECURITY DEFINER and was never revoked, so
--    anyone holding the anon key could rewrite any broadcast's counters
--    via rpc/_bcast_bump. Only the SECURITY DEFINER recipient trigger
--    calls it, and that runs as the function owner, so revoking client
--    EXECUTE does not affect it. recompute_broadcast_counts is an ops
--    tool with no app caller; it gets the same treatment.
--
-- 2. The public buckets chat-media, flow-media, ai-media and avatars
--    still carry a bucket-wide SELECT policy, which lets the anon key
--    LIST every account's object paths. Public object URLs do not need
--    any SELECT policy (076 already did this for quotation-pdfs).
--    Authenticated users keep SELECT on their own folder only, because
--    storage remove() and upload upsert require SELECT on the object.
--
-- Idempotent.
-- ============================================================

REVOKE ALL ON FUNCTION public._bcast_bump(UUID, TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._bcast_bump(UUID, TEXT, INT) TO service_role;

REVOKE ALL ON FUNCTION public.recompute_broadcast_counts(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_broadcast_counts(UUID) TO service_role;

DROP POLICY IF EXISTS "Chat media is publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Members can list their chat media" ON storage.objects;
CREATE POLICY "Members can list their chat media" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='chat-media' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid() AND ('account-' || p.account_id::text) = (storage.foldername(name))[1]));

DROP POLICY IF EXISTS "Flow media is publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Members can list their flow media" ON storage.objects;
CREATE POLICY "Members can list their flow media" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='flow-media' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid() AND (('account-' || p.account_id::text) = (storage.foldername(name))[1] OR p.user_id::text = (storage.foldername(name))[1])));

DROP POLICY IF EXISTS "AI media is publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Members can list their ai media" ON storage.objects;
CREATE POLICY "Members can list their ai media" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='ai-media' AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid() AND ('account-' || p.account_id::text) = (storage.foldername(name))[1]));

DROP POLICY IF EXISTS "Avatars are publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Users can list their own avatar" ON storage.objects;
CREATE POLICY "Users can list their own avatar" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
