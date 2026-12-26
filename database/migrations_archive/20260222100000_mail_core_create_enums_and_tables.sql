-- =====================================================
-- MAIL CORE: Enums + Core Tables
-- Hybrid E-Mail-Integration Core
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Enums
-- ─────────────────────────────────────────────────────
CREATE TYPE email_provider_type AS ENUM ('microsoft365_graph', 'google_workspace_gmail', 'imap_smtp');
CREATE TYPE email_mailbox_type AS ENUM ('user', 'shared');
CREATE TYPE email_direction AS ENUM ('inbound', 'outbound');
CREATE TYPE email_ingestion_method AS ENUM ('bcc', 'forward', 'manual_upload', 'provider_sync_plus');
CREATE TYPE email_message_status AS ENUM ('unassigned', 'assigned', 'done', 'archived');
CREATE TYPE email_link_role AS ENUM ('primary', 'secondary');
CREATE TYPE email_entity_type AS ENUM ('project', 'customer', 'supplier', 'offer', 'order', 'invoice');
CREATE TYPE email_rule_type_core AS ENUM ('domain_match', 'keyword_match', 'number_match', 'thread_match');
CREATE TYPE email_sync_mode_core AS ENUM ('inbound_only', 'polling_30min', 'manual_only');
CREATE TYPE email_storage_backend AS ENUM ('built_in', 's3_compatible_endpoint');
CREATE TYPE email_oversize_handling AS ENUM ('reject', 'allow_metadata_only');
CREATE TYPE email_draft_status AS ENUM ('created', 'previewed', 'opened_in_client', 'sent_logged', 'cancelled');
CREATE TYPE email_audit_event_type AS ENUM ('linked', 'unlinked', 'archived', 'unarchived');

-- ─────────────────────────────────────────────────────
-- 2) email_mailboxes_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_mailboxes_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  label text NOT NULL,
  mailbox_type email_mailbox_type NOT NULL,
  owner_user_id uuid NULL,
  shared_mailbox_address text NULL,
  provider_type email_provider_type NOT NULL,
  provider_account_ref text NULL,
  inbound_enabled boolean NOT NULL DEFAULT true,
  outbound_enabled boolean NOT NULL DEFAULT true,
  core_sync_mode email_sync_mode_core NOT NULL DEFAULT 'inbound_only',
  core_polling_interval_minutes int NOT NULL DEFAULT 30,
  logging_address text NOT NULL,
  force_logging_on_generated_drafts boolean NOT NULL DEFAULT true,
  default_from_address text NULL,
  default_reply_to_address text NULL,
  signature_text text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_email_mailboxes_core_tenant_label UNIQUE (tenant_id, label),
  CONSTRAINT chk_email_mailboxes_core_polling CHECK (core_polling_interval_minutes IN (30)),
  CONSTRAINT chk_email_mailboxes_core_mailbox_type CHECK (
    (mailbox_type = 'user' AND owner_user_id IS NOT NULL) OR
    (mailbox_type = 'shared' AND shared_mailbox_address IS NOT NULL)
  )
);

CREATE INDEX idx_email_mailboxes_core_tenant ON public.email_mailboxes_core(tenant_id);
CREATE INDEX idx_email_mailboxes_core_owner ON public.email_mailboxes_core(owner_user_id);

ALTER TABLE public.email_mailboxes_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_mailboxes_core_tenant ON public.email_mailboxes_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_mailboxes_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) email_messages_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_messages_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  mailbox_id uuid NOT NULL REFERENCES public.email_mailboxes_core(id) ON DELETE CASCADE,
  direction email_direction NOT NULL,
  provider_message_id text NULL,
  internet_message_id text NULL,
  thread_key text NULL,
  subject text NOT NULL,
  from_address text NOT NULL,
  to_addresses jsonb NOT NULL DEFAULT '[]'::jsonb,
  cc_addresses jsonb NOT NULL DEFAULT '[]'::jsonb,
  bcc_addresses jsonb NOT NULL DEFAULT '[]'::jsonb,
  reply_to_address text NULL,
  sent_at timestamptz NULL,
  received_at timestamptz NULL,
  body_plaintext text NULL,
  body_html_sanitized text NULL,
  has_attachments boolean NOT NULL DEFAULT false,
  attachment_total_count int NOT NULL DEFAULT 0,
  attachment_total_bytes bigint NOT NULL DEFAULT 0,
  ingested_via email_ingestion_method NOT NULL,
  ingestion_confidence numeric(4,3) NOT NULL DEFAULT 0.000,
  status email_message_status NOT NULL DEFAULT 'unassigned',
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_email_messages_core_confidence CHECK (ingestion_confidence >= 0 AND ingestion_confidence <= 1)
);

CREATE INDEX idx_email_messages_core_tenant_received_at ON public.email_messages_core(tenant_id, received_at DESC NULLS LAST);
CREATE INDEX idx_email_messages_core_mailbox_received_at ON public.email_messages_core(mailbox_id, received_at DESC NULLS LAST);
CREATE INDEX idx_email_messages_core_thread_key ON public.email_messages_core(thread_key) WHERE thread_key IS NOT NULL;
CREATE INDEX idx_email_messages_core_internet_message_id ON public.email_messages_core(internet_message_id) WHERE internet_message_id IS NOT NULL;

ALTER TABLE public.email_messages_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_messages_core_tenant ON public.email_messages_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_messages_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) email_attachments_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_attachments_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.email_messages_core(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL,
  checksum_sha256 text NULL,
  storage_backend email_storage_backend NOT NULL,
  storage_bucket text NOT NULL,
  storage_key text NOT NULL,
  storage_url text NULL,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_email_attachments_core_size CHECK (size_bytes <= 10485760)
);

