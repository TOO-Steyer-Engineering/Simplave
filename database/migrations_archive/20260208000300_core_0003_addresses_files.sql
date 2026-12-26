-- =====================================================
-- CORE 0003: Addresses & Files (generic, module-spanning)
-- Schema: core
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Addresses (generic, polymorphic via entity_type/entity_id)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  entity_type text NOT NULL
    CHECK (entity_type IN ('customer', 'vendor', 'order', 'invoice', 'offer')),
  entity_id uuid NOT NULL,

  type text NOT NULL DEFAULT 'main'
    CHECK (type IN ('main', 'billing', 'shipping', 'other')),

  company_name text,
  attention text,
  street text NOT NULL,
  street2 text,
  postal_code text NOT NULL,
  city text NOT NULL,
  region text,                       -- Bundesland / Kanton
  country_code text NOT NULL REFERENCES core.countries(code),

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_addresses_tenant_entity
  ON core.addresses(tenant_id, entity_type, entity_id);

ALTER TABLE core.addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS addresses_tenant_read ON core.addresses;
CREATE POLICY addresses_tenant_read ON core.addresses
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS addresses_finance_write ON core.addresses;
CREATE POLICY addresses_finance_write ON core.addresses
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.addresses TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Files (uploads, module-spanning, versionable)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  storage_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint,
  checksum text,

  uploaded_by uuid NOT NULL,          -- references auth user
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE core.files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS files_tenant_read ON core.files;
CREATE POLICY files_tenant_read ON core.files
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS files_finance_write ON core.files;
CREATE POLICY files_finance_write ON core.files
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.files TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) File Links (polymorphic association, versioning support)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.file_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES core.files(id) ON DELETE CASCADE,

  entity_type text NOT NULL
    CHECK (entity_type IN ('customer', 'vendor', 'offer', 'order', 'invoice', 'outbound_message')),
  entity_id uuid NOT NULL,

  category text NOT NULL DEFAULT 'attachment'
    CHECK (category IN ('attachment', 'pdf', 'signed', 'other')),

  version_group text,                -- e.g. "offer-main-pdf"
  version int,
  visibility text NOT NULL DEFAULT 'internal'
    CHECK (visibility IN ('admin_only', 'finance', 'internal', 'all_roles')),

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_file_links_tenant_entity
  ON core.file_links(tenant_id, entity_type, entity_id);

ALTER TABLE core.file_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS file_links_tenant_read ON core.file_links;
CREATE POLICY file_links_tenant_read ON core.file_links
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS file_links_finance_write ON core.file_links;
CREATE POLICY file_links_finance_write ON core.file_links
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.file_links TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Add FK: tenant_settings.logo_file_id → core.files
-- ─────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'tenant_settings_logo_file_id_fk'
      AND table_schema = 'public' AND table_name = 'tenant_settings'
  ) THEN
    ALTER TABLE public.tenant_settings
      ADD CONSTRAINT tenant_settings_logo_file_id_fk
      FOREIGN KEY (logo_file_id) REFERENCES core.files(id) ON DELETE SET NULL;
  END IF;
END $$;
