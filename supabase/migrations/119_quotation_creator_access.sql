-- The creator owns the CRM record. The assignee remains workflow metadata.
CREATE FUNCTION public.can_access_quotation(p_account uuid, p_creator uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT public.is_account_member(p_account, 'admin')
    OR (public.is_account_member(p_account, 'agent')
        AND coalesce(p_creator = auth.uid(), false));
$$;
REVOKE ALL ON FUNCTION public.can_access_quotation(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_quotation(uuid, uuid) TO authenticated, service_role;

CREATE INDEX quotations_account_creator_idx ON public.quotations (account_id, created_by)
  WHERE archived_at IS NULL;

DROP POLICY quotations_select ON public.quotations;
CREATE POLICY quotations_select ON public.quotations FOR SELECT TO authenticated
  USING (public.can_access_quotation(account_id, created_by));
DROP POLICY quotations_update ON public.quotations;
CREATE POLICY quotations_update ON public.quotations FOR UPDATE TO authenticated
  USING (public.can_access_quotation(account_id, created_by))
  WITH CHECK (public.can_access_quotation(account_id, created_by));
DROP POLICY quotations_insert ON public.quotations;
CREATE POLICY quotations_insert ON public.quotations FOR INSERT TO authenticated
  WITH CHECK (public.is_account_member(account_id, 'agent') AND created_by = auth.uid());

CREATE FUNCTION public.protect_quotation_creator()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user = 'authenticated' AND pg_trigger_depth() = 1
      AND NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Quotation creator cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_quotation_creator BEFORE UPDATE OF created_by ON public.quotations
  FOR EACH ROW EXECUTE FUNCTION public.protect_quotation_creator();
REVOKE ALL ON FUNCTION public.protect_quotation_creator() FROM PUBLIC, anon, authenticated;

DROP POLICY quotation_items_write ON public.quotation_items;
CREATE POLICY quotation_items_write ON public.quotation_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.quotations q WHERE q.id = quotation_id AND q.account_id = quotation_items.account_id));

-- Keep the current RPC bodies and grants, changing only their ownership gates.
DO $migration$
DECLARE
  signature text;
  definition text;
  updated text;
BEGIN
  FOREACH signature IN ARRAY ARRAY[
    'public.save_quotation_workspace(uuid,integer,jsonb,jsonb,boolean)',
    'public.publish_quotation_document(uuid,integer,uuid,text,jsonb)',
    'public.claim_quotation_send(uuid,uuid)',
    'public.save_quotation_sales_notes(uuid,integer,text,date)'
  ] LOOP
    definition := pg_get_functiondef(signature::regprocedure);
    updated := regexp_replace(
      definition,
      $pattern$is_account_member\(q.account_id,\s*'admin'\)\s+OR\s+\(is_account_member\(q.account_id,\s*'agent'\)\s+AND\s+q.assigned_to\s*=\s*\(SELECT id FROM profiles WHERE user_id\s*=\s*auth.uid\(\)\)\)$pattern$,
      'q.archived_at IS NULL AND public.can_access_quotation(q.account_id, q.created_by)'
    );
    IF updated = definition THEN RAISE EXCEPTION 'Unexpected quotation gate in %', signature; END IF;
    EXECUTE updated;
  END LOOP;

  definition := pg_get_functiondef('public.create_scheduled_group_handoff(uuid,uuid,uuid,text,text,text,uuid,timestamptz,timestamptz,uuid)'::regprocedure);
  updated := replace(definition, 'OR qt.assigned_to=p.id', 'OR (p.account_role=''agent'' AND qt.created_by=p.user_id)');
  IF updated = definition THEN RAISE EXCEPTION 'Unexpected workshop quotation gate'; END IF;
  EXECUTE replace(updated, 'qt.status=''won''', 'qt.status=''won'' AND qt.archived_at IS NULL');

  IF to_regprocedure('public.production_quote(uuid,uuid,uuid,uuid,integer)') IS NOT NULL THEN
    definition := pg_get_functiondef('public.production_quote(uuid,uuid,uuid,uuid,integer)'::regprocedure);
    updated := replace(definition, 'OR quotations.assigned_to=p.id', 'OR (p.account_role=''agent'' AND quotations.created_by=p.user_id)');
    IF updated = definition THEN RAISE EXCEPTION 'Unexpected production quotation gate'; END IF;
    EXECUTE replace(updated, 'status=''won''', 'status=''won'' AND archived_at IS NULL');
  END IF;

  definition := pg_get_functiondef('public.hydrate_notification()'::regprocedure);
  updated := replace(definition, 'OR q.assigned_to=p.id', 'OR (p.account_role=''agent'' AND q.created_by=p.user_id)');
  IF updated = definition THEN RAISE EXCEPTION 'Unexpected quotation notice gate'; END IF;
  EXECUTE updated;

  definition := pg_get_functiondef('public.maintain_notifications()'::regprocedure);
  updated := replace(definition, 'person.id=quotes.assigned_to', 'person.user_id=quotes.created_by AND person.account_role IN (''owner'',''admin'',''agent'')');
  IF updated = definition THEN RAISE EXCEPTION 'Unexpected quotation reminder recipient'; END IF;
  EXECUTE updated;

  definition := pg_get_functiondef('public.notification_push_allowed(uuid,text,uuid)'::regprocedure);
  updated := replace(definition, 'THEN n.resolved_at IS NULL', $gate$THEN
    (n.target_kind IS DISTINCT FROM 'quotation' OR EXISTS (
      SELECT 1 FROM public.quotations q
      JOIN public.profiles p ON p.account_id=q.account_id AND p.user_id=d.user_id
      WHERE q.id=n.target_id AND q.account_id=d.account_id AND q.archived_at IS NULL
        AND (p.account_role IN ('owner','admin') OR (p.account_role='agent' AND q.created_by=p.user_id))
    )) AND n.resolved_at IS NULL$gate$);
  IF updated = definition THEN RAISE EXCEPTION 'Unexpected quotation push gate'; END IF;
  EXECUTE updated;
END
$migration$;

CREATE POLICY notifications_visible_quotation ON public.notifications
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (target_kind IS DISTINCT FROM 'quotation' OR EXISTS (
    SELECT 1 FROM public.quotations q WHERE q.id = target_id
  ));

-- The authenticated storage policy already resolves the parent quotation.
-- WhatsApp transport uses a short-lived signed URL minted after authorization.
UPDATE storage.buckets SET public = false WHERE id = 'quotation-pdfs';
DROP POLICY IF EXISTS "Quotation PDFs are publicly readable" ON storage.objects;
