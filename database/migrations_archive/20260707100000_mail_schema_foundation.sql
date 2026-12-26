-- =====================================================
-- MAIL: Schema Foundation
-- Vollintegriertes E-Mail-Management (ersetzt email_*_core/_plus)
-- Schema `mail` mit spezifikationskonformen Tabellen.
-- Zugriff: authenticated (RLS via public.current_tenant_id())
--          mail_service  (RLS via GUC mail.tenant_id, SET LOCAL pro Job)
-- =====================================================

BEGIN;

-- ─────────────────────────────────────────────────────
-- 0) Schema + Service-Rolle
-- ─────────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS mail;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mail_service') THEN
    CREATE ROLE mail_service LOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA mail TO anon, authenticated, service_role, mail_service;

-- Tenant-Aufloesung: authenticated via auth.uid(), mail_service via GUC.
CREATE OR REPLACE FUNCTION mail.current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.current_tenant_id(),
    NULLIF(current_setting('mail.tenant_id', true), '')::uuid
  );
$$;
GRANT EXECUTE ON FUNCTION mail.current_tenant_id() TO authenticated, mail_service, service_role;

-- ─────────────────────────────────────────────────────
-- 1) Enums
-- ─────────────────────────────────────────────────────
CREATE TYPE mail.provider_type AS ENUM ('ews', 'imap_smtp', 'microsoft365_graph', 'google_gmail');
CREATE TYPE mail.account_kind AS ENUM ('personal', 'team', 'shared');
CREATE TYPE mail.folder_role AS ENUM ('inbox', 'sent', 'drafts', 'archive', 'trash', 'spam', 'custom', 'calendar', 'contacts');
CREATE TYPE mail.direction AS ENUM ('inbound', 'outbound');
CREATE TYPE mail.send_status AS ENUM ('queued', 'sending', 'sent', 'failed', 'cancelled');
CREATE TYPE mail.link_role AS ENUM ('primary', 'secondary');
CREATE TYPE mail.link_source AS ENUM ('manual', 'rule', 'number_match', 'sender_match', 'domain_match', 'thread', 'ai');

-- ─────────────────────────────────────────────────────
-- 2) email_accounts (Konto = Provider-Verbindung + Identitaet)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  kind mail.account_kind NOT NULL DEFAULT 'personal',
  provider mail.provider_type NOT NULL,
  display_name text NOT NULL,
  email_address text NOT NULL,
  -- Shared-/Team-Mailbox via EWS-Impersonation/Delegate: Zielpostfach
  target_mailbox_address text NULL,
  -- Provider-Verbindungsdaten
  ews_url text NULL,
  imap_host text NULL,
  imap_port int NULL,
  imap_tls boolean NOT NULL DEFAULT true,
  smtp_host text NULL,
  smtp_port int NULL,
  smtp_tls boolean NOT NULL DEFAULT true,
  allow_self_signed boolean NOT NULL DEFAULT false,
  ca_pem text NULL,
  auth_method text NOT NULL DEFAULT 'basic' CHECK (auth_method IN ('basic', 'ntlm', 'oauth')),
  -- Verschluesselte Credentials (AES-256-GCM, Format v1:<iv>:<tag>:<data>)
  credentials_encrypted text NULL,
  oauth_token_encrypted text NULL,
  oauth_refresh_encrypted text NULL,
  oauth_expires_at timestamptz NULL,
  oauth_scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Sync-Konfiguration
  sync_enabled boolean NOT NULL DEFAULT true,
  sync_mode text NOT NULL DEFAULT 'push' CHECK (sync_mode IN ('push', 'polling', 'manual')),
  polling_interval_minutes int NOT NULL DEFAULT 3 CHECK (polling_interval_minutes BETWEEN 1 AND 1440),
  calendar_sync_enabled boolean NOT NULL DEFAULT false,
  contacts_sync_enabled boolean NOT NULL DEFAULT false,
  -- Identitaet
  default_reply_to_address text NULL,
  signature_html text NULL,
  -- Status
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'error', 'disabled')),
  last_error text NULL,
  last_sync_at timestamptz NULL,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_mail_accounts_tenant_provider_address
  ON mail.email_accounts(tenant_id, provider, lower(email_address));
