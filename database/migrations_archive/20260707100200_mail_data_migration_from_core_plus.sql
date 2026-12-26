-- =====================================================
-- MAIL: Datenmigration email_*_core/_plus -> mail.* + neue RPCs
-- IDs werden beibehalten (mailbox->account, message, attachment, link),
-- damit keine Mapping-Tabellen noetig sind.
-- Legacy mail_identities/mail_provider_connections werden NICHT migriert:
-- reine Metadaten ohne Credentials/Provider-Bindung, kein aktiver Nutzer.
-- =====================================================

BEGIN;

-- ─────────────────────────────────────────────────────
-- 1) Registry-Seed: verknuepfbare Geschaeftsobjekte
-- ─────────────────────────────────────────────────────
INSERT INTO mail.entity_link_targets
  (entity_type, target_schema, target_table, display_column, number_column, detail_route, label_key, enabled, sort_order)
VALUES
  ('customer',        'finance', 'customers',         'name',           'customer_number', '/dashboard/finance/finance-core-customers/{id}', 'mail.entity.customer',        true,  10),
  ('supplier',        'finance', 'vendors',           'name',           'vendor_number',   '/dashboard/finance/finance-core-vendors/{id}',   'mail.entity.supplier',        true,  20),
  ('lead',            'crm',     'leads',             'company',        NULL,              '/dashboard/crm/leads/{id}',                      'mail.entity.lead',            true,  30),
  ('customer_contact','finance', 'customer_contacts', 'name',           NULL,              NULL,                                             'mail.entity.customerContact', true,  40),
  ('vendor_contact',  'finance', 'vendor_contacts',   'name',           NULL,              NULL,                                             'mail.entity.vendorContact',   true,  50),
  ('project',         'public',  'projects',          'name',           'code',            '/dashboard/projects/{id}',                       'mail.entity.project',         true,  60),
  ('task',            'public',  'tenant_tasks',      'title',          NULL,              NULL,                                             'mail.entity.task',            true,  70),
  ('ticket',          'public',  'tenant_tasks',      'title',          NULL,              NULL,                                             'mail.entity.ticket',          true,  80),
  ('offer',           'finance', 'offers',            'offer_number',   'offer_number',    NULL,                                             'mail.entity.offer',           true,  90),
  ('order',           'finance', 'orders',            'order_number',   'order_number',    NULL,                                             'mail.entity.order',           true, 100),
  ('invoice',         'finance', 'invoices',          'invoice_number', 'invoice_number',  NULL,                                             'mail.entity.invoice',         true, 110),
  ('document',        'core',    'documents',         'title',          NULL,              NULL,                                             'mail.entity.document',        true, 120),
  -- Zukuenftige Module: Platzhalter, per UPDATE aktivierbar
  ('company',          NULL, NULL, NULL, NULL, NULL, 'mail.entity.company',         false, 200),
  ('contract',         NULL, NULL, NULL, NULL, NULL, 'mail.entity.contract',        false, 210),
  ('service_case',     NULL, NULL, NULL, NULL, NULL, 'mail.entity.serviceCase',     false, 220),
  ('appointment',      NULL, NULL, NULL, NULL, NULL, 'mail.entity.appointment',     false, 230),
  ('purchase_order',   NULL, NULL, NULL, NULL, NULL, 'mail.entity.purchaseOrder',   false, 240),
  ('inventory_item',   NULL, NULL, NULL, NULL, NULL, 'mail.entity.inventoryItem',   false, 250),
  ('production_order', NULL, NULL, NULL, NULL, NULL, 'mail.entity.productionOrder', false, 260),
  ('machine',          NULL, NULL, NULL, NULL, NULL, 'mail.entity.machine',         false, 270),
  ('qm_record',        NULL, NULL, NULL, NULL, NULL, 'mail.entity.qmRecord',        false, 280)
