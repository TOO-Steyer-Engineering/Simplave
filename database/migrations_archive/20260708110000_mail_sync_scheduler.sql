-- =====================================================
-- MAIL: Sync-Scheduler-Funktionen (Phase 3)
-- Der Service-Container braucht mandantenuebergreifende Sicht auf
-- "faellige" Ordner und Push-Konten. Statt breiter Grants: zwei
-- SECURITY-DEFINER-Funktionen mit eng begrenztem Output.
-- =====================================================

BEGIN;

-- Enqueued folder.sync-Jobs fuer alle faelligen Ordner (alle Mandanten).
-- Faellig = kein offener Job UND letzter Sync aelter als Intervall
-- (Inbox: inbox_polling_minutes, sonst folder_polling_minutes; Defaults 3/15).
CREATE OR REPLACE FUNCTION mail.schedule_due_syncs()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_enqueued int := 0;
BEGIN
  WITH due_folders AS (
    SELECT f.id AS folder_id, f.tenant_id, f.account_id,
           CASE WHEN f.role = 'inbox' THEN 10 ELSE 100 END AS priority
      FROM mail.email_folders f
      JOIN mail.email_accounts a ON a.id = f.account_id
      LEFT JOIN mail.email_settings s ON s.tenant_id = f.tenant_id
     WHERE a.sync_enabled = true
       AND a.status = 'active'
       AND a.sync_mode IN ('push', 'polling')  -- push nutzt Polling als Fallback
       AND f.is_selectable = true
       AND f.role NOT IN ('calendar', 'contacts')
       AND NOT EXISTS (
         SELECT 1 FROM mail.jobs j
          WHERE j.job_type = 'folder.sync'
            AND j.status IN ('pending', 'running')
            AND (j.payload->>'folderId')::uuid = f.id
       )
       AND COALESCE(
         (SELECT max(l.started_at) FROM mail.email_sync_logs l
           WHERE l.folder_id = f.id AND l.status IN ('running', 'success')),
         'epoch'::timestamptz
       ) < now() - make_interval(mins =>
         CASE WHEN f.role = 'inbox'
              THEN COALESCE(s.inbox_polling_minutes, 3)
              ELSE COALESCE(s.folder_polling_minutes, 15)
         END)
  ),
  inserted AS (
    INSERT INTO mail.jobs (tenant_id, account_id, job_type, payload, priority)
    SELECT tenant_id, account_id, 'folder.sync',
           jsonb_build_object('folderId', folder_id), priority
      FROM due_folders
    RETURNING 1
  )
  SELECT count(*) INTO v_enqueued FROM inserted;

  -- Kalender-/Kontakt-Sync alle 15 Minuten (sofern am Konto aktiviert)
  WITH due_calendar AS (
    SELECT a.id AS account_id, a.tenant_id, 'calendar.sync'::text AS job_type
      FROM mail.email_accounts a
     WHERE a.sync_enabled AND a.status = 'active' AND a.calendar_sync_enabled
    UNION ALL
    SELECT a.id, a.tenant_id, 'contacts.sync'
      FROM mail.email_accounts a
     WHERE a.sync_enabled AND a.status = 'active' AND a.contacts_sync_enabled
  ),
  due_filtered AS (
    SELECT d.* FROM due_calendar d
     WHERE NOT EXISTS (
       SELECT 1 FROM mail.jobs j
        WHERE j.job_type = d.job_type AND j.account_id = d.account_id
          AND j.status IN ('pending', 'running')
     )
       AND COALESCE(
         (SELECT max(l.started_at) FROM mail.email_sync_logs l
           WHERE l.account_id = d.account_id
             AND l.run_type = CASE WHEN d.job_type = 'calendar.sync' THEN 'calendar' ELSE 'contacts' END
             AND l.status IN ('running', 'success')),
         'epoch'::timestamptz
       ) < now() - interval '15 minutes'
  )
  INSERT INTO mail.jobs (tenant_id, account_id, job_type, priority)
  SELECT tenant_id, account_id, job_type, 150 FROM due_filtered;

  -- ERP-seitige Kalenderaenderungen zum Provider pushen
  INSERT INTO mail.jobs (tenant_id, account_id, job_type, priority)
  SELECT DISTINCT e.tenant_id, e.account_id, 'calendar.push', 20
    FROM mail.calendar_events e
   WHERE e.pending_push IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM mail.jobs j
        WHERE j.job_type = 'calendar.push' AND j.account_id = e.account_id
          AND j.status IN ('pending', 'running')
     );

  -- Konten ohne Ordner (frisch angelegt & aktiv): Hierarchie-Sync anstossen
  WITH fresh_accounts AS (
    SELECT a.id, a.tenant_id
      FROM mail.email_accounts a
     WHERE a.sync_enabled = true AND a.status = 'active'
       AND NOT EXISTS (SELECT 1 FROM mail.email_folders f WHERE f.account_id = a.id)
       AND NOT EXISTS (
         SELECT 1 FROM mail.jobs j
          WHERE j.job_type = 'account.sync_full'
            AND j.status IN ('pending', 'running')
            AND j.account_id = a.id
       )
  )
  INSERT INTO mail.jobs (tenant_id, account_id, job_type, priority)
  SELECT tenant_id, id, 'account.sync_full', 5 FROM fresh_accounts;

  RETURN v_enqueued;
END;
$$;
GRANT EXECUTE ON FUNCTION mail.schedule_due_syncs() TO mail_service, service_role;

-- Liefert Konten fuer langlebige Push-Verbindungen (EWS-Streaming, IMAP IDLE).
CREATE OR REPLACE FUNCTION mail.list_push_accounts()
RETURNS TABLE (account_id uuid, tenant_id uuid, provider text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
  SELECT a.id, a.tenant_id, a.provider::text
    FROM mail.email_accounts a
   WHERE a.sync_enabled = true
     AND a.status = 'active'
     AND a.sync_mode = 'push'
     AND a.provider IN ('ews', 'imap_smtp');
$$;
GRANT EXECUTE ON FUNCTION mail.list_push_accounts() TO mail_service, service_role;

COMMIT;