CREATE INDEX idx_email_attachments_core_message ON public.email_attachments_core(message_id);
CREATE INDEX idx_email_attachments_core_tenant ON public.email_attachments_core(tenant_id);

ALTER TABLE public.email_attachments_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_attachments_core_tenant ON public.email_attachments_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_attachments_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 5) email_entity_links_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_entity_links_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.email_messages_core(id) ON DELETE CASCADE,
  link_role email_link_role NOT NULL,
  entity_type email_entity_type NOT NULL,
  entity_id uuid NOT NULL,
  confidence numeric(4,3) NOT NULL DEFAULT 1.000,
  linked_by_user_id uuid NOT NULL,
  linked_at timestamptz NOT NULL DEFAULT now(),
  unlinked_at timestamptz NULL,
  unlinked_by_user_id uuid NULL,
  CONSTRAINT chk_email_entity_links_core_confidence CHECK (confidence >= 0 AND confidence <= 1)
);

CREATE UNIQUE INDEX idx_email_entity_links_core_primary_uq ON public.email_entity_links_core(message_id, link_role)
  WHERE unlinked_at IS NULL AND link_role = 'primary';

CREATE UNIQUE INDEX idx_email_entity_links_core_entity_uq ON public.email_entity_links_core(message_id, entity_type, entity_id, link_role)
  WHERE unlinked_at IS NULL;

CREATE INDEX idx_email_entity_links_core_entity ON public.email_entity_links_core(entity_type, entity_id);
CREATE INDEX idx_email_entity_links_core_message ON public.email_entity_links_core(message_id);

ALTER TABLE public.email_entity_links_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_entity_links_core_tenant ON public.email_entity_links_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_entity_links_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 6) email_rules_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_rules_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  rule_type email_rule_type_core NOT NULL,
  match_json jsonb NOT NULL,
  action_json jsonb NOT NULL,
  priority int NOT NULL DEFAULT 100,
  created_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_email_rules_core_priority CHECK (priority BETWEEN 1 AND 1000)
);

CREATE INDEX idx_email_rules_core_tenant_priority ON public.email_rules_core(tenant_id, priority);

ALTER TABLE public.email_rules_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_rules_core_tenant ON public.email_rules_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_rules_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 7) email_outbound_drafts_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_outbound_drafts_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_by_user_id uuid NOT NULL,
  mailbox_id uuid NOT NULL REFERENCES public.email_mailboxes_core(id) ON DELETE CASCADE,
  from_address text NOT NULL,
  to_addresses jsonb NOT NULL DEFAULT '[]'::jsonb,
  cc_addresses jsonb NOT NULL DEFAULT '[]'::jsonb,
  bcc_addresses jsonb NOT NULL DEFAULT '[]'::jsonb,
  reply_to_address text NULL,
  subject text NOT NULL,
  body_plaintext text NULL,
  body_html text NULL,
  attachment_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  must_include_logging_address boolean NOT NULL DEFAULT true,
  logging_address text NOT NULL,
  preview_required boolean NOT NULL DEFAULT true,
  status email_draft_status NOT NULL DEFAULT 'created',
  opened_in_client_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_email_outbound_drafts_core_logging CHECK (must_include_logging_address = true)
);

CREATE INDEX idx_email_outbound_drafts_core_tenant_created_at ON public.email_outbound_drafts_core(tenant_id, created_at DESC);

ALTER TABLE public.email_outbound_drafts_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_outbound_drafts_core_tenant ON public.email_outbound_drafts_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_outbound_drafts_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 8) email_settings_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_settings_core (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  auto_assign_min_confidence numeric(4,3) NOT NULL DEFAULT 0.900,
  suggest_min_confidence numeric(4,3) NOT NULL DEFAULT 0.700,
  max_attachment_size_mb int NOT NULL DEFAULT 10,
  oversize_handling email_oversize_handling NOT NULL DEFAULT 'reject',
  default_storage_backend email_storage_backend NOT NULL DEFAULT 'built_in',
  archive_on_project_close boolean NOT NULL DEFAULT true,
  store_body_plaintext boolean NOT NULL DEFAULT true,
  store_body_html_sanitized boolean NOT NULL DEFAULT true,
  unlink_only_default boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_settings_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_settings_core_tenant ON public.email_settings_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_settings_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 9) email_storage_backends_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_storage_backends_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  backend_type email_storage_backend NOT NULL,
  label text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  config_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_email_storage_backends_core_tenant_label UNIQUE (tenant_id, label)
);

CREATE UNIQUE INDEX idx_email_storage_backends_core_default ON public.email_storage_backends_core(tenant_id) WHERE is_default = true;
CREATE INDEX idx_email_storage_backends_core_tenant ON public.email_storage_backends_core(tenant_id);

ALTER TABLE public.email_storage_backends_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_storage_backends_core_tenant ON public.email_storage_backends_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_storage_backends_core TO authenticated;

-- ─────────────────────────────────────────────────────
-- 10) email_audit_core
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_audit_core (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type email_audit_event_type NOT NULL,
  message_id uuid NULL,
  link_id uuid NULL,
  actor_user_id uuid NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_email_audit_core_tenant_created_at ON public.email_audit_core(tenant_id, created_at DESC);

ALTER TABLE public.email_audit_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY email_audit_core_tenant ON public.email_audit_core
  FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT ON public.email_audit_core TO authenticated;
