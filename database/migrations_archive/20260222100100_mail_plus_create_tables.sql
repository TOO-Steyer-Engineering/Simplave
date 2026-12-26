-- =====================================================
-- MAIL PLUS: Plus Tables
-- Hybrid E-Mail-Integration Pro/Plus
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Additional Enums for Plus
-- ─────────────────────────────────────────────────────
CREATE TYPE email_sync_mode_plus AS ENUM ('polling', 'push_realtime', 'hybrid');
CREATE TYPE email_connection_status AS ENUM ('disconnected', 'connected', 'error', 'revoked');
CREATE TYPE email_job_status AS ENUM ('idle', 'running', 'failed', 'paused');
CREATE TYPE email_delivery_event_type AS ENUM ('sent', 'delivered', 'bounced');
CREATE TYPE email_ocr_status AS ENUM ('queued', 'running', 'done', 'failed');

-- ─────────────────────────────────────────────────────
-- 2) email_provider_connections_plus
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_provider_connections_plus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider_type email_provider_type NOT NULL,
  display_name text NOT NULL,
  connection_status email_connection_status NOT NULL,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  token_ref text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_email_provider_connections_plus UNIQUE (tenant_id, provider_type, display_name)
);

CREATE INDEX idx_email_provider_connections_plus_tenant ON public.email_provider_connections_plus(tenant_id);

ALTER TABLE public.email_provider_connections_plus ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_provider_connections_plus_tenant ON public.email_provider_connections_plus
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_provider_connections_plus TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) email_sync_jobs_plus
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_sync_jobs_plus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  mailbox_id uuid NOT NULL REFERENCES public.email_mailboxes_core(id) ON DELETE CASCADE,
  mode email_sync_mode_plus NOT NULL,
  folder_scope jsonb NOT NULL DEFAULT '[]'::jsonb,
  delta_token text NULL,
  last_run_at timestamptz NULL,
  next_run_at timestamptz NULL,
  status email_job_status NOT NULL,
  last_error text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_email_sync_jobs_plus_tenant ON public.email_sync_jobs_plus(tenant_id);
CREATE INDEX idx_email_sync_jobs_plus_mailbox ON public.email_sync_jobs_plus(mailbox_id);

ALTER TABLE public.email_sync_jobs_plus ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_sync_jobs_plus_tenant ON public.email_sync_jobs_plus
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_sync_jobs_plus TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) email_delivery_events_plus
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_delivery_events_plus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.email_messages_core(id) ON DELETE CASCADE,
  event_type email_delivery_event_type NOT NULL,
  event_at timestamptz NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_email_delivery_events_plus_message ON public.email_delivery_events_plus(message_id);
CREATE INDEX idx_email_delivery_events_plus_tenant ON public.email_delivery_events_plus(tenant_id);

ALTER TABLE public.email_delivery_events_plus ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_delivery_events_plus_tenant ON public.email_delivery_events_plus
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT ON public.email_delivery_events_plus TO authenticated;

-- ─────────────────────────────────────────────────────
-- 5) email_ocr_results_plus
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_ocr_results_plus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  attachment_id uuid NOT NULL REFERENCES public.email_attachments_core(id) ON DELETE CASCADE,
  engine text NOT NULL,
  status email_ocr_status NOT NULL,
  extracted_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_email_ocr_results_plus_attachment ON public.email_ocr_results_plus(attachment_id);
CREATE INDEX idx_email_ocr_results_plus_tenant ON public.email_ocr_results_plus(tenant_id);

ALTER TABLE public.email_ocr_results_plus ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_ocr_results_plus_tenant ON public.email_ocr_results_plus
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_ocr_results_plus TO authenticated;

-- ─────────────────────────────────────────────────────
-- 6) email_fulltext_index_plus
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_fulltext_index_plus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.email_messages_core(id) ON DELETE CASCADE,
  body_tsv tsvector NULL,
  attachments_tsv tsvector NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_email_fulltext_index_plus_message UNIQUE (message_id)
);

CREATE INDEX idx_email_fulltext_index_plus_tenant ON public.email_fulltext_index_plus(tenant_id);
CREATE INDEX idx_email_fulltext_index_plus_body_tsv ON public.email_fulltext_index_plus USING gin(body_tsv) WHERE body_tsv IS NOT NULL;
CREATE INDEX idx_email_fulltext_index_plus_attachments_tsv ON public.email_fulltext_index_plus USING gin(attachments_tsv) WHERE attachments_tsv IS NOT NULL;

ALTER TABLE public.email_fulltext_index_plus ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_fulltext_index_plus_tenant ON public.email_fulltext_index_plus
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_fulltext_index_plus TO authenticated;

-- ─────────────────────────────────────────────────────
-- 7) email_audit_plus
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_audit_plus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  actor_user_id uuid NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_email_audit_plus_tenant_created_at ON public.email_audit_plus(tenant_id, created_at DESC);

ALTER TABLE public.email_audit_plus ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_audit_plus_tenant ON public.email_audit_plus
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT ON public.email_audit_plus TO authenticated;
