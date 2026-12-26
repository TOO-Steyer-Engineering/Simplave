-- Mailkonto-Zugriff: Flags, Rollenfunktion, RLS (Use vs Manage), Owner-Backfill.

BEGIN;

ALTER TABLE mail.email_accounts
  ADD COLUMN IF NOT EXISTS share_with_all_users boolean NOT NULL DEFAULT false;

ALTER TABLE mail.email_accounts
  ADD COLUMN IF NOT EXISTS share_with_all_role text NOT NULL DEFAULT 'reader';

ALTER TABLE mail.email_accounts
  DROP CONSTRAINT IF EXISTS email_accounts_share_with_all_role_check;

ALTER TABLE mail.email_accounts
  ADD CONSTRAINT email_accounts_share_with_all_role_check
  CHECK (share_with_all_role IN ('reader', 'member'));

COMMENT ON COLUMN mail.email_accounts.share_with_all_users IS
  'Lebende Regel: jeder Mandanten-Login darf das Konto nutzen (Rolle share_with_all_role), bis ausgeschaltet.';
COMMENT ON COLUMN mail.email_accounts.share_with_all_role IS
  'Standardrecht bei share_with_all_users: reader oder member. Member-Zeile gewinnt.';

CREATE OR REPLACE FUNCTION mail.account_use_role(p_account_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  acc mail.email_accounts%ROWTYPE;
  member_role text;
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT * INTO acc FROM mail.email_accounts WHERE id = p_account_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF acc.tenant_id IS DISTINCT FROM mail.current_tenant_id() THEN
    RETURN NULL;
  END IF;
  IF acc.created_by IS NOT NULL AND acc.created_by = uid THEN
    RETURN 'owner';
  END IF;
  SELECT m.role INTO member_role
    FROM mail.email_account_members m
   WHERE m.account_id = p_account_id AND m.user_id = uid;
  IF member_role IS NOT NULL THEN
    RETURN member_role;
  END IF;
  IF acc.share_with_all_users THEN
    RETURN acc.share_with_all_role;
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION mail.can_use_account(p_account_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT mail.account_use_role(p_account_id) IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION mail.can_send_as_account(p_account_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT mail.account_use_role(p_account_id) IN ('owner', 'member');
$$;

CREATE OR REPLACE FUNCTION mail.can_manage_accounts()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission('mail.manage') OR public.has_plus_admin();
$$;

CREATE OR REPLACE FUNCTION mail.can_use_message(p_message_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT mail.can_use_account(m.account_id)
  FROM mail.email_messages m
  WHERE m.id = p_message_id;
$$;

CREATE OR REPLACE FUNCTION mail.can_use_calendar_event(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT mail.can_use_account(e.account_id)
  FROM mail.calendar_events e
  WHERE e.id = p_event_id;
$$;

GRANT EXECUTE ON FUNCTION mail.account_use_role(uuid) TO authenticated, mail_service, service_role;
GRANT EXECUTE ON FUNCTION mail.can_use_account(uuid) TO authenticated, mail_service, service_role;
GRANT EXECUTE ON FUNCTION mail.can_send_as_account(uuid) TO authenticated, mail_service, service_role;
GRANT EXECUTE ON FUNCTION mail.can_manage_accounts() TO authenticated, mail_service, service_role;
GRANT EXECUTE ON FUNCTION mail.can_use_message(uuid) TO authenticated, mail_service, service_role;
GRANT EXECUTE ON FUNCTION mail.can_use_calendar_event(uuid) TO authenticated, mail_service, service_role;

-- Finance/Tenant „Mail bereit“: unabhängig von Use-ACL (kein Leak der Kontenliste).
CREATE OR REPLACE FUNCTION mail.tenant_send_readiness()
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT json_build_object(
    'mail_mode_enabled', EXISTS (
      SELECT 1 FROM mail.email_accounts a
      WHERE a.tenant_id = mail.current_tenant_id()
        AND a.status IS DISTINCT FROM 'disabled'
    ),
    'has_active_account', EXISTS (
      SELECT 1 FROM mail.email_accounts a
      WHERE a.tenant_id = mail.current_tenant_id()
        AND a.status = 'active'
    )
  );
$$;

GRANT EXECUTE ON FUNCTION mail.tenant_send_readiness() TO authenticated, mail_service, service_role;

-- Owner-Zeile für bestehende Verbinder (kein All-Backfill).
INSERT INTO mail.email_account_members (tenant_id, account_id, user_id, role)
SELECT a.tenant_id, a.id, a.created_by, 'owner'
  FROM mail.email_accounts a
 WHERE a.created_by IS NOT NULL
   AND NOT EXISTS (
     SELECT 1 FROM mail.email_account_members m
      WHERE m.account_id = a.id AND m.user_id = a.created_by
   );

-- RLS: Service bleibt tenant-weit; authenticated Use vs Manage.
DROP POLICY IF EXISTS email_accounts_tenant ON mail.email_accounts;
DROP POLICY IF EXISTS email_account_members_tenant ON mail.email_account_members;
DROP POLICY IF EXISTS email_folders_tenant ON mail.email_folders;
DROP POLICY IF EXISTS email_threads_tenant ON mail.email_threads;
DROP POLICY IF EXISTS email_messages_tenant ON mail.email_messages;
DROP POLICY IF EXISTS email_recipients_tenant ON mail.email_recipients;
DROP POLICY IF EXISTS email_attachments_tenant ON mail.email_attachments;
DROP POLICY IF EXISTS calendar_events_tenant ON mail.calendar_events;
DROP POLICY IF EXISTS calendar_attendees_tenant ON mail.calendar_attendees;
DROP POLICY IF EXISTS calendar_event_links_tenant ON mail.calendar_event_links;
DROP POLICY IF EXISTS contacts_tenant ON mail.contacts;
DROP POLICY IF EXISTS email_entity_links_tenant ON mail.email_entity_links;

CREATE POLICY email_accounts_service ON mail.email_accounts
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_accounts_select_user ON mail.email_accounts
  FOR SELECT TO authenticated
  USING (
    tenant_id = mail.current_tenant_id()
    AND (mail.can_manage_accounts() OR mail.can_use_account(id))
  );
CREATE POLICY email_accounts_write_user ON mail.email_accounts
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_manage_accounts())
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_manage_accounts());

CREATE POLICY email_account_members_service ON mail.email_account_members
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_account_members_select_user ON mail.email_account_members
  FOR SELECT TO authenticated
  USING (
    tenant_id = mail.current_tenant_id()
    AND (mail.can_manage_accounts() OR mail.can_use_account(account_id))
  );
CREATE POLICY email_account_members_write_user ON mail.email_account_members
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_manage_accounts())
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_manage_accounts());

CREATE POLICY email_folders_service ON mail.email_folders
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_folders_user ON mail.email_folders
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id));

