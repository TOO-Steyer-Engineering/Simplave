-- VPGH-02: Persistente Governance-Approvals für Vendor Payment Runs.
-- Vier-Augen-Freigaben als nachvollziehbare Sign-off-Events.

CREATE TABLE IF NOT EXISTS public.vendor_payment_run_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES public.vendor_payment_runs(id) ON DELETE CASCADE,
  export_id uuid NULL REFERENCES public.vendor_payment_run_exports(id) ON DELETE CASCADE,
  approval_scope text NOT NULL CHECK (approval_scope IN ('export_approval', 'submission')),
  approval_stage text NOT NULL CHECK (approval_stage IN ('first', 'second')),
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_role_code text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  decision_note text NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.vendor_payment_run_approvals IS 'VPGH-02: Revisionssichere Freigabe-Events für Vendor Payment Runs (Vier-Augen).';

-- Dieselbe Person darf dieselbe Stufe nicht doppelt signieren
CREATE UNIQUE INDEX IF NOT EXISTS idx_vpr_approvals_scope_stage_actor
  ON public.vendor_payment_run_approvals(tenant_id, run_id, approval_scope, approval_stage, actor_user_id)
  WHERE decision = 'approved' AND export_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_vpr_approvals_scope_stage_actor_run_only
  ON public.vendor_payment_run_approvals(tenant_id, run_id, approval_scope, approval_stage, actor_user_id)
  WHERE decision = 'approved' AND export_id IS NULL;

-- Nur eine Freigabe pro Stufe pro Export (first und second jeweils einmal)
CREATE UNIQUE INDEX IF NOT EXISTS idx_vpr_approvals_export_scope_stage_unique
  ON public.vendor_payment_run_approvals(tenant_id, run_id, export_id, approval_scope, approval_stage)
  WHERE decision = 'approved' AND export_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vpr_approvals_tenant_run
  ON public.vendor_payment_run_approvals(tenant_id, run_id);

CREATE INDEX IF NOT EXISTS idx_vpr_approvals_scope_decision
  ON public.vendor_payment_run_approvals(approval_scope, decision);

-- Tenant-check
CREATE OR REPLACE FUNCTION public.vendor_payment_run_approvals_enforce_tenant()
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
  IF NEW.export_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.vendor_payment_run_exports
    WHERE id = NEW.export_id AND run_id = NEW.run_id AND tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'export_id must belong to run and tenant';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vendor_payment_run_approvals_tenant ON public.vendor_payment_run_approvals;
CREATE TRIGGER trg_vendor_payment_run_approvals_tenant
  BEFORE INSERT OR UPDATE ON public.vendor_payment_run_approvals
  FOR EACH ROW
  EXECUTE FUNCTION public.vendor_payment_run_approvals_enforce_tenant();

-- VPGH-03: Vier-Augen – zweiter Approver muss andere Person sein
CREATE OR REPLACE FUNCTION public.vendor_payment_run_approvals_dual_approver_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  first_actor uuid;
BEGIN
  IF NEW.approval_stage = 'second' AND NEW.decision = 'approved' THEN
    SELECT actor_user_id INTO first_actor FROM public.vendor_payment_run_approvals
    WHERE tenant_id = NEW.tenant_id AND run_id = NEW.run_id
      AND (export_id IS NOT DISTINCT FROM NEW.export_id)
      AND approval_scope = NEW.approval_scope AND approval_stage = 'first' AND decision = 'approved'
    LIMIT 1;
    IF first_actor IS NOT NULL AND first_actor = NEW.actor_user_id THEN
      RAISE EXCEPTION 'vpgm_second_approver_must_differ: Second approval must be by a different person';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_vendor_payment_run_approvals_dual ON public.vendor_payment_run_approvals;
CREATE TRIGGER trg_vendor_payment_run_approvals_dual
  BEFORE INSERT ON public.vendor_payment_run_approvals
  FOR EACH ROW
  EXECUTE FUNCTION public.vendor_payment_run_approvals_dual_approver_check();

ALTER TABLE public.vendor_payment_run_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vendor_payment_run_approvals_tenant ON public.vendor_payment_run_approvals;
CREATE POLICY vendor_payment_run_approvals_tenant ON public.vendor_payment_run_approvals
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

GRANT SELECT, INSERT, DELETE ON public.vendor_payment_run_approvals TO authenticated;