CREATE INDEX idx_mail_accounts_tenant ON mail.email_accounts(tenant_id);
CREATE INDEX idx_mail_accounts_sync_due ON mail.email_accounts(sync_enabled, status) WHERE sync_enabled = true;

-- ─────────────────────────────────────────────────────
-- 3) email_account_members (Mailbox-ACL)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_account_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member', 'reader')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_mail_account_members UNIQUE (account_id, user_id)
);

CREATE INDEX idx_mail_account_members_user ON mail.email_account_members(tenant_id, user_id);

-- ─────────────────────────────────────────────────────
-- 4) email_folders
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  parent_id uuid NULL REFERENCES mail.email_folders(id) ON DELETE SET NULL,
  role mail.folder_role NOT NULL DEFAULT 'custom',
  name text NOT NULL,
  path text NULL,
  provider_folder_id text NOT NULL,
  sync_token text NULL,
  uidvalidity bigint NULL,
  unread_count int NOT NULL DEFAULT 0,
  total_count int NOT NULL DEFAULT 0,
  is_selectable boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_mail_folders_provider UNIQUE (account_id, provider_folder_id)
);

CREATE INDEX idx_mail_folders_account ON mail.email_folders(account_id);
CREATE INDEX idx_mail_folders_tenant ON mail.email_folders(tenant_id);

-- ─────────────────────────────────────────────────────
-- 5) email_threads
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  subject_normalized text NULL,
  provider_conversation_id text NULL,
  first_message_at timestamptz NULL,
  last_message_at timestamptz NULL,
  message_count int NOT NULL DEFAULT 0,
  unread_count int NOT NULL DEFAULT 0,
  has_attachments boolean NOT NULL DEFAULT false,
  participants jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_mail_threads_provider_conversation
  ON mail.email_threads(account_id, provider_conversation_id)
  WHERE provider_conversation_id IS NOT NULL;
CREATE INDEX idx_mail_threads_tenant_last_message ON mail.email_threads(tenant_id, last_message_at DESC NULLS LAST);
CREATE INDEX idx_mail_threads_account ON mail.email_threads(account_id);

-- ─────────────────────────────────────────────────────
-- 6) email_messages (jede E-Mail genau einmal; Drafts sind Messages)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  folder_id uuid NULL REFERENCES mail.email_folders(id) ON DELETE SET NULL,
  thread_id uuid NULL REFERENCES mail.email_threads(id) ON DELETE SET NULL,
  direction mail.direction NOT NULL,
  is_draft boolean NOT NULL DEFAULT false,
  provider_message_id text NULL,
  internet_message_id text NULL,
  in_reply_to text NULL,
  references_ids text[] NOT NULL DEFAULT '{}',
  subject text NOT NULL DEFAULT '',
  from_address text NULL,
  from_name text NULL,
  snippet text NULL,
  body_html text NULL,
  body_text text NULL,
  sent_at timestamptz NULL,
  received_at timestamptz NULL,
  is_read boolean NOT NULL DEFAULT false,
  is_flagged boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  categories text[] NOT NULL DEFAULT '{}',
  link_status text NOT NULL DEFAULT 'unassigned' CHECK (link_status IN ('unassigned', 'suggested', 'linked')),
  send_status mail.send_status NULL,
  send_error text NULL,
  send_attempts int NOT NULL DEFAULT 0,
  has_attachments boolean NOT NULL DEFAULT false,
  size_bytes bigint NOT NULL DEFAULT 0,
  raw_headers jsonb NULL,
  search_tsv tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('german', coalesce(subject, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(from_address, '') || ' ' || coalesce(from_name, '')), 'B') ||
    setweight(to_tsvector('german', left(coalesce(body_text, ''), 100000)), 'C')
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_mail_messages_provider_uq
  ON mail.email_messages(account_id, provider_message_id)
  WHERE provider_message_id IS NOT NULL;