ON CONFLICT (entity_type) DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 2) Count-Report vor Migration (Risiko-Check aus dem Plan)
-- ─────────────────────────────────────────────────────
DO $$
DECLARE
  v_mailboxes int; v_messages int; v_links int; v_drafts int;
BEGIN
  SELECT count(*) INTO v_mailboxes FROM public.email_mailboxes_core;
  SELECT count(*) INTO v_messages FROM public.email_messages_core;
  SELECT count(*) INTO v_links FROM public.email_entity_links_core;
  SELECT count(*) INTO v_drafts FROM public.email_outbound_drafts_core;
  RAISE NOTICE 'mail migration source counts: mailboxes=%, messages=%, links=%, drafts=%',
    v_mailboxes, v_messages, v_links, v_drafts;
END
$$;

-- ─────────────────────────────────────────────────────
-- 3) Mailboxen -> Accounts (ID bleibt erhalten)
-- ─────────────────────────────────────────────────────
INSERT INTO mail.email_accounts (
  id, tenant_id, kind, provider, display_name, email_address,
  target_mailbox_address, auth_method, sync_enabled, sync_mode,
  default_reply_to_address, signature_html, status, created_by, created_at, updated_at
)
SELECT
  m.id,
  m.tenant_id,
  CASE m.mailbox_type WHEN 'shared' THEN 'shared'::mail.account_kind ELSE 'personal'::mail.account_kind END,
  CASE m.provider_type
    WHEN 'google_workspace_gmail' THEN 'google_gmail'::mail.provider_type
    WHEN 'microsoft365_graph' THEN 'microsoft365_graph'::mail.provider_type
    ELSE 'imap_smtp'::mail.provider_type
  END,
  m.label,
  COALESCE(m.default_from_address, m.shared_mailbox_address, m.logging_address),
  m.shared_mailbox_address,
  'basic',
  false,          -- Sync war im Altmodell nie aktiv; Aktivierung nach Provider-Setup
  'manual',
  m.default_reply_to_address,
  m.signature_text,
  'disabled',
  m.owner_user_id,
  m.created_at,
  m.updated_at
FROM public.email_mailboxes_core m
ON CONFLICT DO NOTHING;

-- Owner als Mailbox-Mitglied uebernehmen
INSERT INTO mail.email_account_members (tenant_id, account_id, user_id, role)
SELECT m.tenant_id, m.id, m.owner_user_id, 'owner'
FROM public.email_mailboxes_core m
WHERE m.owner_user_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 4) Messages (ID bleibt erhalten)
-- ─────────────────────────────────────────────────────
INSERT INTO mail.email_messages (
  id, tenant_id, account_id, direction, is_draft, provider_message_id, internet_message_id,
  subject, from_address, body_html, body_text, sent_at, received_at,
  is_archived, link_status, has_attachments, size_bytes, created_at, updated_at
)
SELECT
  msg.id, msg.tenant_id, msg.mailbox_id,
  CASE msg.direction WHEN 'outbound' THEN 'outbound'::mail.direction ELSE 'inbound'::mail.direction END,
  false,
  msg.provider_message_id, msg.internet_message_id,
  msg.subject, msg.from_address,
  msg.body_html_sanitized, msg.body_plaintext,
  msg.sent_at, msg.received_at,
  msg.archived,
  CASE WHEN msg.status IN ('assigned', 'done') THEN 'linked' ELSE 'unassigned' END,
  msg.has_attachments, msg.attachment_total_bytes,
  msg.created_at, msg.updated_at
FROM public.email_messages_core msg
ON CONFLICT DO NOTHING;

-- Empfaenger aus jsonb-Spalten expandieren (Strings oder {address,name}-Objekte)
INSERT INTO mail.email_recipients (tenant_id, message_id, kind, address, name, position)
SELECT msg.tenant_id, msg.id, r.kind,
  CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'address' ELSE trim(both '"' from r.elem::text) END,
  CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'name' ELSE NULL END,
  r.ord - 1
