-- Support tickets: local mirror for vendor-hub sync

CREATE TYPE public.support_ticket_status AS ENUM (
  'open',
  'waiting_customer',
  'waiting_support',
  'resolved',
  'closed'
);

CREATE TYPE public.support_sync_status AS ENUM (
  'pending',
  'synced',
  'failed'
);

CREATE TYPE public.support_author_type AS ENUM ('customer', 'support', 'system');

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  hub_ticket_id uuid,
  created_by uuid NOT NULL,
  type text NOT NULL,
  module text NOT NULL,
  subject text NOT NULL,
  status public.support_ticket_status NOT NULL DEFAULT 'open',
  diagnostics_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  sync_status public.support_sync_status NOT NULL DEFAULT 'pending',
  sync_error text,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_tenant
  ON public.support_tickets(tenant_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_tickets_hub
  ON public.support_tickets(hub_ticket_id)
  WHERE hub_ticket_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.support_ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  hub_message_id uuid,
  author_type public.support_author_type NOT NULL,
  author_user_id uuid,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_messages_ticket
  ON public.support_ticket_messages(ticket_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.support_ticket_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.support_ticket_messages(id) ON DELETE CASCADE,
  filename text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL,
  storage_bucket text NOT NULL DEFAULT 'support-ticket-attachments',
  storage_path text NOT NULL,
  hub_storage_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY support_tickets_tenant_select ON public.support_tickets
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

CREATE POLICY support_tickets_tenant_insert ON public.support_tickets
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND created_by = auth.uid());

CREATE POLICY support_tickets_tenant_update ON public.support_tickets
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id());

CREATE POLICY support_messages_select ON public.support_ticket_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_id AND t.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY support_messages_insert ON public.support_ticket_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.support_tickets t
      WHERE t.id = ticket_id AND t.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY support_attachments_select ON public.support_ticket_attachments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.support_ticket_messages m
      JOIN public.support_tickets t ON t.id = m.ticket_id
      WHERE m.id = message_id AND t.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY support_attachments_insert ON public.support_ticket_attachments
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.support_ticket_messages m
      JOIN public.support_tickets t ON t.id = m.ticket_id
      WHERE m.id = message_id AND t.tenant_id = public.current_tenant_id()
    )
  );

-- Storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'support-ticket-attachments',
  'support-ticket-attachments',
  false,
  20971520,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/zip'
  ]::text[]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS support_attachments_storage_select ON storage.objects;
CREATE POLICY support_attachments_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'support-ticket-attachments'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS support_attachments_storage_insert ON storage.objects;
CREATE POLICY support_attachments_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'support-ticket-attachments'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS support_attachments_storage_delete ON storage.objects;
CREATE POLICY support_attachments_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'support-ticket-attachments'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

-- Installation settings extension for hub credentials
ALTER TABLE public.installation_settings
  ADD COLUMN IF NOT EXISTS vendor_hub_url text,
  ADD COLUMN IF NOT EXISTS vendor_hub_instance_key text,
  ADD COLUMN IF NOT EXISTS vendor_hub_installation_id uuid;

GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT SELECT, INSERT ON public.support_ticket_messages TO authenticated;
GRANT SELECT, INSERT ON public.support_ticket_attachments TO authenticated;
