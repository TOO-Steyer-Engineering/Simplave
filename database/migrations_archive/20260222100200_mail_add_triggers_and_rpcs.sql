-- =====================================================
-- MAIL: Triggers + RPCs (shared Core/Plus)
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Trigger: set updated_at on row change
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_mailboxes_core_updated_at ON public.email_mailboxes_core;
CREATE TRIGGER trg_email_mailboxes_core_updated_at
  BEFORE UPDATE ON public.email_mailboxes_core
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_messages_core_updated_at ON public.email_messages_core;
CREATE TRIGGER trg_email_messages_core_updated_at
  BEFORE UPDATE ON public.email_messages_core
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_rules_core_updated_at ON public.email_rules_core;
CREATE TRIGGER trg_email_rules_core_updated_at
  BEFORE UPDATE ON public.email_rules_core
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_outbound_drafts_core_updated_at ON public.email_outbound_drafts_core;
CREATE TRIGGER trg_email_outbound_drafts_core_updated_at
  BEFORE UPDATE ON public.email_outbound_drafts_core
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_settings_core_updated_at ON public.email_settings_core;
CREATE TRIGGER trg_email_settings_core_updated_at
  BEFORE UPDATE ON public.email_settings_core
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_storage_backends_core_updated_at ON public.email_storage_backends_core;
CREATE TRIGGER trg_email_storage_backends_core_updated_at
  BEFORE UPDATE ON public.email_storage_backends_core
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_provider_connections_plus_updated_at ON public.email_provider_connections_plus;
CREATE TRIGGER trg_email_provider_connections_plus_updated_at
  BEFORE UPDATE ON public.email_provider_connections_plus
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_sync_jobs_plus_updated_at ON public.email_sync_jobs_plus;
CREATE TRIGGER trg_email_sync_jobs_plus_updated_at
  BEFORE UPDATE ON public.email_sync_jobs_plus
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_ocr_results_plus_updated_at ON public.email_ocr_results_plus;
CREATE TRIGGER trg_email_ocr_results_plus_updated_at
  BEFORE UPDATE ON public.email_ocr_results_plus
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

DROP TRIGGER IF EXISTS trg_email_fulltext_index_plus_updated_at ON public.email_fulltext_index_plus;
CREATE TRIGGER trg_email_fulltext_index_plus_updated_at
  BEFORE UPDATE ON public.email_fulltext_index_plus
  FOR EACH ROW EXECUTE FUNCTION public.email_set_updated_at();

