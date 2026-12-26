-- =====================================================
-- MAIL: Auto-Linking-Engine (Phase 5)
-- SECURITY-DEFINER-Funktionen erledigen alle Cross-Schema-Lookups
-- (finance/crm/public) — die Rolle mail_service behaelt nur mail-Grants.
-- Stufen (erster sicherer Treffer wird primary, weitere secondary):
--   1. Thread-Vererbung             confidence 0.98
--   2. Belegnummern in Subject/Body 0.95
--   3. Absender exakt (Kontakte)    0.90
--   4. Firmendomaene                0.75
--   5. Mandanten-Regeln (email_rules)
-- Schwellwerte aus mail.email_settings:
--   >= auto_assign_min_confidence  -> aktiver Link
--   >= suggest_min_confidence      -> Vorschlag (is_suggestion=true)
-- Kein Treffer -> Event unknown_sender.
-- =====================================================

BEGIN;

-- Interner Helper: legt Link oder Vorschlag an (idempotent).
-- Rueckgabe: 1 wenn etwas angelegt wurde, sonst 0.
CREATE OR REPLACE FUNCTION mail._autolink_add(
  p_tenant_id uuid,
  p_message_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_confidence numeric,
  p_source mail.link_source,
  p_auto_threshold numeric,
  p_suggest_threshold numeric,
  INOUT io_has_primary boolean,
  OUT o_created int
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
BEGIN
  o_created := 0;

  IF EXISTS (
    SELECT 1 FROM mail.email_entity_links l
     WHERE l.message_id = p_message_id AND l.entity_type = p_entity_type
       AND l.entity_id = p_entity_id AND l.unlinked_at IS NULL
  ) THEN
    RETURN;
  END IF;

  IF p_confidence >= p_auto_threshold THEN
    INSERT INTO mail.email_entity_links (tenant_id, message_id, entity_type, entity_id, link_role, confidence, source, is_suggestion)
    VALUES (p_tenant_id, p_message_id, p_entity_type, p_entity_id,
            CASE WHEN io_has_primary THEN 'secondary'::mail.link_role ELSE 'primary'::mail.link_role END,
            p_confidence, p_source, false);
    io_has_primary := true;
    o_created := 1;
    INSERT INTO mail.email_events (tenant_id, message_id, event_type, payload)
    VALUES (p_tenant_id, p_message_id, 'email_linked',
            jsonb_build_object('entity_type', p_entity_type, 'entity_id', p_entity_id,
                               'confidence', p_confidence, 'source', p_source::text, 'auto', true));
  ELSIF p_confidence >= p_suggest_threshold THEN
    INSERT INTO mail.email_entity_links (tenant_id, message_id, entity_type, entity_id, link_role, confidence, source, is_suggestion)
    VALUES (p_tenant_id, p_message_id, p_entity_type, p_entity_id, 'secondary', p_confidence, p_source, true);
    o_created := 1;
  END IF;
END;
$$;
-- Nur intern (wird von mail.autolink_message aufgerufen)
REVOKE ALL ON FUNCTION mail._autolink_add(uuid, uuid, text, uuid, numeric, mail.link_source, numeric, numeric, boolean) FROM PUBLIC;

CREATE OR REPLACE FUNCTION mail.autolink_message(p_message_id uuid)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_msg record;
  v_auto numeric := 0.900;
  v_suggest numeric := 0.700;
  v_text text;
  v_from_domain text;
  v_created int := 0;
  v_result record;
  v_has_primary boolean;
  v_candidate record;
  v_target record;
  v_row record;
  v_sql text;
  v_freemail text[] := ARRAY['gmail.com','googlemail.com','outlook.com','outlook.de','hotmail.com','hotmail.de','web.de','gmx.de','gmx.net','gmx.at','yahoo.com','yahoo.de','icloud.com','t-online.de','aol.com','proton.me','protonmail.com','mail.de','freenet.de'];
BEGIN
  SELECT m.tenant_id, m.thread_id, m.subject, m.from_address, m.body_text, m.direction, m.link_status
    INTO v_msg
    FROM mail.email_messages m
   WHERE m.id = p_message_id;
  IF v_msg.tenant_id IS NULL THEN RETURN 0; END IF;
  v_tenant_id := v_msg.tenant_id;

  SELECT s.auto_assign_min_confidence, s.suggest_min_confidence
    INTO v_candidate
    FROM mail.email_settings s WHERE s.tenant_id = v_tenant_id;
  IF FOUND THEN
    v_auto := v_candidate.auto_assign_min_confidence;
    v_suggest := v_candidate.suggest_min_confidence;
  END IF;

  v_text := left(COALESCE(v_msg.subject, '') || ' ' || COALESCE(v_msg.body_text, ''), 20000);
  v_from_domain := lower(split_part(COALESCE(v_msg.from_address, ''), '@', 2));
  v_has_primary := EXISTS (
    SELECT 1 FROM mail.email_entity_links l
     WHERE l.message_id = p_message_id AND l.link_role = 'primary'
       AND l.is_suggestion = false AND l.unlinked_at IS NULL
  );

  -- Stufe 1: Thread-Vererbung
  IF v_msg.thread_id IS NOT NULL THEN
    FOR v_candidate IN
      SELECT DISTINCT l.entity_type, l.entity_id
        FROM mail.email_entity_links l
        JOIN mail.email_messages m2 ON m2.id = l.message_id
       WHERE m2.thread_id = v_msg.thread_id AND l.message_id <> p_message_id
         AND l.is_suggestion = false AND l.unlinked_at IS NULL
    LOOP
      SELECT * INTO v_result FROM mail._autolink_add(
        v_tenant_id, p_message_id, v_candidate.entity_type, v_candidate.entity_id,
        0.980, 'thread', v_auto, v_suggest, v_has_primary);
      v_has_primary := v_result.io_has_primary;
      v_created := v_created + v_result.o_created;
    END LOOP;
  END IF;

  -- Stufe 2: Belegnummern (Registry number_column, dynamisch)
  FOR v_target IN
    SELECT t.entity_type, t.target_schema, t.target_table, t.number_column
      FROM mail.entity_link_targets t
     WHERE t.enabled AND t.number_column IS NOT NULL
  LOOP
    BEGIN
      v_sql := format(
        'SELECT r.id FROM %I.%I r
          WHERE r.tenant_id = $1 AND r.%I IS NOT NULL AND length(r.%I::text) >= 4
            AND position(lower(r.%I::text) IN lower($2)) > 0
          LIMIT 3',
        v_target.target_schema, v_target.target_table,
        v_target.number_column, v_target.number_column, v_target.number_column
      );
      FOR v_row IN EXECUTE v_sql USING v_tenant_id, v_text
      LOOP
        SELECT * INTO v_result FROM mail._autolink_add(
          v_tenant_id, p_message_id, v_target.entity_type, v_row.id,
          0.950, 'number_match', v_auto, v_suggest, v_has_primary);
        v_has_primary := v_result.io_has_primary;
        v_created := v_created + v_result.o_created;
      END LOOP;
    EXCEPTION WHEN undefined_table OR undefined_column THEN
      NULL; -- Registry-Eintrag passt nicht zur DB — ueberspringen
    END;
  END LOOP;

  -- Stufe 3: Absender exakt (nur inbound)
  IF v_msg.from_address IS NOT NULL AND v_msg.direction = 'inbound' THEN
    FOR v_candidate IN
      SELECT * FROM (
        SELECT 'customer'::text AS entity_type, cc.customer_id AS entity_id
          FROM finance.customer_contacts cc
         WHERE cc.tenant_id = v_tenant_id AND lower(cc.email) = lower(v_msg.from_address)
        UNION ALL
        SELECT 'supplier', vc.vendor_id
          FROM finance.vendor_contacts vc
         WHERE vc.tenant_id = v_tenant_id AND lower(vc.email) = lower(v_msg.from_address)
        UNION ALL
        SELECT 'lead', l.id
          FROM crm.leads l
         WHERE l.tenant_id = v_tenant_id AND lower(l.email) = lower(v_msg.from_address)
      ) matches LIMIT 5
    LOOP
      SELECT * INTO v_result FROM mail._autolink_add(
        v_tenant_id, p_message_id, v_candidate.entity_type, v_candidate.entity_id,
        0.900, 'sender_match', v_auto, v_suggest, v_has_primary);
      v_has_primary := v_result.io_has_primary;
      v_created := v_created + v_result.o_created;
    END LOOP;
  END IF;

  -- Stufe 4: Firmendomaene (keine Freemailer)
  IF v_msg.direction = 'inbound' AND v_from_domain <> '' AND NOT (v_from_domain = ANY(v_freemail)) THEN
    FOR v_candidate IN
      SELECT * FROM (
        SELECT DISTINCT 'customer'::text AS entity_type, cc.customer_id AS entity_id
          FROM finance.customer_contacts cc
         WHERE cc.tenant_id = v_tenant_id
           AND lower(split_part(cc.email, '@', 2)) = v_from_domain
        UNION
        SELECT DISTINCT 'supplier', vc.vendor_id
          FROM finance.vendor_contacts vc
         WHERE vc.tenant_id = v_tenant_id
           AND lower(split_part(vc.email, '@', 2)) = v_from_domain
      ) matches LIMIT 3
    LOOP
      SELECT * INTO v_result FROM mail._autolink_add(
        v_tenant_id, p_message_id, v_candidate.entity_type, v_candidate.entity_id,
        0.750, 'domain_match', v_auto, v_suggest, v_has_primary);
      v_has_primary := v_result.io_has_primary;
      v_created := v_created + v_result.o_created;
    END LOOP;
  END IF;

  -- Stufe 5: Mandanten-Regeln
  FOR v_candidate IN
    SELECT r.rule_type, r.match_json, r.action_json
      FROM mail.email_rules r
     WHERE r.tenant_id = v_tenant_id AND r.enabled
     ORDER BY r.priority
  LOOP
    IF (
         (v_candidate.rule_type = 'domain_match'
          AND lower(COALESCE(v_candidate.match_json->>'domain', '')) = v_from_domain)
      OR (v_candidate.rule_type = 'keyword_match'
          AND COALESCE(v_candidate.match_json->>'keyword', '') <> ''
          AND position(lower(v_candidate.match_json->>'keyword') IN lower(v_text)) > 0)
    ) AND (v_candidate.action_json->>'entity_id') IS NOT NULL THEN
      SELECT * INTO v_result FROM mail._autolink_add(
        v_tenant_id, p_message_id,
        COALESCE(v_candidate.action_json->>'entity_type', 'customer'),
        (v_candidate.action_json->>'entity_id')::uuid,
        COALESCE((v_candidate.action_json->>'confidence')::numeric, 0.950),
        'rule', v_auto, v_suggest, v_has_primary);
      v_has_primary := v_result.io_has_primary;
      v_created := v_created + v_result.o_created;
    END IF;
  END LOOP;

  -- Nachricht-Status + unknown_sender
  IF EXISTS (
    SELECT 1 FROM mail.email_entity_links l
     WHERE l.message_id = p_message_id AND l.is_suggestion = false AND l.unlinked_at IS NULL
  ) THEN
    UPDATE mail.email_messages SET link_status = 'linked' WHERE id = p_message_id;
  ELSIF EXISTS (
    SELECT 1 FROM mail.email_entity_links l
     WHERE l.message_id = p_message_id AND l.is_suggestion = true AND l.unlinked_at IS NULL
  ) THEN
    UPDATE mail.email_messages SET link_status = 'suggested' WHERE id = p_message_id;
  ELSIF v_msg.direction = 'inbound' AND v_msg.link_status = 'unassigned' THEN
    INSERT INTO mail.email_events (tenant_id, message_id, event_type, payload)
    VALUES (v_tenant_id, p_message_id, 'unknown_sender',
            jsonb_build_object('from', v_msg.from_address, 'subject', v_msg.subject));
  END IF;

  RETURN v_created;
END;
$$;
GRANT EXECUTE ON FUNCTION mail.autolink_message(uuid) TO authenticated, mail_service, service_role;

COMMIT;
