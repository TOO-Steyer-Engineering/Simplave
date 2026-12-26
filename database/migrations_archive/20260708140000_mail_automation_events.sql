-- =====================================================
-- MAIL: Node-RED-Events (Phase 7)
-- Spiegelt Mail-Ereignisse in die automation.events-Outbox
-- (Pattern: 20260706130000_automation_nodered_ops.sql).
-- Payloads: IDs + normalisierte Metadaten, KEINE Bodies
-- (Body-Abruf per Action, haelt die Outbox schlank).
-- =====================================================

BEGIN;

-- mail.email_events -> automation.events (Typ-Mapping camelCase)
CREATE OR REPLACE FUNCTION mail.emit_automation_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_type text;
  v_payload jsonb;
  v_is_reply boolean;
BEGIN
  v_type := CASE NEW.event_type
    WHEN 'email_received' THEN 'emailReceived'
    WHEN 'email_sent' THEN 'emailSent'
    WHEN 'email_linked' THEN 'emailLinked'
    WHEN 'email_unlinked' THEN 'emailUnlinked'
    WHEN 'unknown_sender' THEN 'unknownSender'
    WHEN 'calendar_event_synced' THEN 'calendarCreated'
    WHEN 'calendar_event_created' THEN 'calendarCreated'
    WHEN 'calendar_event_updated' THEN 'calendarUpdated'
    WHEN 'appointment_accepted' THEN 'appointmentAccepted'
    WHEN 'appointment_declined' THEN 'appointmentDeclined'
    ELSE NULL
  END;
  IF v_type IS NULL THEN RETURN NEW; END IF;

  v_payload := COALESCE(NEW.payload, '{}'::jsonb) || jsonb_build_object(
    'messageId', NEW.message_id,
    'threadId', NEW.thread_id,
    'accountId', NEW.account_id
  );

  PERFORM automation.emit_event(v_type, NEW.tenant_id, COALESCE(NEW.message_id, NEW.account_id), v_payload);

  -- Zusatz-Events fuer emailReceived
  IF NEW.event_type = 'email_received' THEN
    -- Antwort auf eigene Mail? (Thread enthaelt aeltere outbound-Nachricht)
    IF NEW.thread_id IS NOT NULL THEN
      SELECT EXISTS (
        SELECT 1 FROM mail.email_messages m
         WHERE m.thread_id = NEW.thread_id AND m.direction = 'outbound' AND m.id <> NEW.message_id
      ) INTO v_is_reply;
      IF v_is_reply THEN
        PERFORM automation.emit_event('emailReplyReceived', NEW.tenant_id, NEW.message_id, v_payload);
      END IF;
    END IF;
    IF COALESCE((NEW.payload->>'has_attachments')::boolean, false) THEN
      PERFORM automation.emit_event('attachmentReceived', NEW.tenant_id, NEW.message_id, v_payload);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS mail_events_to_automation ON mail.email_events;
CREATE TRIGGER mail_events_to_automation
  AFTER INSERT ON mail.email_events
  FOR EACH ROW EXECUTE FUNCTION mail.emit_automation_event();

-- Sync-Fehler -> mailboxSyncFailed
CREATE OR REPLACE FUNCTION mail.emit_sync_failed_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
BEGIN
  IF NEW.status = 'failed' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'failed') THEN
    PERFORM automation.emit_event(
      'mailboxSyncFailed',
      NEW.tenant_id,
      NEW.account_id,
      jsonb_build_object('accountId', NEW.account_id, 'folderId', NEW.folder_id,
                         'runType', NEW.run_type, 'error', left(COALESCE(NEW.error, ''), 500))
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS mail_sync_failed_to_automation ON mail.email_sync_logs;
CREATE TRIGGER mail_sync_failed_to_automation
  AFTER INSERT OR UPDATE OF status ON mail.email_sync_logs
  FOR EACH ROW EXECUTE FUNCTION mail.emit_sync_failed_event();

COMMIT;
