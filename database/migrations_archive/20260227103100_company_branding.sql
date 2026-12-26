-- =====================================================
-- Company Branding & Letterhead
-- core.company_branding + storage bucket
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) core.company_branding table
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.company_branding (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,

  display_name text,
  primary_color text NOT NULL DEFAULT '#0ea5e9',
  secondary_color text,
  accent_color text,

  logo_file_id uuid REFERENCES core.files(id) ON DELETE SET NULL,
  letterhead_pdf_file_id uuid REFERENCES core.files(id) ON DELETE SET NULL,
  use_letterhead_pdf boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_company_branding_logo_file
  ON core.company_branding(logo_file_id);
CREATE INDEX IF NOT EXISTS idx_company_branding_letterhead_file
  ON core.company_branding(letterhead_pdf_file_id);

-- updated_at trigger
CREATE OR REPLACE FUNCTION core.company_branding_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_company_branding_updated_at ON core.company_branding;
CREATE TRIGGER trg_company_branding_updated_at
  BEFORE UPDATE ON core.company_branding
  FOR EACH ROW EXECUTE FUNCTION core.company_branding_set_updated_at();

-- ─────────────────────────────────────────────────────
-- 2) RLS
-- ─────────────────────────────────────────────────────
ALTER TABLE core.company_branding ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_branding_select_own_tenant ON core.company_branding;
CREATE POLICY company_branding_select_own_tenant ON core.company_branding
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS company_branding_write_manage_only ON core.company_branding;
CREATE POLICY company_branding_write_manage_only ON core.company_branding
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('plus.manage')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('plus.manage')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.company_branding TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) core.files: allow plus.manage to insert (for branding assets)
-- ─────────────────────────────────────────────────────
DROP POLICY IF EXISTS files_plus_manage_insert ON core.files;
CREATE POLICY files_plus_manage_insert ON core.files
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('plus.manage')
  );

-- ─────────────────────────────────────────────────────
-- 4) Storage bucket company-branding
-- ─────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'company-branding',
  'company-branding',
  false,
  10485760, -- 10MB limit (covers logo 2MB + pdf 10MB)
  ARRAY['image/png', 'image/jpeg', 'image/svg+xml', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: tenant-scoped, plus.manage for write
-- Path convention: {tenant_id}/logo/{uuid}.{ext} or {tenant_id}/letterhead/{uuid}.pdf
DROP POLICY IF EXISTS "company_branding_select_own_tenant" ON storage.objects;
CREATE POLICY "company_branding_select_own_tenant" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'company-branding'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS "company_branding_insert_manage" ON storage.objects;
CREATE POLICY "company_branding_insert_manage" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'company-branding'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('plus.manage')
  );

DROP POLICY IF EXISTS "company_branding_update_manage" ON storage.objects;
CREATE POLICY "company_branding_update_manage" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'company-branding'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('plus.manage')
  );

DROP POLICY IF EXISTS "company_branding_delete_manage" ON storage.objects;
CREATE POLICY "company_branding_delete_manage" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'company-branding'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('plus.manage')
  );