CREATE INDEX idx_mail_messages_tenant_received ON mail.email_messages(tenant_id, received_at DESC NULLS LAST);
CREATE INDEX idx_mail_messages_folder_received ON mail.email_messages(folder_id, received_at DESC NULLS LAST);
CREATE INDEX idx_mail_messages_thread ON mail.email_messages(thread_id) WHERE thread_id IS NOT NULL;
CREATE INDEX idx_mail_messages_internet_message_id ON mail.email_messages(internet_message_id) WHERE internet_message_id IS NOT NULL;
CREATE INDEX idx_mail_messages_account ON mail.email_messages(account_id);
CREATE INDEX idx_mail_messages_search ON mail.email_messages USING gin(search_tsv);
CREATE INDEX idx_mail_messages_send_queue ON mail.email_messages(send_status) WHERE send_status IN ('queued', 'sending');

-- ─────────────────────────────────────────────────────
-- 7) email_recipients
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES mail.email_messages(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('to', 'cc', 'bcc', 'reply_to')),
  address text NOT NULL,
  name text NULL,
  position int NOT NULL DEFAULT 0
);

CREATE INDEX idx_mail_recipients_message ON mail.email_recipients(message_id);
CREATE INDEX idx_mail_recipients_address ON mail.email_recipients(tenant_id, lower(address));

-- ─────────────────────────────────────────────────────
-- 8) email_attachments
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES mail.email_messages(id) ON DELETE CASCADE,
  filename text NOT NULL,
  content_type text NOT NULL DEFAULT 'application/octet-stream',
  size_bytes bigint NOT NULL DEFAULT 0,
  content_id text NULL,
  is_inline boolean NOT NULL DEFAULT false,
  storage_bucket text NULL,
  storage_path text NULL,
  sha256 text NULL,
  download_status text NOT NULL DEFAULT 'pending' CHECK (download_status IN ('pending', 'stored', 'failed', 'skipped_oversize')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_mail_attachments_message ON mail.email_attachments(message_id);
CREATE INDEX idx_mail_attachments_sha256 ON mail.email_attachments(tenant_id, sha256) WHERE sha256 IS NOT NULL;

-- ─────────────────────────────────────────────────────
-- 9) entity_link_targets (Registry: verknuepfbare Geschaeftsobjekte)
--    Global (nicht mandantenspezifisch); Seed in Datenmigration.
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.entity_link_targets (
  entity_type text PRIMARY KEY,
  -- Target nullable: deaktivierte Platzhalter fuer zukuenftige Module
  target_schema text NULL,
  target_table text NULL,
  display_column text NULL,
  number_column text NULL,
  detail_route text NULL,
  label_key text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 100,
  CONSTRAINT chk_mail_link_targets_enabled CHECK (
    enabled = false OR (target_schema IS NOT NULL AND target_table IS NOT NULL AND display_column IS NOT NULL)
  )
);

-- ─────────────────────────────────────────────────────
-- 10) email_entity_links (polymorphe Verknuepfung, Soft-Unlink)
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_entity_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES mail.email_messages(id) ON DELETE CASCADE,
  thread_id uuid NULL REFERENCES mail.email_threads(id) ON DELETE SET NULL,
  entity_type text NOT NULL REFERENCES mail.entity_link_targets(entity_type),
  entity_id uuid NOT NULL,
  link_role mail.link_role NOT NULL DEFAULT 'secondary',
  confidence numeric(4,3) NOT NULL DEFAULT 1.000 CHECK (confidence >= 0 AND confidence <= 1),
  source mail.link_source NOT NULL DEFAULT 'manual',
  is_suggestion boolean NOT NULL DEFAULT false,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  unlinked_at timestamptz NULL,
  unlinked_by uuid NULL
);

CREATE UNIQUE INDEX idx_mail_entity_links_primary_uq
  ON mail.email_entity_links(message_id, link_role)
  WHERE unlinked_at IS NULL AND link_role = 'primary' AND is_suggestion = false;
CREATE UNIQUE INDEX idx_mail_entity_links_entity_uq
  ON mail.email_entity_links(message_id, entity_type, entity_id)
  WHERE unlinked_at IS NULL;
