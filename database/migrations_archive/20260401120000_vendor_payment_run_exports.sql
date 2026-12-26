-- VPSO-01: Export-Artefaktmodell für Vendor Payment Runs.
-- revisionssicher, tenant-sicher, FK zu vendor_payment_runs.
-- Markierung exported darf nur mit konkretem Artefakt erfolgen.

CREATE TABLE IF NOT EXISTS public.vendor_payment_run_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES public.vendor_payment_runs(id) ON DELETE CASCADE,
  bank_account_id uuid NOT NULL REFERENCES public.company_bank_accounts(id) ON DELETE RESTRICT,
  export_artifact_type text NOT NULL
    CHECK (export_artifact_type IN ('internal_json_v1', 'sepa_credit_transfer_pain_001_001_03_prepared')),
  export_artifact_version text NOT NULL DEFAULT '1',
  export_file_name text NOT NULL,
  export_generated_at timestamptz NOT NULL DEFAULT now(),
  export_generated_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  export_checksum_sha256 text NULL,
  export_payload_metadata jsonb NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_run_exports_run
  ON public.vendor_payment_run_exports(run_id);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_run_exports_tenant
  ON public.vendor_payment_run_exports(tenant_id);

CREATE INDEX IF NOT EXISTS idx_vendor_payment_run_exports_bank_account
  ON public.vendor_payment_run_exports(bank_account_id);

-- Tenant-check: run_id und bank_account_id müssen zum gleichen Tenant gehören
CREATE OR REPLACE FUNCTION public.vendor_payment_run_exports_enforce_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  run_tenant uuid;
BEGIN
  SELECT tenant_id INTO run_tenant FROM public.vendor_payment_runs WHERE id = NEW.run_id;
  IF run_tenant IS NULL THEN
    RAISE EXCEPTION 'run_id not found';
  END IF;
  IF NEW.tenant_id != run_tenant THEN
    RAISE EXCEPTION 'tenant_id must match run tenant';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.company_bank_accounts
    WHERE id = NEW.bank_account_id AND tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'bank_account_id must belong to same tenant';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vendor_payment_run_exports_tenant ON public.vendor_payment_run_exports;
CREATE TRIGGER trg_vendor_payment_run_exports_tenant
  BEFORE INSERT OR UPDATE ON public.vendor_payment_run_exports
  FOR EACH ROW
  EXECUTE FUNCTION public.vendor_payment_run_exports_enforce_tenant();

ALTER TABLE public.vendor_payment_run_exports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vendor_payment_run_exports_tenant ON public.vendor_payment_run_exports;
CREATE POLICY vendor_payment_run_exports_tenant ON public.vendor_payment_run_exports
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

GRANT SELECT, INSERT ON public.vendor_payment_run_exports TO authenticated;
