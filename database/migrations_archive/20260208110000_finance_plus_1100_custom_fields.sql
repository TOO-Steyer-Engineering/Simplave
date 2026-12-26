-- =====================================================
-- FINANCE PLUS 1100: Custom Fields (Finance)
-- Schema: finance_plus
-- Configurable extra fields for customers, offers, invoices
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Custom Field Definitions
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_plus.custom_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,

  module text NOT NULL
    CHECK (module IN ('customers', 'offers', 'invoices')),
  field_key text NOT NULL,
  field_type text NOT NULL
    CHECK (field_type IN ('text', 'number', 'date', 'boolean', 'select', 'multiselect')),
  label text NOT NULL,

  is_required boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  visibility_roles jsonb,             -- e.g. ["admin", "gf", "finance"]

  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_custom_fields_tenant_module_key
  ON finance_plus.custom_fields(tenant_id, module, field_key);

ALTER TABLE finance_plus.custom_fields ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS custom_fields_read ON finance_plus.custom_fields;
CREATE POLICY custom_fields_read ON finance_plus.custom_fields
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

DROP POLICY IF EXISTS custom_fields_write ON finance_plus.custom_fields;
CREATE POLICY custom_fields_write ON finance_plus.custom_fields
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plus.custom_fields TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Custom Field Values
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_plus.custom_field_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  custom_field_id uuid NOT NULL REFERENCES finance_plus.custom_fields(id) ON DELETE CASCADE,

  entity_type text NOT NULL
    CHECK (entity_type IN ('customer', 'offer', 'invoice')),
  entity_id uuid NOT NULL,

  value jsonb NOT NULL,

  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_custom_field_values
  ON finance_plus.custom_field_values(custom_field_id, entity_id);

ALTER TABLE finance_plus.custom_field_values ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS custom_field_values_read ON finance_plus.custom_field_values;
CREATE POLICY custom_field_values_read ON finance_plus.custom_field_values
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

DROP POLICY IF EXISTS custom_field_values_write ON finance_plus.custom_field_values;
CREATE POLICY custom_field_values_write ON finance_plus.custom_field_values
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plus.custom_field_values TO authenticated;