CREATE INDEX idx_mail_entity_links_entity ON mail.email_entity_links(entity_type, entity_id) WHERE unlinked_at IS NULL;
CREATE INDEX idx_mail_entity_links_message ON mail.email_entity_links(message_id);
CREATE INDEX idx_mail_entity_links_tenant ON mail.email_entity_links(tenant_id);

-- ─────────────────────────────────────────────────────
-- 11) email_sync_logs
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  folder_id uuid NULL REFERENCES mail.email_folders(id) ON DELETE SET NULL,
  run_type text NOT NULL CHECK (run_type IN ('full', 'incremental', 'push', 'manual', 'hierarchy', 'calendar', 'contacts')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'success', 'failed')),
  items_added int NOT NULL DEFAULT 0,
  items_updated int NOT NULL DEFAULT 0,
  items_deleted int NOT NULL DEFAULT 0,
  error text NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_mail_sync_logs_account_started ON mail.email_sync_logs(account_id, started_at DESC);
CREATE INDEX idx_mail_sync_logs_tenant_started ON mail.email_sync_logs(tenant_id, started_at DESC);

-- ─────────────────────────────────────────────────────
-- 12) email_events (Audit + Automations-Quelle)
--     event_type als text: erweiterbar fuer zukuenftige Events (Phase 7).
-- ─────────────────────────────────────────────────────
CREATE TABLE mail.email_events (
  id bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NULL,
  message_id uuid NULL,
  thread_id uuid NULL,
  event_type text NOT NULL,
  actor_user_id uuid NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_mail_events_tenant_created ON mail.email_events(tenant_id, created_at DESC);
CREATE INDEX idx_mail_events_type_id ON mail.email_events(event_type, id);
CREATE INDEX idx_mail_events_message ON mail.email_events(message_id) WHERE message_id IS NOT NULL;

-- ─────────────────────────────────────────────────────
-- 13) updated_at-Trigger
-- ─────────────────────────────────────────────────────
CREATE TRIGGER mail_email_accounts_updated_at
  BEFORE UPDATE ON mail.email_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER mail_email_folders_updated_at
  BEFORE UPDATE ON mail.email_folders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER mail_email_threads_updated_at
  BEFORE UPDATE ON mail.email_threads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER mail_email_messages_updated_at
  BEFORE UPDATE ON mail.email_messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- 14) RLS: eine tenant-basierte Policy je Tabelle
--     (greift fuer authenticated UND mail_service ueber mail.current_tenant_id())
-- ─────────────────────────────────────────────────────
ALTER TABLE mail.email_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_account_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_entity_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY email_accounts_tenant ON mail.email_accounts
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_account_members_tenant ON mail.email_account_members
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_folders_tenant ON mail.email_folders
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_threads_tenant ON mail.email_threads
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_messages_tenant ON mail.email_messages
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_recipients_tenant ON mail.email_recipients
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_attachments_tenant ON mail.email_attachments
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_entity_links_tenant ON mail.email_entity_links
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_sync_logs_tenant ON mail.email_sync_logs
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_events_tenant ON mail.email_events
  FOR ALL USING (tenant_id = mail.current_tenant_id()) WITH CHECK (tenant_id = mail.current_tenant_id());

-- Registry ist global lesbar (kein Tenant-Bezug), Pflege nur per Migration/service_role.
ALTER TABLE mail.entity_link_targets ENABLE ROW LEVEL SECURITY;
CREATE POLICY entity_link_targets_read ON mail.entity_link_targets FOR SELECT USING (true);

-- ─────────────────────────────────────────────────────
-- 15) Grants (Pattern: inventory_postgrest_schema_grants)
-- ─────────────────────────────────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA mail TO authenticated, service_role, mail_service;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA mail TO authenticated, service_role, mail_service;

ALTER DEFAULT PRIVILEGES IN SCHEMA mail
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role, mail_service;
ALTER DEFAULT PRIVILEGES IN SCHEMA mail
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated, service_role, mail_service;

-- Registry: nur lesen fuer normale Rollen
REVOKE INSERT, UPDATE, DELETE ON mail.entity_link_targets FROM authenticated, mail_service;

COMMIT;
