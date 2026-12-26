-- P2-00: Plus Core Tables (entitlements, payments, licenses, invoices, enforcement)
-- Spec: p2_plus_entitlements_payments_licenses_invoices_enforcement

-- -------------------------------------------------------------------
-- 1) Helper: has_plus_admin() - owner/admin/it_admin/managing_director(gf)
-- -------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_plus_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND ur.tenant_id = public.current_tenant_id()
      AND r.tenant_id = public.current_tenant_id()
      AND r.name IN ('owner', 'admin', 'it_admin', 'gf')
  );
$$;
GRANT EXECUTE ON FUNCTION public.has_plus_admin() TO authenticated;

-- -------------------------------------------------------------------
-- 2) plus_addons (catalog - seed from PLUS_ADDONS)
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plus_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  addon_id text NOT NULL UNIQUE,
  name_i18n_key text NOT NULL,
  icon_key text NOT NULL,
  pricing_model text NOT NULL CHECK (pricing_model IN ('subscription_seats', 'annual_license_tenant')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER plus_addons_updated_at
  BEFORE UPDATE ON public.plus_addons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_addons ENABLE ROW LEVEL SECURITY;
CREATE POLICY plus_addons_read_all ON public.plus_addons
  FOR SELECT TO authenticated USING (true);
CREATE POLICY plus_addons_write_admin ON public.plus_addons
  FOR ALL TO authenticated
  USING (public.has_plus_admin()) WITH CHECK (public.has_plus_admin());
GRANT SELECT ON public.plus_addons TO authenticated;

-- -------------------------------------------------------------------
-- 3) plus_plans (pricing plans per addon)
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plus_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  addon_id text NOT NULL REFERENCES public.plus_addons(addon_id) ON DELETE CASCADE,
  interval text NOT NULL CHECK (interval IN ('quarterly', 'semiannual', 'annual')),
  price_per_seat numeric(12,2),
  price_tenant numeric(12,2),
  currency text NOT NULL DEFAULT 'EUR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_plan_price CHECK (
    (price_per_seat IS NOT NULL AND price_tenant IS NULL) OR
    (price_per_seat IS NULL AND price_tenant IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_plus_plans_addon_interval ON public.plus_plans(addon_id, interval);
CREATE TRIGGER plus_plans_updated_at
  BEFORE UPDATE ON public.plus_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plus_plans_read_all ON public.plus_plans
  FOR SELECT TO authenticated USING (true);
CREATE POLICY plus_plans_write_admin ON public.plus_plans
  FOR ALL TO authenticated
  USING (public.has_plus_admin()) WITH CHECK (public.has_plus_admin());
GRANT SELECT ON public.plus_plans TO authenticated;

-- -------------------------------------------------------------------
-- 4) plus_entitlements (tenant addon state)
-- -------------------------------------------------------------------
CREATE TYPE public.plus_entitlement_status AS ENUM (
  'active', 'trial', 'grace_retry', 'grace_suspended', 'expired', 'cancelled'
);

CREATE TABLE IF NOT EXISTS public.plus_entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_id text NOT NULL REFERENCES public.plus_addons(addon_id) ON DELETE CASCADE,
  status public.plus_entitlement_status NOT NULL DEFAULT 'trial',
  seat_count int NOT NULL DEFAULT 1,
  trial_ends_at timestamptz,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  grace_retry_at timestamptz,
  grace_suspend_at timestamptz,
  payment_provider_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_plus_entitlements_tenant_addon UNIQUE (tenant_id, addon_id)
);

CREATE INDEX IF NOT EXISTS idx_plus_entitlements_tenant ON public.plus_entitlements(tenant_id);
CREATE INDEX IF NOT EXISTS idx_plus_entitlements_status ON public.plus_entitlements(status);
CREATE TRIGGER plus_entitlements_updated_at
  BEFORE UPDATE ON public.plus_entitlements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_entitlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY plus_entitlements_tenant_read ON public.plus_entitlements
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY plus_entitlements_admin_write ON public.plus_entitlements
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plus_entitlements TO authenticated;

-- -------------------------------------------------------------------
-- 5) plus_seat_assignments (user seats per addon)
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plus_seat_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_id text NOT NULL REFERENCES public.plus_addons(addon_id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_plus_seat_assignments UNIQUE (tenant_id, addon_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_plus_seat_assignments_tenant_addon ON public.plus_seat_assignments(tenant_id, addon_id);
CREATE INDEX IF NOT EXISTS idx_plus_seat_assignments_user ON public.plus_seat_assignments(user_id);
CREATE TRIGGER plus_seat_assignments_updated_at
  BEFORE UPDATE ON public.plus_seat_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_seat_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY plus_seat_assignments_tenant_read ON public.plus_seat_assignments
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY plus_seat_assignments_admin_write ON public.plus_seat_assignments
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plus_seat_assignments TO authenticated;

-- -------------------------------------------------------------------
-- 6) plus_license_keys (hash + masked only - never plaintext)
-- -------------------------------------------------------------------
CREATE TYPE public.plus_license_key_status AS ENUM ('available', 'bound', 'revoked');

CREATE TABLE IF NOT EXISTS public.plus_license_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_id text NOT NULL REFERENCES public.plus_addons(addon_id) ON DELETE CASCADE,
  key_hash text NOT NULL,
  key_masked text NOT NULL,
  bound_user_email text,
  status public.plus_license_key_status NOT NULL DEFAULT 'available',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_plus_license_keys_hash_tenant_addon UNIQUE (tenant_id, addon_id, key_hash)
);

CREATE INDEX IF NOT EXISTS idx_plus_license_keys_tenant_addon ON public.plus_license_keys(tenant_id, addon_id);
CREATE TRIGGER plus_license_keys_updated_at
  BEFORE UPDATE ON public.plus_license_keys
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_license_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY plus_license_keys_admin_only ON public.plus_license_keys
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plus_license_keys TO authenticated;

-- -------------------------------------------------------------------
-- 7) plus_invoices
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plus_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_id text NOT NULL,
  billing_period_start date NOT NULL,
  billing_period_end date NOT NULL,
  amount_cents int NOT NULL,
  currency text NOT NULL DEFAULT 'EUR',
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed')),
  provider_invoice_id text,
  file_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_plus_invoices_tenant ON public.plus_invoices(tenant_id);
CREATE TRIGGER plus_invoices_updated_at
  BEFORE UPDATE ON public.plus_invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY plus_invoices_tenant_read ON public.plus_invoices
  FOR SELECT USING (tenant_id = public.current_tenant_id());
CREATE POLICY plus_invoices_admin_all ON public.plus_invoices
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());
GRANT SELECT, INSERT, UPDATE ON public.plus_invoices TO authenticated;

-- -------------------------------------------------------------------
-- 8) plus_export_jobs (downgrade export window 30 days)
-- -------------------------------------------------------------------
CREATE TYPE public.plus_export_job_status AS ENUM ('pending', 'processing', 'completed', 'failed');

CREATE TABLE IF NOT EXISTS public.plus_export_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_id text NOT NULL,
  requested_by_user_id uuid NOT NULL,
  status public.plus_export_job_status NOT NULL DEFAULT 'pending',
  file_ref text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_plus_export_jobs_tenant ON public.plus_export_jobs(tenant_id);
CREATE TRIGGER plus_export_jobs_updated_at
  BEFORE UPDATE ON public.plus_export_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_export_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY plus_export_jobs_tenant_admin ON public.plus_export_jobs
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());
GRANT SELECT, INSERT, UPDATE ON public.plus_export_jobs TO authenticated;
