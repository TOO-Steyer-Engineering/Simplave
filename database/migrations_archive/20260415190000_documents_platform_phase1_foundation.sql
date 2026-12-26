-- Documents Platform — Foundations Phase 1 (spec: documents_foundations_phase1_v1)
-- Kanonisches Dokument-Grundobjekt + Tenant-Settings + RLS + Permissions
-- Idempotent, kein zweites Blob-System: Medien weiter über core.files

-- ─────────────────────────────────────────────────────
-- 1) Permissions (RBAC)
-- ─────────────────────────────────────────────────────
INSERT INTO public.permissions (key, description) VALUES
  ('documents.platform.read', 'Read global platform documents (tenant-scoped)'),
  ('documents.platform.manage', 'Create/update global platform documents (tenant-scoped)')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key IN ('documents.platform.read', 'documents.platform.manage')
  AND r.name IN ('admin', 'IT/Admin', 'it_admin', 'gf', 'office')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key = 'documents.platform.read'
  AND r.name IN ('finance', 'Finance', 'hr', 'HR', 'project_lead', 'site_manager')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.key = 'documents.platform.manage'
  AND r.name IN ('finance', 'Finance', 'office', 'gf', 'admin', 'IT/Admin', 'it_admin')
  AND NOT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- ─────────────────────────────────────────────────────
-- 2) tenant_settings — Dokumenten-Grundkonfiguration
-- ─────────────────────────────────────────────────────
ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS documents_module_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS documents_mode text NOT NULL DEFAULT 'basic'
    CHECK (documents_mode IN ('basic', 'plus')),
  ADD COLUMN IF NOT EXISTS documents_jurisdiction_country_code text,
  ADD COLUMN IF NOT EXISTS documents_storage_mode text NOT NULL DEFAULT 'internal'
    CHECK (documents_storage_mode IN ('internal')),
  ADD COLUMN IF NOT EXISTS documents_ingress_manual_upload_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS documents_ocr_config_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS documents_ki_fallback_mode text NOT NULL DEFAULT 'forbidden'
    CHECK (documents_ki_fallback_mode IN ('forbidden', 'optional', 'allowed')),
  ADD COLUMN IF NOT EXISTS documents_default_confidentiality text NOT NULL DEFAULT 'internal'
    CHECK (documents_default_confidentiality IN ('internal', 'restricted', 'highly_restricted')),
  ADD COLUMN IF NOT EXISTS documents_retention_default_policy_code text,
  ADD COLUMN IF NOT EXISTS documents_hub_sidebar_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.tenant_settings.documents_module_enabled IS 'Phase1: globales Dokumentenmodul aktiv';
COMMENT ON COLUMN public.tenant_settings.documents_ocr_config_enabled IS 'Phase1: nur Konfigurationsflag, keine OCR-Engine';
COMMENT ON COLUMN public.tenant_settings.documents_ki_fallback_mode IS 'Plus später; Basic default forbidden';

-- ─────────────────────────────────────────────────────
-- 3) core.documents — fachliches Dokument (getrennt von core.files)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  company_id uuid NULL REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL,
  location_id uuid NULL REFERENCES core.sites(id) ON DELETE SET NULL,

  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'ingested', 'under_review', 'validated', 'archived', 'deletion_scheduled')),

  primary_entity_type text NOT NULL DEFAULT 'none'
    CHECK (primary_entity_type IN ('none', 'invoice', 'offer', 'order', 'project', 'employee', 'vendor', 'customer')),
  primary_entity_id uuid NULL,

  current_file_id uuid NULL REFERENCES core.files(id) ON DELETE SET NULL,

  confidentiality text NOT NULL DEFAULT 'internal'
    CHECK (confidentiality IN ('internal', 'restricted', 'highly_restricted')),

  jurisdiction_country_code text NULL,
  retention_policy_code text NULL,

  validated_at timestamptz NULL,
  validated_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,

  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_core_documents_tenant ON core.documents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_core_documents_primary ON core.documents(tenant_id, primary_entity_type, primary_entity_id);
CREATE INDEX IF NOT EXISTS idx_core_documents_status ON core.documents(tenant_id, status);

ALTER TABLE core.documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS core_documents_tenant_select ON core.documents;
CREATE POLICY core_documents_tenant_select ON core.documents
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.read')
  );

DROP POLICY IF EXISTS core_documents_tenant_insert ON core.documents;
CREATE POLICY core_documents_tenant_insert ON core.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

DROP POLICY IF EXISTS core_documents_tenant_update ON core.documents;
CREATE POLICY core_documents_tenant_update ON core.documents
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.documents TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) core.files — zusätzliche INSERT-Policy für Plattform-Uploads (neben Finance)
-- ─────────────────────────────────────────────────────
DROP POLICY IF EXISTS files_platform_documents_insert ON core.files;
CREATE POLICY files_platform_documents_insert ON core.files
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

DROP POLICY IF EXISTS files_platform_documents_update ON core.files;
CREATE POLICY files_platform_documents_update ON core.files
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('documents.platform.manage')
  );

-- ─────────────────────────────────────────────────────
-- 5) Storage bucket platform-documents (intern)
-- ─────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'platform-documents',
  'platform-documents',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]::text[]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS platform_documents_storage_select ON storage.objects;
CREATE POLICY platform_documents_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'platform-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('documents.platform.read')
  );

DROP POLICY IF EXISTS platform_documents_storage_insert ON storage.objects;
CREATE POLICY platform_documents_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'platform-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('documents.platform.manage')
  );

DROP POLICY IF EXISTS platform_documents_storage_update ON storage.objects;
CREATE POLICY platform_documents_storage_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'platform-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('documents.platform.manage')
  )
  WITH CHECK (
    bucket_id = 'platform-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS platform_documents_storage_delete ON storage.objects;
CREATE POLICY platform_documents_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'platform-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('documents.platform.manage')
  );
