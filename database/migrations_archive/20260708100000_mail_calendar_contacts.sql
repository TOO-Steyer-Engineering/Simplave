-- =====================================================
-- MAIL: Kalender + Kontakte + Attachment-Bucket (Phase 3)
-- Bidirektionaler Kalender-/Kontakt-Sync (EWS zuerst, dann Graph/Google/DAV).
-- CRM-Matching laeuft ueber SECURITY-DEFINER-RPC mail.match_contacts —
-- die Rolle mail_service selbst hat weiterhin KEINE Grants auf finance/crm.
-- =====================================================

BEGIN;

-- ─────────────────────────────────────────────────────
-- 1) mail.calendar_events
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  provider_event_id text NULL,
  ical_uid text NULL,
  subject text NOT NULL DEFAULT '',
  body_html text NULL,
  location text NULL,
  starts_at timestamptz NULL,
  ends_at timestamptz NULL,
  all_day boolean NOT NULL DEFAULT false,
  recurrence_rule text NULL,
  organizer_address text NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'tentative', 'cancelled')),
  my_response text NULL CHECK (my_response IN ('accepted', 'declined', 'tentative', 'organizer', 'none')),
  reminder_minutes int NULL,
  etag text NULL,
  -- ERP-seitige Aenderungen, die noch zum Provider muessen
  pending_push text NULL CHECK (pending_push IN ('create', 'update', 'delete')),
  last_synced_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_mail_calendar_events_provider
  ON mail.calendar_events(account_id, provider_event_id)
  WHERE provider_event_id IS NOT NULL;
CREATE INDEX idx_mail_calendar_events_tenant_start ON mail.calendar_events(tenant_id, starts_at);
CREATE INDEX idx_mail_calendar_events_pending_push ON mail.calendar_events(account_id) WHERE pending_push IS NOT NULL;
CREATE INDEX idx_mail_calendar_events_ical_uid ON mail.calendar_events(account_id, ical_uid) WHERE ical_uid IS NOT NULL;

-- ─────────────────────────────────────────────────────
-- 2) mail.calendar_attendees
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.calendar_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES mail.calendar_events(id) ON DELETE CASCADE,
  address text NOT NULL,
  name text NULL,
  role text NOT NULL DEFAULT 'required' CHECK (role IN ('required', 'optional', 'resource', 'organizer')),
  response text NOT NULL DEFAULT 'none' CHECK (response IN ('accepted', 'declined', 'tentative', 'none'))
);

CREATE INDEX idx_mail_calendar_attendees_event ON mail.calendar_attendees(event_id);

-- ─────────────────────────────────────────────────────
-- 3) mail.calendar_event_links (gleiches Muster wie email_entity_links)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.calendar_event_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES mail.calendar_events(id) ON DELETE CASCADE,
  entity_type text NOT NULL REFERENCES mail.entity_link_targets(entity_type),
  entity_id uuid NOT NULL,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_mail_calendar_event_links UNIQUE (event_id, entity_type, entity_id)
);

CREATE INDEX idx_mail_calendar_event_links_entity ON mail.calendar_event_links(entity_type, entity_id);

-- ─────────────────────────────────────────────────────
-- 4) mail.contacts (synchronisierte Provider-Kontakte + CRM-Match)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  provider_contact_id text NULL,
  display_name text NOT NULL DEFAULT '',
  first_name text NULL,
  last_name text NULL,
  emails jsonb NOT NULL DEFAULT '[]'::jsonb,
  phones jsonb NOT NULL DEFAULT '[]'::jsonb,
  company text NULL,
  job_title text NULL,
  notes text NULL,
  etag text NULL,
  -- CRM-Matching (befuellt durch mail.match_contacts)
  crm_match_entity_type text NULL REFERENCES mail.entity_link_targets(entity_type),
  crm_match_entity_id uuid NULL,
  crm_match_confidence numeric(4,3) NULL CHECK (crm_match_confidence IS NULL OR (crm_match_confidence >= 0 AND crm_match_confidence <= 1)),
  crm_match_confirmed boolean NOT NULL DEFAULT false,
  pending_push text NULL CHECK (pending_push IN ('create', 'update', 'delete')),
  last_synced_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_mail_contacts_provider
  ON mail.contacts(account_id, provider_contact_id)
  WHERE provider_contact_id IS NOT NULL;
