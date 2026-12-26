-- FPIBAT1: Kanonische Ausgangsrechnung — Projektachse + getrennte Projekt-Freigabe (nicht in invoice.status).

-- 1) Projektbezug auf public.finance_invoices
ALTER TABLE public.finance_invoices
  ADD COLUMN IF NOT EXISTS project_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'finance_invoices_project_id_fkey'
  ) THEN
    ALTER TABLE public.finance_invoices
      ADD CONSTRAINT finance_invoices_project_id_fkey
      FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_finance_invoices_tenant_project
  ON public.finance_invoices(tenant_id, project_id)
  WHERE project_id IS NOT NULL;

COMMENT ON COLUMN public.finance_invoices.project_id IS
  'FPIBAT1: Optionale Projekt-Verknüpfung; Freigabe siehe finance_invoice_project_approvals.';

-- 2) Tenant-Kohärenz Projekt ↔ Rechnung
CREATE OR REPLACE FUNCTION public.finance_invoices_enforce_project_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.project_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = NEW.project_id AND p.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'finance_invoices: project_id tenant mismatch or unknown project';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_finance_invoices_enforce_project_tenant ON public.finance_invoices;
CREATE TRIGGER trg_finance_invoices_enforce_project_tenant
  BEFORE INSERT OR UPDATE OF project_id, tenant_id ON public.finance_invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_invoices_enforce_project_tenant();

-- 3) Projekt-Freigabe (orthogonal zu finance invoice lifecycle status)
CREATE TABLE IF NOT EXISTS public.finance_invoice_project_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.finance_invoices(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  approval_state text NOT NULL CHECK (approval_state IN ('pending', 'approved', 'rejected')),
  approval_role_basis text NOT NULL DEFAULT 'project_lead_like',
  approved_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  rejected_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  rejected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_invoice_project_approvals_invoice_uq UNIQUE (invoice_id)
);

CREATE INDEX IF NOT EXISTS idx_fin_invoice_proj_appr_tenant_invoice
  ON public.finance_invoice_project_approvals(tenant_id, invoice_id);

CREATE INDEX IF NOT EXISTS idx_fin_invoice_proj_appr_tenant_project
  ON public.finance_invoice_project_approvals(tenant_id, project_id);

COMMENT ON TABLE public.finance_invoice_project_approvals IS
  'FPIBAT1: Projekt-Freigabe für kanonische Finance-Rechnung; nicht in finance_invoices.status gemischt.';

-- 4) Sync: bei gesetztem project_id Zeile pending; bei Entfernen löschen; bei Projektwechsel zurücksetzen
CREATE OR REPLACE FUNCTION public.finance_invoice_project_approvals_sync_from_invoice()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.project_id IS NOT DISTINCT FROM NEW.project_id THEN
    RETURN NEW;
  END IF;

  IF NEW.project_id IS NULL THEN
    DELETE FROM public.finance_invoice_project_approvals WHERE invoice_id = NEW.id;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.finance_invoice_project_approvals (
      tenant_id, invoice_id, project_id, approval_state, approval_role_basis
    )
    VALUES (
      NEW.tenant_id, NEW.id, NEW.project_id, 'pending', 'project_lead_like'
    );
    RETURN NEW;
  END IF;

  DELETE FROM public.finance_invoice_project_approvals WHERE invoice_id = NEW.id;
  INSERT INTO public.finance_invoice_project_approvals (
    tenant_id, invoice_id, project_id, approval_state, approval_role_basis
  )
  VALUES (
    NEW.tenant_id, NEW.id, NEW.project_id, 'pending', 'project_lead_like'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_fin_inv_proj_appr_sync ON public.finance_invoices;
CREATE TRIGGER trg_fin_inv_proj_appr_sync
  AFTER INSERT OR UPDATE OF project_id ON public.finance_invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_invoice_project_approvals_sync_from_invoice();

-- updated_at
DROP TRIGGER IF EXISTS trg_fin_invoice_proj_appr_updated ON public.finance_invoice_project_approvals;
CREATE TRIGGER trg_fin_invoice_proj_appr_updated
  BEFORE UPDATE ON public.finance_invoice_project_approvals
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_core_set_updated_at();

ALTER TABLE public.finance_invoice_project_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_invoice_project_approvals_select ON public.finance_invoice_project_approvals;
DROP POLICY IF EXISTS finance_invoice_project_approvals_write ON public.finance_invoice_project_approvals;

CREATE POLICY finance_invoice_project_approvals_select ON public.finance_invoice_project_approvals
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

-- Projektleitungs-ähnliche Rollen: Lesen der Freigabezeile für ihr Projekt (ohne Finance-Manage)
CREATE POLICY finance_invoice_project_approvals_select_project_eligible ON public.finance_invoice_project_approvals
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1
      FROM public.hr_core_employees e
      INNER JOIN public.project_members pm
        ON pm.employee_id = e.id
       AND pm.tenant_id = finance_invoice_project_approvals.tenant_id
      WHERE e.user_id = auth.uid()
        AND pm.project_id = finance_invoice_project_approvals.project_id
        AND pm.member_role IN ('project_lead', 'site_manager', 'pl', 'tpl', 'bl')
    )
  );

