-- =====================================================
-- MAIL: API-RPCs (Phase 4)
-- queue_send: Versand einreihen (authenticated darf mail.jobs nicht direkt
--             schreiben — die RPC prueft Nachricht + Mailbox-Zugriff).
-- search_link_targets: generische Suche ueber die Registry fuer das
--             EntityLinkPanel (SECURITY DEFINER, tenant-scoped).
-- resolve_link_labels: Anzeige-Labels fuer bestehende Links.
-- =====================================================

BEGIN;

CREATE OR REPLACE FUNCTION mail.queue_send(p_message_id uuid)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_account_id uuid;
  v_is_draft boolean;
  v_job_id bigint;
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  SELECT account_id, is_draft INTO v_account_id, v_is_draft
    FROM mail.email_messages
   WHERE id = p_message_id AND tenant_id = v_tenant_id AND direction = 'outbound';
  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Message not found or not outbound';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM mail.email_recipients r WHERE r.message_id = p_message_id AND r.kind = 'to'
  ) THEN
    RAISE EXCEPTION 'Message has no recipients';
  END IF;

  UPDATE mail.email_messages
     SET is_draft = false, send_status = 'queued', send_error = NULL
   WHERE id = p_message_id AND tenant_id = v_tenant_id;

  INSERT INTO mail.jobs (tenant_id, account_id, job_type, payload, priority)
  VALUES (v_tenant_id, v_account_id, 'message.send', jsonb_build_object('messageId', p_message_id), 10)
  RETURNING id INTO v_job_id;

  RETURN v_job_id;
END;
$$;
GRANT EXECUTE ON FUNCTION mail.queue_send(uuid) TO authenticated, service_role;

-- Suche verknuepfbarer Objekte ueber die Registry (fuer Add-Link-Combobox)
CREATE OR REPLACE FUNCTION mail.search_link_targets(p_entity_type text, p_query text, p_limit int DEFAULT 20)
RETURNS TABLE (entity_id uuid, label text, number_value text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_target mail.entity_link_targets%ROWTYPE;
  v_sql text;
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  SELECT * INTO v_target FROM mail.entity_link_targets t
   WHERE t.entity_type = p_entity_type AND t.enabled;
  IF v_target.entity_type IS NULL THEN
    RAISE EXCEPTION 'Unknown or disabled entity_type: %', p_entity_type;
  END IF;

  -- Identifier stammen ausschliesslich aus der Registry (kein User-Input),
  -- Werte werden parametrisiert uebergeben.
  v_sql := format(
    'SELECT t.id, t.%I::text, %s FROM %I.%I t
      WHERE t.tenant_id = $1 AND (t.%I::text ILIKE $2 %s)
      ORDER BY t.%I LIMIT $3',
    v_target.display_column,
    CASE WHEN v_target.number_column IS NOT NULL
         THEN format('t.%I::text', v_target.number_column)
         ELSE 'NULL::text' END,
    v_target.target_schema,
    v_target.target_table,
    v_target.display_column,
    CASE WHEN v_target.number_column IS NOT NULL
         THEN format('OR t.%I::text ILIKE $2', v_target.number_column)
         ELSE '' END,
    v_target.display_column
  );

  RETURN QUERY EXECUTE v_sql USING v_tenant_id, '%' || COALESCE(p_query, '') || '%', LEAST(GREATEST(p_limit, 1), 50);
END;
$$;
GRANT EXECUTE ON FUNCTION mail.search_link_targets(text, text, int) TO authenticated, service_role;

-- Labels fuer bestehende Links aufloesen (EntityLinkPanel-Anzeige)
CREATE OR REPLACE FUNCTION mail.resolve_link_labels(p_links jsonb)
RETURNS TABLE (entity_type text, entity_id uuid, label text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_target mail.entity_link_targets%ROWTYPE;
  v_type text;
  v_ids uuid[];
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  FOR v_type IN SELECT DISTINCT elem->>'entity_type' FROM jsonb_array_elements(p_links) elem
  LOOP
    SELECT * INTO v_target FROM mail.entity_link_targets t
     WHERE t.entity_type = v_type AND t.enabled;
    CONTINUE WHEN v_target.entity_type IS NULL;

    SELECT array_agg((elem->>'entity_id')::uuid) INTO v_ids
      FROM jsonb_array_elements(p_links) elem
     WHERE elem->>'entity_type' = v_type;

    RETURN QUERY EXECUTE format(
      'SELECT %L::text, t.id, t.%I::text FROM %I.%I t WHERE t.tenant_id = $1 AND t.id = ANY($2)',
      v_type, v_target.display_column, v_target.target_schema, v_target.target_table
    ) USING v_tenant_id, v_ids;
  END LOOP;
END;
$$;
GRANT EXECUTE ON FUNCTION mail.resolve_link_labels(jsonb) TO authenticated, service_role;

COMMIT;