FROM public.email_messages_core msg
CROSS JOIN LATERAL (
  SELECT 'to' AS kind, elem, ord FROM jsonb_array_elements(msg.to_addresses) WITH ORDINALITY t(elem, ord)
  UNION ALL
  SELECT 'cc', elem, ord FROM jsonb_array_elements(msg.cc_addresses) WITH ORDINALITY c(elem, ord)
  UNION ALL
  SELECT 'bcc', elem, ord FROM jsonb_array_elements(msg.bcc_addresses) WITH ORDINALITY b(elem, ord)
) r
WHERE (CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'address' ELSE trim(both '"' from r.elem::text) END) IS NOT NULL
  AND length(CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'address' ELSE trim(both '"' from r.elem::text) END) > 0;

INSERT INTO mail.email_recipients (tenant_id, message_id, kind, address)
SELECT msg.tenant_id, msg.id, 'reply_to', msg.reply_to_address
FROM public.email_messages_core msg
WHERE msg.reply_to_address IS NOT NULL;

-- ─────────────────────────────────────────────────────
-- 5) Outbound-Drafts -> Messages (Drafts sind Messages)
-- ─────────────────────────────────────────────────────
INSERT INTO mail.email_messages (
  id, tenant_id, account_id, direction, is_draft, subject, from_address,
  body_html, body_text, send_status, created_at, updated_at
)
SELECT
  d.id, d.tenant_id, d.mailbox_id, 'outbound'::mail.direction,
  (d.status NOT IN ('sent_logged')),
  d.subject, d.from_address, d.body_html, d.body_plaintext,
  CASE d.status
    WHEN 'sent_logged' THEN 'sent'::mail.send_status
    WHEN 'cancelled' THEN 'cancelled'::mail.send_status
    ELSE NULL
  END,
  d.created_at, d.updated_at
FROM public.email_outbound_drafts_core d
ON CONFLICT DO NOTHING;

INSERT INTO mail.email_recipients (tenant_id, message_id, kind, address, name, position)
SELECT d.tenant_id, d.id, r.kind,
  CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'address' ELSE trim(both '"' from r.elem::text) END,
  CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'name' ELSE NULL END,
  r.ord - 1
FROM public.email_outbound_drafts_core d
CROSS JOIN LATERAL (
  SELECT 'to' AS kind, elem, ord FROM jsonb_array_elements(d.to_addresses) WITH ORDINALITY t(elem, ord)
  UNION ALL
  SELECT 'cc', elem, ord FROM jsonb_array_elements(d.cc_addresses) WITH ORDINALITY c(elem, ord)
  UNION ALL
  SELECT 'bcc', elem, ord FROM jsonb_array_elements(d.bcc_addresses) WITH ORDINALITY b(elem, ord)
) r
WHERE (CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'address' ELSE trim(both '"' from r.elem::text) END) IS NOT NULL
  AND length(CASE WHEN jsonb_typeof(r.elem) = 'object' THEN r.elem->>'address' ELSE trim(both '"' from r.elem::text) END) > 0;

-- ─────────────────────────────────────────────────────
-- 6) Attachments (ID bleibt erhalten)
-- ─────────────────────────────────────────────────────
INSERT INTO mail.email_attachments (
  id, tenant_id, message_id, filename, content_type, size_bytes, sha256,
  storage_bucket, storage_path, download_status, created_at
)
SELECT
  a.id, a.tenant_id, a.message_id, a.file_name, a.mime_type, a.size_bytes, a.checksum_sha256,
  a.storage_bucket, a.storage_key, 'stored', a.created_at
FROM public.email_attachments_core a
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 7) Entity-Links (ID bleibt erhalten; Enum -> text)
-- ─────────────────────────────────────────────────────
INSERT INTO mail.email_entity_links (
  id, tenant_id, message_id, entity_type, entity_id, link_role, confidence,
  source, created_by, created_at, unlinked_at, unlinked_by
)
SELECT
  l.id, l.tenant_id, l.message_id, l.entity_type::text, l.entity_id,
  CASE l.link_role WHEN 'primary' THEN 'primary'::mail.link_role ELSE 'secondary'::mail.link_role END,
  l.confidence, 'manual'::mail.link_source,
  l.linked_by_user_id, l.linked_at, l.unlinked_at, l.unlinked_by_user_id
