-- =====================================================
-- TEMPLATES: Schemas, Enums, Core Tables
-- Document Builder - 1:1 per spec
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Schemas
-- ─────────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS templates_core;
CREATE SCHEMA IF NOT EXISTS templates_plus;

GRANT USAGE ON SCHEMA templates_core TO authenticated;
GRANT USAGE ON SCHEMA templates_plus TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Enums
-- ─────────────────────────────────────────────────────
CREATE TYPE templates_core.template_mode AS ENUM ('pdf_background_overlay', 'builder_native');
CREATE TYPE templates_core.template_status AS ENUM ('draft', 'active', 'archived');
CREATE TYPE templates_core.template_scope AS ENUM ('tenant_default', 'customer_override');
CREATE TYPE templates_core.generated_doc_status AS ENUM ('draft', 'previewed', 'finalized', 'sent', 'printed', 'voided');
CREATE TYPE templates_core.asset_kind AS ENUM ('logo', 'signature', 'stamp', 'background_pdf', 'image_generic');
CREATE TYPE templates_core.editor_unit AS ENUM ('mm');
CREATE TYPE templates_core.font_weight AS ENUM ('normal', 'bold');
CREATE TYPE templates_core.text_align AS ENUM ('left', 'center', 'right', 'justify');
CREATE TYPE templates_core.line_style AS ENUM ('solid', 'dashed', 'dotted');
CREATE TYPE templates_core.validation_severity AS ENUM ('info', 'warning', 'error', 'blocker');
CREATE TYPE templates_core.output_format AS ENUM ('pdf', 'html', 'email');

-- ─────────────────────────────────────────────────────
-- 3) templates_plus: permission_definitions + role_permission_assignments (before has_permission)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_plus.permission_definitions (
  key text PRIMARY KEY,
  label_i18n jsonb NOT NULL
);

INSERT INTO templates_plus.permission_definitions (key, label_i18n) VALUES
  ('templates.manage', '{"de": "Vorlagen verwalten", "en": "Manage templates"}'::jsonb),
  ('templates.use', '{"de": "Vorlagen verwenden", "en": "Use templates"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS templates_plus.role_permission_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  role_name text NOT NULL,
  permission_key text NOT NULL REFERENCES templates_plus.permission_definitions(key),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_role_perm UNIQUE (tenant_id, role_name, permission_key)
);

CREATE INDEX idx_role_perm_tenant ON templates_plus.role_permission_assignments(tenant_id);

ALTER TABLE templates_plus.role_permission_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY role_perm_select_own ON templates_plus.role_permission_assignments
  FOR SELECT USING (tenant_id = public.current_tenant_id());
GRANT SELECT ON templates_plus.role_permission_assignments TO authenticated;

-- Seed role_permission_assignments: admin+gf -> templates.manage; all roles -> templates.use
INSERT INTO templates_plus.role_permission_assignments (tenant_id, role_name, permission_key)
SELECT t.id, r.name, 'templates.manage'
FROM public.tenants t
JOIN public.roles r ON r.tenant_id = t.id AND r.name IN ('admin', 'gf')
ON CONFLICT (tenant_id, role_name, permission_key) DO NOTHING;

INSERT INTO templates_plus.role_permission_assignments (tenant_id, role_name, permission_key)
SELECT t.id, r.name, 'templates.use'
FROM public.tenants t
JOIN public.roles r ON r.tenant_id = t.id
ON CONFLICT (tenant_id, role_name, permission_key) DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 4) has_permission (templates.manage, templates.use)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.has_permission(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    JOIN templates_plus.role_permission_assignments rpa
      ON rpa.tenant_id = r.tenant_id AND rpa.role_name = r.name AND rpa.permission_key = p_key
    WHERE ur.user_id = auth.uid()
      AND r.tenant_id = public.current_tenant_id()
      AND rpa.is_active = true
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_permission(text) TO authenticated;

-- ─────────────────────────────────────────────────────
-- 6) render_profiles (no FK to other template tables)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_core.render_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  output_formats jsonb NOT NULL DEFAULT '["pdf"]'::jsonb,
  renderer_engine text NOT NULL,
  engine_options jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_render_profile_code UNIQUE (tenant_id, code)
);

CREATE INDEX idx_render_profiles_tenant ON templates_core.render_profiles(tenant_id);

