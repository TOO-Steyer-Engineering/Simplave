-- =====================================================
-- MAIL: Retention + Wartung (Phase 8)
-- Aufraeumfunktion fuer Events/Sync-Logs/erledigte Jobs.
-- Wird vom Service-Scheduler stuendlich aufgerufen.
-- =====================================================

BEGIN;

CREATE OR REPLACE FUNCTION mail.cleanup_retention()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
DECLARE
  v_events int;
  v_logs int;
  v_jobs int;
BEGIN
  -- Events je Mandant nach event_retention_days (Default 90)
  WITH deleted AS (
    DELETE FROM mail.email_events e
     USING (
       SELECT t.id AS tenant_id, COALESCE(s.event_retention_days, 90) AS days
         FROM public.tenants t
         LEFT JOIN mail.email_settings s ON s.tenant_id = t.id
     ) cfg
     WHERE e.tenant_id = cfg.tenant_id
       AND e.created_at < now() - make_interval(days => cfg.days)
     RETURNING 1
  )
  SELECT count(*) INTO v_events FROM deleted;

  -- Sync-Logs: 30 Tage
  WITH deleted AS (
    DELETE FROM mail.email_sync_logs
     WHERE started_at < now() - interval '30 days'
     RETURNING 1
  )
  SELECT count(*) INTO v_logs FROM deleted;

  -- Erledigte/tote Jobs: 14 Tage
  WITH deleted AS (
    DELETE FROM mail.jobs
     WHERE status IN ('done', 'dead')
       AND COALESCE(finished_at, created_at) < now() - interval '14 days'
     RETURNING 1
  )
  SELECT count(*) INTO v_jobs FROM deleted;

  RETURN jsonb_build_object('events', v_events, 'sync_logs', v_logs, 'jobs', v_jobs);
END;
$$;
GRANT EXECUTE ON FUNCTION mail.cleanup_retention() TO mail_service, service_role;

COMMIT;
