-- =====================================================
-- MAIL: Job-Queue, Settings, Rules, Templates
-- PG-basierte Queue (FOR UPDATE SKIP LOCKED + LISTEN/NOTIFY),
-- Mandanten-Settings, Auto-Link-Regeln, E-Mail-Templates.
-- =====================================================

BEGIN;

-- ─────────────────────────────────────────────────────
-- 1) mail.jobs — Queue fuer easyerp-mail-worker
--    Kein tenant-RLS: der Worker claimt mandantenuebergreifend
--    und setzt danach SET LOCAL mail.tenant_id fuer die Arbeit.
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.jobs (
  id bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  job_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'failed', 'dead')),
  priority int NOT NULL DEFAULT 100,
  run_at timestamptz NOT NULL DEFAULT now(),
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  locked_by text NULL,
  locked_at timestamptz NULL,
  last_error text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NULL
);

CREATE INDEX idx_mail_jobs_claim ON mail.jobs(status, run_at, priority) WHERE status = 'pending';
CREATE INDEX idx_mail_jobs_account ON mail.jobs(account_id) WHERE account_id IS NOT NULL;
CREATE INDEX idx_mail_jobs_tenant ON mail.jobs(tenant_id);
CREATE INDEX idx_mail_jobs_stuck ON mail.jobs(locked_at) WHERE status = 'running';

-- Worker-Wakeup ohne Polling-Latenz
CREATE OR REPLACE FUNCTION mail.notify_job_inserted()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM pg_notify('mail_jobs', NEW.id::text);
  RETURN NEW;
END;
$$;

CREATE TRIGGER mail_jobs_notify
  AFTER INSERT ON mail.jobs
  FOR EACH ROW EXECUTE FUNCTION mail.notify_job_inserted();

-- RLS: mail_service + service_role duerfen alles (Queue ist intern),
-- authenticated sieht nur eigene Tenant-Jobs (fuer Status-UI).
ALTER TABLE mail.jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY jobs_service_all ON mail.jobs
  FOR ALL TO mail_service, service_role USING (true) WITH CHECK (true);
CREATE POLICY jobs_tenant_read ON mail.jobs
  FOR SELECT TO authenticated USING (tenant_id = mail.current_tenant_id());
REVOKE INSERT, UPDATE, DELETE ON mail.jobs FROM authenticated;

-- ─────────────────────────────────────────────────────
-- 2) mail.email_settings — Mandanten-Settings
--    (Schwellwerte aus email_settings_core uebernommen)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  auto_assign_min_confidence numeric(4,3) NOT NULL DEFAULT 0.900,
  suggest_min_confidence numeric(4,3) NOT NULL DEFAULT 0.700,
  max_attachment_size_mb int NOT NULL DEFAULT 25,
  inline_attachment_limit_mb int NOT NULL DEFAULT 10,
  archive_on_entity_close boolean NOT NULL DEFAULT true,
  store_body_html boolean NOT NULL DEFAULT true,
  unlink_only_default boolean NOT NULL DEFAULT true,
  inbox_polling_minutes int NOT NULL DEFAULT 3 CHECK (inbox_polling_minutes BETWEEN 1 AND 60),
  folder_polling_minutes int NOT NULL DEFAULT 15 CHECK (folder_polling_minutes BETWEEN 1 AND 1440),
  event_retention_days int NOT NULL DEFAULT 90,
  labels jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_default_model text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE mail.email_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_settings_tenant ON mail.email_settings
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());

CREATE TRIGGER mail_email_settings_updated_at
  BEFORE UPDATE ON mail.email_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- 3) mail.email_rules — Auto-Link-/Verarbeitungsregeln
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  rule_type text NOT NULL CHECK (rule_type IN ('domain_match', 'keyword_match', 'number_match', 'thread_match', 'folder_match', 'mailbox_match')),
  match_json jsonb NOT NULL,
  action_json jsonb NOT NULL,
  priority int NOT NULL DEFAULT 100 CHECK (priority BETWEEN 1 AND 1000),
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_mail_rules_tenant_priority ON mail.email_rules(tenant_id, priority) WHERE enabled = true;

ALTER TABLE mail.email_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_rules_tenant ON mail.email_rules
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());

CREATE TRIGGER mail_email_rules_updated_at
  BEFORE UPDATE ON mail.email_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- 4) mail.email_templates — dynamische Vorlagen ({{placeholder}}-System)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NULL,
  language_code text NOT NULL DEFAULT 'de',
  subject_template text NOT NULL,
  body_html_template text NOT NULL,
  is_shared boolean NOT NULL DEFAULT true,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_mail_templates_tenant_name_lang UNIQUE (tenant_id, name, language_code)
);

CREATE INDEX idx_mail_templates_tenant ON mail.email_templates(tenant_id);

ALTER TABLE mail.email_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_templates_tenant ON mail.email_templates
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());

CREATE TRIGGER mail_email_templates_updated_at
  BEFORE UPDATE ON mail.email_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- 5) Grants (Default-Privileges aus Foundation-Migration greifen;
--    explizit fuer bereits erstellte Tabellen)
-- ─────────────────────────────────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE ON mail.email_settings, mail.email_rules, mail.email_templates TO authenticated, service_role, mail_service;
GRANT SELECT ON mail.jobs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON mail.jobs TO service_role, mail_service;
GRANT USAGE, SELECT ON SEQUENCE mail.jobs_id_seq TO service_role, mail_service;

COMMIT;