ALTER TABLE templates_core.render_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY render_profiles_select_own_tenant ON templates_core.render_profiles
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY render_profiles_write_manage_only ON templates_core.render_profiles
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'));
GRANT SELECT, INSERT, UPDATE, DELETE ON templates_core.render_profiles TO authenticated;

-- ─────────────────────────────────────────────────────
-- 7) template_document_types
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_core.template_document_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name_i18n jsonb NOT NULL,
  description_i18n jsonb NULL,
  default_language text NOT NULL DEFAULT 'de',
  available_languages jsonb NOT NULL DEFAULT '["de","en"]'::jsonb,
  category_code text NULL,
  print_check_required boolean NOT NULL DEFAULT true,
  output_formats jsonb NOT NULL DEFAULT '["pdf"]'::jsonb,
  render_profile_ref uuid NULL REFERENCES templates_core.render_profiles(id) ON DELETE SET NULL,
  print_check_profile_ref uuid NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_doc_type_tenant_code UNIQUE (tenant_id, code),
  CONSTRAINT chk_doc_type_output_formats_not_empty CHECK (jsonb_array_length(output_formats) >= 1),
  CONSTRAINT chk_doc_type_pdf_required CHECK (output_formats @> '["pdf"]'::jsonb)
);

CREATE INDEX idx_doc_type_tenant ON templates_core.template_document_types(tenant_id);

ALTER TABLE templates_core.template_document_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY doc_type_select_own_tenant ON templates_core.template_document_types
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY doc_type_write_manage_only ON templates_core.template_document_types
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'));
GRANT SELECT, INSERT, UPDATE, DELETE ON templates_core.template_document_types TO authenticated;

-- ─────────────────────────────────────────────────────
-- 8) print_check_profiles
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_core.print_check_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type_id uuid NOT NULL REFERENCES templates_core.template_document_types(id) ON DELETE CASCADE,
  code text NOT NULL,
  rules_json jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_print_check_code UNIQUE (tenant_id, document_type_id, code)
);

ALTER TABLE templates_core.print_check_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY print_check_select_own_tenant ON templates_core.print_check_profiles
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY print_check_write_manage_only ON templates_core.print_check_profiles
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'));
GRANT SELECT, INSERT, UPDATE, DELETE ON templates_core.print_check_profiles TO authenticated;

ALTER TABLE templates_core.template_document_types
  ADD CONSTRAINT fk_doc_type_print_check
  FOREIGN KEY (print_check_profile_ref) REFERENCES templates_core.print_check_profiles(id) ON DELETE SET NULL;

-- ─────────────────────────────────────────────────────
-- 9) template_definitions (without active_version_id first)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_core.template_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type_id uuid NOT NULL REFERENCES templates_core.template_document_types(id) ON DELETE CASCADE,
  scope templates_core.template_scope NOT NULL DEFAULT 'tenant_default',
  customer_id uuid NULL REFERENCES finance.customers(id) ON DELETE CASCADE,
  name text NOT NULL,
  mode templates_core.template_mode NOT NULL,
  status templates_core.template_status NOT NULL DEFAULT 'draft',
  active_version_id uuid NULL,
  created_by uuid NULL REFERENCES auth.users(id),
  updated_by uuid NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_customer_override_requires_customer CHECK (NOT (scope = 'customer_override' AND customer_id IS NULL)),
  CONSTRAINT chk_customer_null_for_tenant_default CHECK (NOT (scope = 'tenant_default' AND customer_id IS NOT NULL))
);

CREATE INDEX idx_tpl_def_tenant_doc_type ON templates_core.template_definitions(tenant_id, document_type_id);
CREATE INDEX idx_tpl_def_scope_customer ON templates_core.template_definitions(tenant_id, scope, customer_id);

ALTER TABLE templates_core.template_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tpl_def_select_own_tenant ON templates_core.template_definitions
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY tpl_def_write_manage_only ON templates_core.template_definitions
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'));
GRANT SELECT, INSERT, UPDATE, DELETE ON templates_core.template_definitions TO authenticated;