CREATE INDEX idx_mail_contacts_tenant ON mail.contacts(tenant_id);
CREATE INDEX idx_mail_contacts_emails ON mail.contacts USING gin(emails);

-- ─────────────────────────────────────────────────────
-- 5) updated_at-Trigger + RLS + Grants
-- ─────────────────────────────────────────────────────
CREATE TRIGGER mail_calendar_events_updated_at
  BEFORE UPDATE ON mail.calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER mail_contacts_updated_at
  BEFORE UPDATE ON mail.contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE mail.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.calendar_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.calendar_event_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY calendar_events_tenant ON mail.calendar_events
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY calendar_attendees_tenant ON mail.calendar_attendees
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY calendar_event_links_tenant ON mail.calendar_event_links
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY contacts_tenant ON mail.contacts
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON mail.calendar_events, mail.calendar_attendees, mail.calendar_event_links, mail.contacts
  TO authenticated, service_role, mail_service;

-- ─────────────────────────────────────────────────────
-- 6) Registry: appointment auf mail.calendar_events aktivieren
-- ─────────────────────────────────────────────────────
UPDATE mail.entity_link_targets
   SET target_schema = 'mail', target_table = 'calendar_events',
       display_column = 'subject', enabled = true
 WHERE entity_type = 'appointment';

-- ─────────────────────────────────────────────────────
-- 7) CRM-Matching-RPC (SECURITY DEFINER — liest finance/crm,
--    obwohl mail_service selbst dort keine Grants hat)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION mail.match_contacts(p_account_id uuid)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_matched int := 0;
BEGIN
  v_tenant_id := mail.current_tenant_id();
  IF v_tenant_id IS NULL THEN RAISE EXCEPTION 'No tenant context'; END IF;

  -- Exakte E-Mail-Matches (Prioritaet: Kundenkontakt > Lieferantenkontakt > Lead)
  WITH candidate_emails AS (
    SELECT c.id AS contact_id, lower(e.value #>> '{}') AS email
      FROM mail.contacts c
     CROSS JOIN LATERAL jsonb_array_elements(c.emails) AS e(value)
     WHERE c.tenant_id = v_tenant_id
       AND c.account_id = p_account_id
       AND c.crm_match_confirmed = false
  ),
  matches AS (
    SELECT DISTINCT ON (ce.contact_id)
           ce.contact_id, m.entity_type, m.entity_id
      FROM candidate_emails ce
     CROSS JOIN LATERAL (
       SELECT 'customer_contact'::text AS entity_type, cc.id AS entity_id, 1 AS prio
         FROM finance.customer_contacts cc
        WHERE cc.tenant_id = v_tenant_id AND lower(cc.email) = ce.email
       UNION ALL
       SELECT 'vendor_contact', vc.id, 2
         FROM finance.vendor_contacts vc
        WHERE vc.tenant_id = v_tenant_id AND lower(vc.email) = ce.email
       UNION ALL
       SELECT 'lead', l.id, 3
         FROM crm.leads l
        WHERE l.tenant_id = v_tenant_id AND lower(l.email) = ce.email
     ) m
     ORDER BY ce.contact_id, m.prio
  )
  UPDATE mail.contacts c
     SET crm_match_entity_type = matches.entity_type,
         crm_match_entity_id = matches.entity_id,
         crm_match_confidence = 0.95
    FROM matches
   WHERE c.id = matches.contact_id
     AND (c.crm_match_entity_id IS DISTINCT FROM matches.entity_id);
  GET DIAGNOSTICS v_matched = ROW_COUNT;

  RETURN v_matched;
END;
$$;
GRANT EXECUTE ON FUNCTION mail.match_contacts(uuid) TO authenticated, mail_service, service_role;

-- ─────────────────────────────────────────────────────
-- 8) Storage-Bucket fuer Mail-Anhaenge
-- ─────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('mail-attachments', 'mail-attachments', false, 26214400) -- 25MB
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "mail attachments read"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'mail-attachments');

-- Upload/Delete nur service_role (Worker/API), nicht direkt aus dem Browser
CREATE POLICY "mail attachments service write"
  ON storage.objects FOR INSERT
  TO service_role
  WITH CHECK (bucket_id = 'mail-attachments');
CREATE POLICY "mail attachments service delete"
  ON storage.objects FOR DELETE
  TO service_role
  USING (bucket_id = 'mail-attachments');

COMMIT;
