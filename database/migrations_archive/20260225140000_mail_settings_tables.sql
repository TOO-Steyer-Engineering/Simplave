-- P6-10: Mail settings tables + RLS (no secrets stored)
-- Never store raw OAuth tokens or SMTP passwords; store only metadata.
-- RLS: plus_admin manage; regular users read-only as required.

CREATE TABLE IF NOT EXISTS public.mail_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'disabled' CHECK (mode IN ('disabled', 'manual', 'provider')),
  default_from_name text NULL,
  default_reply_to text NULL,
  logging_bcc text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_mail_settings_tenant UNIQUE (tenant_id)
);

CREATE INDEX idx_mail_settings_tenant ON public.mail_settings(tenant_id);

ALTER TABLE public.mail_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY mail_settings_tenant_plus_admin ON public.mail_settings
  FOR ALL
  USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());

GRANT SELECT, INSERT, UPDATE ON public.mail_settings TO authenticated;

CREATE TABLE IF NOT EXISTS public.mail_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  label text NOT NULL,
  mailbox_type text NOT NULL DEFAULT 'user' CHECK (mailbox_type IN ('user', 'shared')),
  masked_account text NULL,
  default_from_address text NULL,
  default_reply_to_address text NULL,
  logging_address text NULL,
  is_default boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_mail_identities_tenant ON public.mail_identities(tenant_id);

ALTER TABLE public.mail_identities ENABLE ROW LEVEL SECURITY;

CREATE POLICY mail_identities_tenant_plus_admin ON public.mail_identities
  FOR ALL
  USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());

GRANT SELECT, INSERT, UPDATE ON public.mail_identities TO authenticated;

CREATE TABLE IF NOT EXISTS public.mail_provider_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  identity_id uuid NOT NULL REFERENCES public.mail_identities(id) ON DELETE CASCADE,
  provider_type text NOT NULL CHECK (provider_type IN ('microsoft365_graph', 'google_workspace_gmail', 'imap_smtp')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'connected', 'disconnected', 'error')),
  display_name text NULL,
  scopes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_mail_provider_connections_tenant ON public.mail_provider_connections(tenant_id);
CREATE INDEX idx_mail_provider_connections_identity ON public.mail_provider_connections(identity_id);

ALTER TABLE public.mail_provider_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY mail_provider_connections_tenant_plus_admin ON public.mail_provider_connections
  FOR ALL
  USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());

GRANT SELECT, INSERT, UPDATE ON public.mail_provider_connections TO authenticated;

CREATE TRIGGER mail_settings_updated_at
  BEFORE UPDATE ON public.mail_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER mail_identities_updated_at
  BEFORE UPDATE ON public.mail_identities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER mail_provider_connections_updated_at
  BEFORE UPDATE ON public.mail_provider_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
