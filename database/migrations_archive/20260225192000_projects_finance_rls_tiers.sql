-- S9-11: RLS alignment – Projects + Finance read/write/manage tiers

-- Projects: restrict SELECT to users with projects.read+ or tenant role
DROP POLICY IF EXISTS projects_select ON public.projects;
CREATE POLICY projects_select ON public.projects
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.read')
      OR public.has_permission('projects.write')
      OR public.has_permission('projects.manage')
      OR public.has_tenant_role(array['admin','IT/Admin','office'])
    )
  );

-- project_members_select: allow if projects.read+ or tenant role (admin/office/hr)
DROP POLICY IF EXISTS project_members_select ON public.project_members;
CREATE POLICY project_members_select ON public.project_members
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects.read')
      OR public.has_permission('projects.write')
      OR public.has_permission('projects.manage')
      OR public.has_tenant_role(array['admin','IT/Admin','office','hr','HR'])
    )
  );

-- Finance: add can_read and can_write helpers
CREATE OR REPLACE FUNCTION public.finance_core_can_read()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission('finance.read')
    OR public.has_permission('finance.write')
    OR public.has_permission('finance.manage')
    OR public.has_tenant_role(array['admin','IT/Admin','office','Finance','finance']);
$$;

CREATE OR REPLACE FUNCTION public.finance_core_can_write()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission('finance.write')
    OR public.has_permission('finance.manage')
    OR public.has_tenant_role(array['admin','IT/Admin','office','Finance','finance']);
$$;

GRANT EXECUTE ON FUNCTION public.finance_core_can_read() TO authenticated;
GRANT EXECUTE ON FUNCTION public.finance_core_can_write() TO authenticated;

-- finance_customers: select uses can_read, write uses can_write
DROP POLICY IF EXISTS finance_customers_select ON public.finance_customers;
DROP POLICY IF EXISTS finance_customers_write ON public.finance_customers;

CREATE POLICY finance_customers_select ON public.finance_customers
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());

CREATE POLICY finance_customers_write ON public.finance_customers
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

-- finance_invoices
DROP POLICY IF EXISTS finance_invoices_select ON public.finance_invoices;
DROP POLICY IF EXISTS finance_invoices_write ON public.finance_invoices;

CREATE POLICY finance_invoices_select ON public.finance_invoices
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());

CREATE POLICY finance_invoices_write ON public.finance_invoices
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

-- finance_invoice_items
DROP POLICY IF EXISTS finance_invoice_items_select ON public.finance_invoice_items;
DROP POLICY IF EXISTS finance_invoice_items_write ON public.finance_invoice_items;

CREATE POLICY finance_invoice_items_select ON public.finance_invoice_items
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());

CREATE POLICY finance_invoice_items_write ON public.finance_invoice_items
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());

-- finance_payments
DROP POLICY IF EXISTS finance_payments_select ON public.finance_payments;
DROP POLICY IF EXISTS finance_payments_write ON public.finance_payments;

CREATE POLICY finance_payments_select ON public.finance_payments
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_read());

CREATE POLICY finance_payments_write ON public.finance_payments
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_write())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_write());
