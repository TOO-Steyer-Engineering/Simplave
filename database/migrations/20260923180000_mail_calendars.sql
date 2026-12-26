-- Mehrere Kalender je Konto (Outlook-Liste): eigene, ICS, Personen, Gruppen.
-- Sichtbarkeit pro Benutzer. Bestehende Termine hängen am Standardkalender des Kontos.

BEGIN;

CREATE TABLE mail.calendars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  created_by uuid NULL,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#107C10',
  kind text NOT NULL CHECK (kind IN ('mine', 'other', 'person', 'group', 'ics', 'local')),
  provider_calendar_id text NULL,
  owner_email text NULL,
  ics_url text NULL,
  sync_token text NULL,
  sync_error text NULL,
  is_default boolean NOT NULL DEFAULT false,
  last_synced_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_mail_calendars_default_account
  ON mail.calendars (account_id)
  WHERE is_default AND account_id IS NOT NULL;

CREATE UNIQUE INDEX idx_mail_calendars_provider
  ON mail.calendars (account_id, provider_calendar_id)
  WHERE provider_calendar_id IS NOT NULL AND account_id IS NOT NULL;

CREATE INDEX idx_mail_calendars_tenant ON mail.calendars (tenant_id);
CREATE INDEX idx_mail_calendars_ics ON mail.calendars (tenant_id) WHERE kind = 'ics';

CREATE TABLE mail.calendar_visibility (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  calendar_id uuid NOT NULL REFERENCES mail.calendars(id) ON DELETE CASCADE,
  visible boolean NOT NULL DEFAULT true,
  PRIMARY KEY (user_id, calendar_id)
);

CREATE TRIGGER mail_calendars_updated_at
  BEFORE UPDATE ON mail.calendars
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE mail.calendar_events
  ALTER COLUMN account_id DROP NOT NULL;

ALTER TABLE mail.calendar_events
  ADD COLUMN calendar_id uuid NULL REFERENCES mail.calendars(id) ON DELETE CASCADE;

CREATE INDEX idx_mail_calendar_events_calendar ON mail.calendar_events (calendar_id, starts_at);

CREATE UNIQUE INDEX idx_mail_calendar_events_calendar_provider
  ON mail.calendar_events (calendar_id, provider_event_id)
  WHERE calendar_id IS NOT NULL
    AND provider_event_id IS NOT NULL
    AND account_id IS NULL;

INSERT INTO mail.calendars (tenant_id, account_id, name, color, kind, is_default, sync_token)
SELECT
  a.tenant_id,
  a.id,
  'Kalender',
  (ARRAY['#107C10','#0078D4','#CA5010','#8764B8','#C239B3','#038387'])[
    1 + (mod(abs(hashtext(a.id::text)), 6))
  ],
  'mine',
  true,
  (
    SELECT f.sync_token
      FROM mail.email_folders f
     WHERE f.account_id = a.id AND f.role = 'calendar'
     LIMIT 1
  )
FROM mail.email_accounts a
WHERE NOT EXISTS (
  SELECT 1 FROM mail.calendars c
   WHERE c.account_id = a.id AND c.is_default
);

UPDATE mail.calendar_events e
   SET calendar_id = c.id
  FROM mail.calendars c
 WHERE e.calendar_id IS NULL
   AND c.account_id = e.account_id
   AND c.is_default;

CREATE OR REPLACE FUNCTION mail.can_use_calendar_event(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT CASE
    WHEN e.account_id IS NOT NULL THEN mail.can_use_account(e.account_id)
    ELSE EXISTS (
      SELECT 1 FROM mail.calendars c
       WHERE c.id = e.calendar_id
         AND c.account_id IS NULL
         AND c.created_by = auth.uid()
         AND c.tenant_id = mail.current_tenant_id()
    )
  END
  FROM mail.calendar_events e
  WHERE e.id = p_event_id;
$$;

ALTER TABLE mail.calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.calendar_visibility ENABLE ROW LEVEL SECURITY;

CREATE POLICY calendars_service ON mail.calendars
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());

CREATE POLICY calendars_select_user ON mail.calendars
  FOR SELECT TO authenticated
  USING (
    tenant_id = mail.current_tenant_id()
    AND (
      (account_id IS NOT NULL AND mail.can_use_account(account_id))
      OR (account_id IS NULL AND created_by = auth.uid())
    )
  );

CREATE POLICY calendars_insert_user ON mail.calendars
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = mail.current_tenant_id()
    AND created_by = auth.uid()
    AND kind IN ('local', 'ics', 'person', 'group')
    AND (account_id IS NULL OR mail.can_use_account(account_id))
  );

CREATE POLICY calendars_update_user ON mail.calendars
  FOR UPDATE TO authenticated
  USING (
    tenant_id = mail.current_tenant_id()
    AND (
      (account_id IS NOT NULL AND mail.can_use_account(account_id))
      OR (account_id IS NULL AND created_by = auth.uid())
    )
  )
  WITH CHECK (
    tenant_id = mail.current_tenant_id()
    AND (
      (account_id IS NOT NULL AND mail.can_use_account(account_id))
      OR (account_id IS NULL AND created_by = auth.uid())
    )
  );

CREATE POLICY calendars_delete_user ON mail.calendars
  FOR DELETE TO authenticated
  USING (
    tenant_id = mail.current_tenant_id()
    AND kind IN ('local', 'ics', 'person', 'group')
    AND created_by = auth.uid()
    AND (account_id IS NULL OR mail.can_use_account(account_id))
  );

CREATE POLICY calendar_visibility_service ON mail.calendar_visibility
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());

CREATE POLICY calendar_visibility_user ON mail.calendar_visibility
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND user_id = auth.uid())
  WITH CHECK (tenant_id = mail.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS calendar_events_user ON mail.calendar_events;
CREATE POLICY calendar_events_user ON mail.calendar_events
  FOR ALL TO authenticated
  USING (
    tenant_id = mail.current_tenant_id()
    AND (
      (account_id IS NOT NULL AND mail.can_use_account(account_id))
      OR (
        account_id IS NULL
        AND EXISTS (
          SELECT 1 FROM mail.calendars c
           WHERE c.id = calendar_events.calendar_id
             AND c.account_id IS NULL
             AND c.created_by = auth.uid()
             AND c.tenant_id = mail.current_tenant_id()
        )
      )
    )
  )
  WITH CHECK (
    tenant_id = mail.current_tenant_id()
    AND (
      (account_id IS NOT NULL AND mail.can_use_account(account_id))
      OR (
        account_id IS NULL
        AND EXISTS (
          SELECT 1 FROM mail.calendars c
           WHERE c.id = calendar_events.calendar_id
             AND c.account_id IS NULL
             AND c.created_by = auth.uid()
             AND c.tenant_id = mail.current_tenant_id()
        )
      )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON mail.calendars, mail.calendar_visibility
  TO authenticated, mail_service, service_role;

COMMIT;