FROM public.email_entity_links_core l
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 8) Settings, Rules, Audit/Events
-- ─────────────────────────────────────────────────────
INSERT INTO mail.email_settings (tenant_id, auto_assign_min_confidence, suggest_min_confidence, max_attachment_size_mb, archive_on_entity_close, unlink_only_default, created_at, updated_at)
SELECT s.tenant_id, s.auto_assign_min_confidence, s.suggest_min_confidence, s.max_attachment_size_mb, s.archive_on_project_close, s.unlink_only_default, s.created_at, s.updated_at
FROM public.email_settings_core s
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO mail.email_rules (id, tenant_id, enabled, rule_type, match_json, action_json, priority, created_by, created_at, updated_at)
SELECT r.id, r.tenant_id, r.enabled, r.rule_type::text, r.match_json, r.action_json, r.priority, r.created_by_user_id, r.created_at, r.updated_at
FROM public.email_rules_core r
ON CONFLICT DO NOTHING;

INSERT INTO mail.email_events (tenant_id, message_id, event_type, actor_user_id, payload, created_at)
SELECT a.tenant_id, a.message_id,
  CASE a.event_type::text
    WHEN 'linked' THEN 'email_linked'
    WHEN 'unlinked' THEN 'email_unlinked'
    WHEN 'archived' THEN 'email_archived'
    WHEN 'unarchived' THEN 'email_unarchived'
    ELSE a.event_type::text
  END,
  a.actor_user_id, a.payload, a.created_at
FROM public.email_audit_core a;

INSERT INTO mail.email_events (tenant_id, event_type, actor_user_id, payload, created_at)
SELECT p.tenant_id, p.event_type, p.actor_user_id, p.payload, p.created_at
FROM public.email_audit_plus p;

INSERT INTO mail.email_events (tenant_id, message_id, event_type, payload, created_at)
SELECT d.tenant_id, d.message_id, 'delivery_' || d.event_type::text, d.payload, d.event_at
FROM public.email_delivery_events_plus d;

-- ─────────────────────────────────────────────────────
-- 9) Neue RPCs (ersetzen public.email_* Funktionen)
-- ─────────────────────────────────────────────────────