-- ─────────────────────────────────────────────────────
-- 2) RPC: email_create_outbound_draft
-- Always inject logging address into BCC; enforce must_include_logging_address=true
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_create_outbound_draft(
  p_mailbox_id uuid,
  p_to_addresses jsonb,
  p_cc_addresses jsonb,
  p_subject text,
  p_body text,
  p_attachment_refs jsonb,
  p_entity_primary_link jsonb,
  p_entity_secondary_links jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_mailbox RECORD;
  v_draft_id uuid;
  v_bcc jsonb;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context';
  END IF;

  SELECT id, logging_address, default_from_address
  INTO v_mailbox
  FROM public.email_mailboxes_core
  WHERE id = p_mailbox_id AND tenant_id = v_tenant_id;

  IF v_mailbox.id IS NULL THEN
    RAISE EXCEPTION 'Mailbox not found';
  END IF;

  v_bcc := jsonb_build_array(v_mailbox.logging_address);

  INSERT INTO public.email_outbound_drafts_core (
    tenant_id, created_by_user_id, mailbox_id, from_address,
    to_addresses, cc_addresses, bcc_addresses, subject, body_plaintext,
    attachment_refs, must_include_logging_address, logging_address,
    preview_required, status
  ) VALUES (
    v_tenant_id,
    auth.uid(),
    p_mailbox_id,
    COALESCE(v_mailbox.default_from_address, ''),
    COALESCE(p_to_addresses, '[]'::jsonb),
    COALESCE(p_cc_addresses, '[]'::jsonb),
    v_bcc,
    COALESCE(p_subject, ''),
    p_body,
    COALESCE(p_attachment_refs, '[]'::jsonb),
    true,
    v_mailbox.logging_address,
    true,
    'created'
  )
  RETURNING id INTO v_draft_id;

  RETURN jsonb_build_object(
    'draft_id', v_draft_id,
    'logging_address', v_mailbox.logging_address,
    'open_in_client', jsonb_build_object('mailto', 'mailto:?bcc=' || v_mailbox.logging_address)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_create_outbound_draft(uuid, jsonb, jsonb, text, text, jsonb, jsonb, jsonb) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) RPC: email_link_message
-- Enforce 1 primary link max; append secondary up to 5
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_link_message(
  p_message_id uuid,
  p_primary_entity_type email_entity_type,
  p_primary_entity_id uuid,
  p_secondary_entities jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_sec jsonb;
  v_etype email_entity_type;
  v_eid uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  UPDATE public.email_entity_links_core SET unlinked_at = now(), unlinked_by_user_id = auth.uid()
  WHERE message_id = p_message_id AND link_role = 'primary' AND unlinked_at IS NULL;

  INSERT INTO public.email_entity_links_core (tenant_id, message_id, link_role, entity_type, entity_id, confidence, linked_by_user_id)
  VALUES (v_tenant_id, p_message_id, 'primary', p_primary_entity_type, p_primary_entity_id, 1.000, auth.uid());

  v_sec := COALESCE(p_secondary_entities, '[]'::jsonb);
  IF jsonb_array_length(v_sec) > 5 THEN
    v_sec := (SELECT jsonb_agg(elem) FROM jsonb_array_elements(v_sec) WITH ORDINALITY arr(elem, ord) WHERE ord <= 5);
  END IF;

  FOR v_etype, v_eid IN
    SELECT (elem->>'entity_type')::email_entity_type, (elem->>'entity_id')::uuid
    FROM jsonb_array_elements(v_sec) AS elem
  LOOP
    IF v_eid IS NOT NULL THEN
      INSERT INTO public.email_entity_links_core (tenant_id, message_id, link_role, entity_type, entity_id, confidence, linked_by_user_id)
      VALUES (v_tenant_id, p_message_id, 'secondary', v_etype, v_eid, 1.000, auth.uid());
    END IF;
  END LOOP;

  UPDATE public.email_messages_core SET status = 'assigned' WHERE id = p_message_id AND tenant_id = v_tenant_id;

  INSERT INTO public.email_audit_core (tenant_id, event_type, message_id, actor_user_id, payload)
  VALUES (v_tenant_id, 'linked', p_message_id, auth.uid(), jsonb_build_object('primary', jsonb_build_object('entity_type', p_primary_entity_type, 'entity_id', p_primary_entity_id)));
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_link_message(uuid, email_entity_type, uuid, jsonb) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) RPC: email_unlink_message
-- Unlink only (soft); if all links removed -> status unassigned
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_unlink_message(
  p_message_id uuid,
  p_link_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_remaining int;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  IF p_link_id IS NOT NULL THEN
    UPDATE public.email_entity_links_core SET unlinked_at = now(), unlinked_by_user_id = auth.uid()
    WHERE id = p_link_id AND message_id = p_message_id AND tenant_id = v_tenant_id AND unlinked_at IS NULL;
  ELSE
    UPDATE public.email_entity_links_core SET unlinked_at = now(), unlinked_by_user_id = auth.uid()
    WHERE message_id = p_message_id AND tenant_id = v_tenant_id AND unlinked_at IS NULL;
  END IF;

  SELECT count(*) INTO v_remaining FROM public.email_entity_links_core
  WHERE message_id = p_message_id AND unlinked_at IS NULL;

  IF v_remaining = 0 THEN
    UPDATE public.email_messages_core SET status = 'unassigned'
    WHERE id = p_message_id AND tenant_id = v_tenant_id AND archived = false;
  END IF;

  INSERT INTO public.email_audit_core (tenant_id, event_type, message_id, actor_user_id, payload)
  VALUES (v_tenant_id, 'unlinked', p_message_id, auth.uid(), jsonb_build_object('reason', p_reason));
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_unlink_message(uuid, uuid, text) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 5) RPC: email_archive_by_entity
-- Mark linked messages archived when entity archived/closed
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_archive_by_entity(
  p_entity_type email_entity_type,
  p_entity_id uuid,
  p_archive_flag boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  UPDATE public.email_messages_core m SET archived = p_archive_flag
  FROM public.email_entity_links_core l
  WHERE l.message_id = m.id AND l.entity_type = p_entity_type AND l.entity_id = p_entity_id
    AND l.tenant_id = v_tenant_id AND l.unlinked_at IS NULL;

  INSERT INTO public.email_audit_core (tenant_id, event_type, actor_user_id, payload)
  VALUES (v_tenant_id, CASE WHEN p_archive_flag THEN 'archived' ELSE 'unarchived' END, auth.uid(),
    jsonb_build_object('entity_type', p_entity_type, 'entity_id', p_entity_id));
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_archive_by_entity(email_entity_type, uuid, boolean) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 6) RPC: email_manual_sync_core
-- Trigger immediate ingestion run (stub - actual sync via app)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_manual_sync_core(p_mailbox_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_mailbox RECORD;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  SELECT id, core_sync_mode FROM public.email_mailboxes_core
  WHERE id = p_mailbox_id AND tenant_id = v_tenant_id INTO v_mailbox;

  IF v_mailbox.id IS NULL THEN RAISE EXCEPTION 'Mailbox not found'; END IF;

  RETURN jsonb_build_object('ok', true, 'mailbox_id', p_mailbox_id, 'sync_triggered', true,
    'note', 'Actual sync runs via app/service; this RPC acknowledges the request.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_manual_sync_core(uuid) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 7) RPC: email_ingest_inbound_message (stub - full MIME parsing in app)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_ingest_inbound_message(
  p_raw_mime text,
  p_mailbox_id uuid,
  p_ingestion_method email_ingestion_method
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_msg_id uuid;
  v_confidence numeric := 0.000;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.email_mailboxes_core WHERE id = p_mailbox_id AND tenant_id = v_tenant_id) THEN
    RAISE EXCEPTION 'Mailbox not found';
  END IF;

  INSERT INTO public.email_messages_core (
    tenant_id, mailbox_id, direction, subject, from_address,
    to_addresses, cc_addresses, bcc_addresses, body_plaintext,
    ingested_via, ingestion_confidence, status
  ) VALUES (
    v_tenant_id, p_mailbox_id, 'inbound',
    COALESCE(substring(p_raw_mime from 'Subject:\s*(.+?)(?:\r?\n|$)'), ''),
    COALESCE(substring(p_raw_mime from 'From:\s*(.+?)(?:\r?\n|$)'), ''),
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
    left(p_raw_mime, 50000),
    p_ingestion_method, v_confidence, 'unassigned'
  )
  RETURNING id INTO v_msg_id;

  RETURN jsonb_build_object('message_id', v_msg_id, 'confidence', v_confidence, 'status', 'unassigned',
    'note', 'Basic extraction only; full MIME parsing should run in app layer.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_ingest_inbound_message(text, uuid, email_ingestion_method) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 8) RPC: email_sync_run_plus (stub)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_sync_run_plus(p_sync_job_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.email_sync_jobs_plus WHERE id = p_sync_job_id AND tenant_id = v_tenant_id) THEN
    RAISE EXCEPTION 'Sync job not found';
  END IF;

  UPDATE public.email_sync_jobs_plus SET status = 'running', last_run_at = now()
  WHERE id = p_sync_job_id AND tenant_id = v_tenant_id;

  RETURN jsonb_build_object('sync_job_id', p_sync_job_id, 'status', 'running',
    'note', 'Actual provider sync runs via app/service.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_sync_run_plus(uuid) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 9) RPC: email_send_direct_plus (stub)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_send_direct_plus(p_draft_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_draft RECORD;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  SELECT id, status FROM public.email_outbound_drafts_core
  WHERE id = p_draft_id AND tenant_id = v_tenant_id INTO v_draft;

  IF v_draft.id IS NULL THEN RAISE EXCEPTION 'Draft not found'; END IF;
  IF v_draft.status != 'previewed' THEN RAISE EXCEPTION 'Draft must be previewed before direct send'; END IF;

  UPDATE public.email_outbound_drafts_core SET status = 'sent_logged'
  WHERE id = p_draft_id AND tenant_id = v_tenant_id;

  RETURN jsonb_build_object('draft_id', p_draft_id, 'status', 'sent_logged',
    'note', 'Actual send via provider/SMTP runs in app layer.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_send_direct_plus(uuid) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 10) RPC: email_ocr_process_attachment_plus (stub)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.email_ocr_process_attachment_plus(p_attachment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_result_id uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.email_attachments_core WHERE id = p_attachment_id AND tenant_id = v_tenant_id) THEN
    RAISE EXCEPTION 'Attachment not found';
  END IF;

  INSERT INTO public.email_ocr_results_plus (tenant_id, attachment_id, engine, status, extracted_json)
  VALUES (v_tenant_id, p_attachment_id, 'stub', 'queued', '{}'::jsonb)
  RETURNING id INTO v_result_id;

  RETURN jsonb_build_object('ocr_result_id', v_result_id, 'status', 'queued',
    'note', 'Actual OCR runs via app/service.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.email_ocr_process_attachment_plus(uuid) TO authenticated;
