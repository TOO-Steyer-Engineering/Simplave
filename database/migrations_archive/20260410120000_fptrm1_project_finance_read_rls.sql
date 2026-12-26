-- FPTRM1: Read-only Sicht auf kanonische Ausgangsrechnungen für Projektmitglieder (project_id),
-- ohne Finance-Berechtigung; ergänzt finance_invoices_select (OR-Verknüpfung).

CREATE OR REPLACE FUNCTION public.projects_core_can_read()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission('projects.read')
    OR public.has_permission('projects.write')
    OR public.has_permission('projects.manage')
    OR public.has_tenant_role(ARRAY['admin','IT/Admin','office']::text[]);
$$;

GRANT EXECUTE ON FUNCTION public.projects_core_can_read() TO authenticated;

DROP POLICY IF EXISTS finance_invoices_select_project_scope ON public.finance_invoices;
CREATE POLICY finance_invoices_select_project_scope ON public.finance_invoices
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND project_id IS NOT NULL
    AND public.projects_core_can_read()
    AND EXISTS (
      SELECT 1
      FROM public.hr_core_employees e
      INNER JOIN public.project_members pm
        ON pm.employee_id = e.id
       AND pm.tenant_id = finance_invoices.tenant_id
      WHERE e.user_id = auth.uid()
        AND pm.project_id = finance_invoices.project_id
    )
  );

-- Freigabe-Zeile für alle Projektmitglieder lesbar (Kontext im Read-Modell), nicht nur PL-Rollen / Finance-Manage
DROP POLICY IF EXISTS finance_invoice_project_approvals_select_project_membership ON public.finance_invoice_project_approvals;
CREATE POLICY finance_invoice_project_approvals_select_project_membership ON public.finance_invoice_project_approvals
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.projects_core_can_read()
    AND EXISTS (
      SELECT 1
      FROM public.hr_core_employees e
      INNER JOIN public.project_members pm
        ON pm.employee_id = e.id
       AND pm.tenant_id = finance_invoice_project_approvals.tenant_id
      WHERE e.user_id = auth.uid()
        AND pm.project_id = finance_invoice_project_approvals.project_id
    )
  );