-- Verknuepfen: 1 aktiver Primary, beliebige Secondary (Registry-validiert)
CREATE OR REPLACE FUNCTION mail.link_message(
  p_message_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_link_role text DEFAULT 'primary',
  p_secondary_entities jsonb DEFAULT '[]'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_elem jsonb;
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  IF NOT EXISTS (SELECT 1 FROM mail.entity_link_targets t WHERE t.entity_type = p_entity_type AND t.enabled) THEN
    RAISE EXCEPTION 'Unknown or disabled entity_type: %', p_entity_type;
  END IF;

  IF p_link_role = 'primary' THEN
    UPDATE mail.email_entity_links
       SET unlinked_at = now(), unlinked_by = auth.uid()
     WHERE message_id = p_message_id AND tenant_id = v_tenant_id
       AND link_role = 'primary' AND is_suggestion = false AND unlinked_at IS NULL;
  END IF;

  INSERT INTO mail.email_entity_links (tenant_id, message_id, entity_type, entity_id, link_role, confidence, source, created_by)
  VALUES (v_tenant_id, p_message_id, p_entity_type, p_entity_id,
          CASE WHEN p_link_role = 'primary' THEN 'primary'::mail.link_role ELSE 'secondary'::mail.link_role END,
          1.000, 'manual', auth.uid())
  ON CONFLICT DO NOTHING;

  FOR v_elem IN SELECT elem FROM jsonb_array_elements(COALESCE(p_secondary_entities, '[]'::jsonb)) AS s(elem)
  LOOP
    IF (v_elem->>'entity_id') IS NOT NULL
       AND EXISTS (SELECT 1 FROM mail.entity_link_targets t WHERE t.entity_type = v_elem->>'entity_type' AND t.enabled) THEN
      INSERT INTO mail.email_entity_links (tenant_id, message_id, entity_type, entity_id, link_role, confidence, source, created_by)
      VALUES (v_tenant_id, p_message_id, v_elem->>'entity_type', (v_elem->>'entity_id')::uuid, 'secondary', 1.000, 'manual', auth.uid())
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  UPDATE mail.email_messages SET link_status = 'linked'
   WHERE id = p_message_id AND tenant_id = v_tenant_id;

  INSERT INTO mail.email_events (tenant_id, message_id, event_type, actor_user_id, payload)
  VALUES (v_tenant_id, p_message_id, 'email_linked', auth.uid(),
          jsonb_build_object('entity_type', p_entity_type, 'entity_id', p_entity_id, 'link_role', p_link_role));
END;
$$;
GRANT EXECUTE ON FUNCTION mail.link_message(uuid, text, uuid, text, jsonb) TO authenticated, mail_service, service_role;

-- Soft-Unlink (einzelner Link oder alle)
CREATE OR REPLACE FUNCTION mail.unlink_message(
  p_message_id uuid,
  p_link_id uuid DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_remaining int;
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  UPDATE mail.email_entity_links
     SET unlinked_at = now(), unlinked_by = auth.uid()
   WHERE message_id = p_message_id AND tenant_id = v_tenant_id AND unlinked_at IS NULL
     AND (p_link_id IS NULL OR id = p_link_id);

  SELECT count(*) INTO v_remaining
    FROM mail.email_entity_links
   WHERE message_id = p_message_id AND tenant_id = v_tenant_id
     AND unlinked_at IS NULL AND is_suggestion = false;

  IF v_remaining = 0 THEN
    UPDATE mail.email_messages SET link_status = 'unassigned'
     WHERE id = p_message_id AND tenant_id = v_tenant_id;
  END IF;

  INSERT INTO mail.email_events (tenant_id, message_id, event_type, actor_user_id, payload)
  VALUES (v_tenant_id, p_message_id, 'email_unlinked', auth.uid(), jsonb_build_object('reason', p_reason, 'link_id', p_link_id));
END;
$$;
GRANT EXECUTE ON FUNCTION mail.unlink_message(uuid, uuid, text) TO authenticated, mail_service, service_role;

-- Archivieren bei Objekt-Abschluss (Links bleiben erhalten)
CREATE OR REPLACE FUNCTION mail.archive_by_entity(
  p_entity_type text,
  p_entity_id uuid,
  p_archive_flag boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  UPDATE mail.email_messages m
     SET is_archived = p_archive_flag
    FROM mail.email_entity_links l
   WHERE l.message_id = m.id
     AND l.entity_type = p_entity_type AND l.entity_id = p_entity_id
     AND l.tenant_id = v_tenant_id AND m.tenant_id = v_tenant_id
     AND l.unlinked_at IS NULL;

  INSERT INTO mail.email_events (tenant_id, event_type, actor_user_id, payload)
  VALUES (v_tenant_id,
          CASE WHEN p_archive_flag THEN 'email_archived' ELSE 'email_unarchived' END,
          auth.uid(),
          jsonb_build_object('entity_type', p_entity_type, 'entity_id', p_entity_id));
END;
$$;
GRANT EXECUTE ON FUNCTION mail.archive_by_entity(text, uuid, boolean) TO authenticated, mail_service, service_role;

-- Draft anlegen (Compose): Message + Recipients in einem Aufruf
CREATE OR REPLACE FUNCTION mail.create_draft(
  p_account_id uuid,
  p_to jsonb DEFAULT '[]'::jsonb,
  p_cc jsonb DEFAULT '[]'::jsonb,
  p_bcc jsonb DEFAULT '[]'::jsonb,
  p_subject text DEFAULT '',
  p_body_html text DEFAULT NULL,
  p_body_text text DEFAULT NULL,
  p_in_reply_to_message_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_message_id uuid;
  v_reply_internet_id text;
  v_thread_id uuid;
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  IF NOT EXISTS (SELECT 1 FROM mail.email_accounts a WHERE a.id = p_account_id AND a.tenant_id = v_tenant_id) THEN
    RAISE EXCEPTION 'Unknown account';
  END IF;

  IF p_in_reply_to_message_id IS NOT NULL THEN
    SELECT internet_message_id, thread_id INTO v_reply_internet_id, v_thread_id
      FROM mail.email_messages
     WHERE id = p_in_reply_to_message_id AND tenant_id = v_tenant_id;
  END IF;

  INSERT INTO mail.email_messages (tenant_id, account_id, thread_id, direction, is_draft, subject, body_html, body_text, in_reply_to)
  VALUES (v_tenant_id, p_account_id, v_thread_id, 'outbound', true, COALESCE(p_subject, ''), p_body_html, p_body_text, v_reply_internet_id)
  RETURNING id INTO v_message_id;

  INSERT INTO mail.email_recipients (tenant_id, message_id, kind, address, name, position)
  SELECT v_tenant_id, v_message_id, r.kind, r.elem->>'address', r.elem->>'name', r.ord - 1
  FROM (
    SELECT 'to' AS kind, elem, ord FROM jsonb_array_elements(COALESCE(p_to, '[]'::jsonb)) WITH ORDINALITY t(elem, ord)
    UNION ALL
    SELECT 'cc', elem, ord FROM jsonb_array_elements(COALESCE(p_cc, '[]'::jsonb)) WITH ORDINALITY c(elem, ord)
    UNION ALL
    SELECT 'bcc', elem, ord FROM jsonb_array_elements(COALESCE(p_bcc, '[]'::jsonb)) WITH ORDINALITY b(elem, ord)
  ) r
  WHERE r.elem->>'address' IS NOT NULL;

  RETURN v_message_id;
END;
$$;
GRANT EXECUTE ON FUNCTION mail.create_draft(uuid, jsonb, jsonb, jsonb, text, text, text, uuid) TO authenticated, service_role;

-- Volltextsuche (websearch-Syntax, deutsch)
CREATE OR REPLACE FUNCTION mail.search_messages(
  p_query text,
  p_account_id uuid DEFAULT NULL,
  p_limit int DEFAULT 50
)
RETURNS TABLE (
  message_id uuid,
  account_id uuid,
  thread_id uuid,
  subject text,
  from_address text,
  snippet text,
  received_at timestamptz,
  rank real
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT m.id, m.account_id, m.thread_id, m.subject, m.from_address, m.snippet, m.received_at,
         ts_rank(m.search_tsv, websearch_to_tsquery('german', p_query)) AS rank
    FROM mail.email_messages m
   WHERE m.tenant_id = mail.current_tenant_id()
     AND m.search_tsv @@ websearch_to_tsquery('german', p_query)
     AND (p_account_id IS NULL OR m.account_id = p_account_id)
   ORDER BY rank DESC, m.received_at DESC NULLS LAST
   LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
$$;
GRANT EXECUTE ON FUNCTION mail.search_messages(text, uuid, int) TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 10) Count-Report nach Migration
-- ─────────────────────────────────────────────────────
DO $$
DECLARE
  v_accounts int; v_messages int; v_links int; v_events int;
BEGIN
  SELECT count(*) INTO v_accounts FROM mail.email_accounts;
  SELECT count(*) INTO v_messages FROM mail.email_messages;
  SELECT count(*) INTO v_links FROM mail.email_entity_links;
  SELECT count(*) INTO v_events FROM mail.email_events;
  RAISE NOTICE 'mail migration target counts: accounts=%, messages=%, links=%, events=%',
    v_accounts, v_messages, v_links, v_events;
END
$$;

COMMIT;
