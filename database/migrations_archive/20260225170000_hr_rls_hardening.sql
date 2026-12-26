-- P8-05: HR RLS hardening – align with hr.manage permission and tenant roles
-- Tables: hr_core_employees, hr_core_employee_profiles, hr_core_employee_employments, hr_core_employee_documents
-- Uses public.has_permission('hr.manage') OR public.has_tenant_role(['admin','office','hr']) for write
-- SELECT: HR-only or self-read (employees: own row; profiles/employments/documents: own records)
-- Tenant-scoped via current_tenant_id(); no accidental broadening of access.

-- Helper: hr_core_can_manage – permission or role
CREATE OR REPLACE FUNCTION public.hr_core_can_manage()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_permission('hr.manage')
    OR public.has_tenant_role(array['admin','IT/Admin','office','hr','HR']);
$$;

GRANT EXECUTE ON FUNCTION public.hr_core_can_manage() TO authenticated;

-- =============================================================================
-- hr_core_employees
-- =============================================================================

DROP POLICY IF EXISTS employees_select_tenant ON public.hr_core_employees;
DROP POLICY IF EXISTS employees_insert_admin_hr ON public.hr_core_employees;
DROP POLICY IF EXISTS employees_update_admin_hr ON public.hr_core_employees;
DROP POLICY IF EXISTS employees_delete_admin_hr ON public.hr_core_employees;

-- SELECT: HR or self-read (own employee row)
CREATE POLICY hr_core_employees_select ON public.hr_core_employees
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.hr_core_can_manage()
      OR id = public.current_employee_id()
    )
  );

-- INSERT: HR only
CREATE POLICY hr_core_employees_insert ON public.hr_core_employees
  FOR INSERT
  TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  );

-- UPDATE: HR only
CREATE POLICY hr_core_employees_update ON public.hr_core_employees
  FOR UPDATE
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  );

-- DELETE: HR only
CREATE POLICY hr_core_employees_delete ON public.hr_core_employees
  FOR DELETE
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  );

-- =============================================================================
-- hr_core_employee_profiles
-- =============================================================================

DROP POLICY IF EXISTS employee_profiles_select ON public.hr_core_employee_profiles;
DROP POLICY IF EXISTS employee_profiles_write ON public.hr_core_employee_profiles;

CREATE POLICY hr_core_employee_profiles_select ON public.hr_core_employee_profiles
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.hr_core_can_manage()
      OR employee_id = public.current_employee_id()
    )
  );

CREATE POLICY hr_core_employee_profiles_write ON public.hr_core_employee_profiles
  FOR ALL
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  );

-- =============================================================================
-- hr_core_employee_employments
-- =============================================================================

DROP POLICY IF EXISTS employee_employments_select ON public.hr_core_employee_employments;
DROP POLICY IF EXISTS employee_employments_write ON public.hr_core_employee_employments;

CREATE POLICY hr_core_employee_employments_select ON public.hr_core_employee_employments
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.hr_core_can_manage()
      OR employee_id = public.current_employee_id()
    )
  );

CREATE POLICY hr_core_employee_employments_write ON public.hr_core_employee_employments
  FOR ALL
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  );

-- =============================================================================
-- hr_core_employee_documents
-- =============================================================================

DROP POLICY IF EXISTS employee_documents_select ON public.hr_core_employee_documents;
DROP POLICY IF EXISTS employee_documents_write ON public.hr_core_employee_documents;

CREATE POLICY hr_core_employee_documents_select ON public.hr_core_employee_documents
  FOR SELECT
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.hr_core_can_manage()
      OR (employee_id = public.current_employee_id() AND is_private = false)
    )
  );

CREATE POLICY hr_core_employee_documents_write ON public.hr_core_employee_documents
  FOR ALL
  TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.hr_core_can_manage()
  );