CREATE POLICY finance_invoice_project_approvals_write ON public.finance_invoice_project_approvals
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_invoice_project_approvals TO authenticated;

-- 5) Freigabe/Ablehnung durch berechtigte Projektrollen (ohne direktes RLS-UPDATE für Nicht-Finance)
CREATE OR REPLACE FUNCTION public.finance_invoice_project_approval_decide(
  p_invoice_id uuid,
  p_decision text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
  v_project uuid;
  v_emp uuid;
  v_role text;
BEGIN
  IF p_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: invalid decision';
  END IF;

  SELECT fi.tenant_id, fi.project_id
    INTO v_tenant, v_project
  FROM public.finance_invoices fi
  WHERE fi.id = p_invoice_id;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: invoice not found';
  END IF;
  IF v_tenant != public.current_tenant_id() THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: tenant scope';
  END IF;
  IF v_project IS NULL THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: invoice has no project';
  END IF;

  SELECT e.id INTO v_emp
  FROM public.hr_core_employees e
  WHERE e.tenant_id = v_tenant AND e.user_id = auth.uid()
  LIMIT 1;

  IF v_emp IS NULL THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: no employee for user';
  END IF;

  SELECT pm.member_role INTO v_role
  FROM public.project_members pm
  WHERE pm.tenant_id = v_tenant
    AND pm.project_id = v_project
    AND pm.employee_id = v_emp
  LIMIT 1;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: not a project member';
  END IF;

  IF v_role NOT IN ('project_lead', 'site_manager', 'pl', 'tpl', 'bl') THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: role not eligible';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.finance_invoice_project_approvals a
    WHERE a.invoice_id = p_invoice_id AND a.tenant_id = v_tenant
  ) THEN
    RAISE EXCEPTION 'finance_invoice_project_approval_decide: no approval row';
  END IF;

  IF p_decision = 'approve' THEN
    UPDATE public.finance_invoice_project_approvals
    SET
      approval_state = 'approved',
      approved_by_user_id = auth.uid(),
      approved_at = now(),
      rejected_by_user_id = NULL,
      rejected_at = NULL,
      updated_at = now()
    WHERE invoice_id = p_invoice_id AND tenant_id = v_tenant;
  ELSE
    UPDATE public.finance_invoice_project_approvals
    SET
      approval_state = 'rejected',
      rejected_by_user_id = auth.uid(),
      rejected_at = now(),
      approved_by_user_id = NULL,
      approved_at = NULL,
      updated_at = now()
    WHERE invoice_id = p_invoice_id AND tenant_id = v_tenant;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.finance_invoice_project_approval_decide(uuid, text) TO authenticated;