-- ─────────────────────────────────────────────────────
-- 10) template_versions
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_core.template_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  template_id uuid NOT NULL REFERENCES templates_core.template_definitions(id) ON DELETE CASCADE,
  version_number int NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  page_size text NOT NULL DEFAULT 'A4',
  unit templates_core.editor_unit NOT NULL DEFAULT 'mm',
  grid_mm numeric NOT NULL DEFAULT 2,
  snap_enabled boolean NOT NULL DEFAULT true,
  safe_area jsonb NOT NULL DEFAULT '{}'::jsonb,
  theme_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  layout_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  variable_keys jsonb NOT NULL DEFAULT '[]'::jsonb,
  background_asset_ref jsonb NULL,
  background_transform jsonb NULL,
  change_note text NULL,
  created_by uuid NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_tpl_version UNIQUE (template_id, version_number),
  CONSTRAINT chk_a4_only CHECK (page_size = 'A4'),
  CONSTRAINT chk_variable_keys_is_array CHECK (jsonb_typeof(variable_keys) = 'array')
);

CREATE INDEX idx_tpl_version_active ON templates_core.template_versions(template_id, is_active);

ALTER TABLE templates_core.template_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY tpl_version_select_own_tenant ON templates_core.template_versions
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY tpl_version_write_manage_only ON templates_core.template_versions
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'));
GRANT SELECT, INSERT, UPDATE, DELETE ON templates_core.template_versions TO authenticated;

ALTER TABLE templates_core.template_definitions
  ADD CONSTRAINT fk_tpl_def_active_version
  FOREIGN KEY (active_version_id) REFERENCES templates_core.template_versions(id) ON DELETE SET NULL;

-- ─────────────────────────────────────────────────────
-- 11) variable_registry
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_core.variable_registry (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type_id uuid NULL REFERENCES templates_core.template_document_types(id) ON DELETE CASCADE,
  group_path text NOT NULL,
  key text NOT NULL,
  source text NOT NULL,
  type text NOT NULL,
  required boolean NOT NULL DEFAULT false,
  formatting_rules jsonb NULL,
  label_i18n jsonb NOT NULL,
  description_i18n jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_var_key_scoped UNIQUE (tenant_id, document_type_id, key)
);

CREATE INDEX idx_var_tenant_group ON templates_core.variable_registry(tenant_id, group_path);

ALTER TABLE templates_core.variable_registry ENABLE ROW LEVEL SECURITY;
CREATE POLICY var_reg_select_own_tenant ON templates_core.variable_registry
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY var_reg_write_manage_only ON templates_core.variable_registry
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_permission('templates.manage'));
GRANT SELECT, INSERT, UPDATE, DELETE ON templates_core.variable_registry TO authenticated;

-- ─────────────────────────────────────────────────────
-- 12) generated_documents
-- legal_entity_ref -> hr_core_legal_entities (company legal entities)
-- pdf_file_id -> core.files
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS templates_core.generated_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type_id uuid NOT NULL REFERENCES templates_core.template_document_types(id) ON DELETE CASCADE,
  business_object_ref jsonb NULL,
  legal_entity_ref uuid NOT NULL REFERENCES public.hr_core_legal_entities(id) ON DELETE RESTRICT,
  template_id uuid NOT NULL REFERENCES templates_core.template_definitions(id) ON DELETE CASCADE,
  template_version_id uuid NOT NULL REFERENCES templates_core.template_versions(id) ON DELETE CASCADE,
  render_profile_ref uuid NULL REFERENCES templates_core.render_profiles(id) ON DELETE SET NULL,
  render_locale text NOT NULL,
  status templates_core.generated_doc_status NOT NULL DEFAULT 'draft',
  data_snapshot jsonb NOT NULL,
  pdf_file_id uuid NULL REFERENCES core.files(id) ON DELETE SET NULL,
  previewed_at timestamptz NULL,
  finalized_at timestamptz NULL,
  created_by uuid NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_gen_doc_tenant ON templates_core.generated_documents(tenant_id);
CREATE INDEX idx_gen_doc_status ON templates_core.generated_documents(status);
CREATE INDEX idx_gen_doc_created_at ON templates_core.generated_documents(created_at DESC);

ALTER TABLE templates_core.generated_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY gen_doc_select_own_tenant ON templates_core.generated_documents
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY gen_doc_insert_own_tenant ON templates_core.generated_documents
  FOR INSERT WITH CHECK (tenant_id = public.current_tenant_id());
CREATE POLICY gen_doc_update_own_tenant ON templates_core.generated_documents
  FOR UPDATE USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());
GRANT SELECT, INSERT, UPDATE ON templates_core.generated_documents TO authenticated;