CREATE POLICY email_threads_service ON mail.email_threads
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_threads_user ON mail.email_threads
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id));

CREATE POLICY email_messages_service ON mail.email_messages
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_messages_user ON mail.email_messages
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id));

CREATE POLICY email_recipients_service ON mail.email_recipients
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_recipients_user ON mail.email_recipients
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_message(message_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_message(message_id));

CREATE POLICY email_attachments_service ON mail.email_attachments
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_attachments_user ON mail.email_attachments
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_message(message_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_message(message_id));

CREATE POLICY calendar_events_service ON mail.calendar_events
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY calendar_events_user ON mail.calendar_events
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id));

CREATE POLICY calendar_attendees_service ON mail.calendar_attendees
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY calendar_attendees_user ON mail.calendar_attendees
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_calendar_event(event_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_calendar_event(event_id));

CREATE POLICY calendar_event_links_service ON mail.calendar_event_links
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY calendar_event_links_user ON mail.calendar_event_links
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_calendar_event(event_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_calendar_event(event_id));

CREATE POLICY contacts_service ON mail.contacts
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY contacts_user ON mail.contacts
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_account(account_id));

CREATE POLICY email_entity_links_service ON mail.email_entity_links
  FOR ALL TO mail_service, service_role
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_entity_links_user ON mail.email_entity_links
  FOR ALL TO authenticated
  USING (tenant_id = mail.current_tenant_id() AND mail.can_use_message(message_id))
  WITH CHECK (tenant_id = mail.current_tenant_id() AND mail.can_use_message(message_id));

COMMIT;
