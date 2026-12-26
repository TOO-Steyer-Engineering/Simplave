-- Aufgaben-Zuweisung: Mandanten-Policy + erweiterte Update-Rechte für Manager/Admin

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS tasks_assignment_policy text NOT NULL DEFAULT 'all_members';

ALTER TABLE public.tenant_settings
  DROP CONSTRAINT IF EXISTS tenant_settings_tasks_assignment_policy_check;

ALTER TABLE public.tenant_settings
  ADD CONSTRAINT tenant_settings_tasks_assignment_policy_check
  CHECK (tasks_assignment_policy IN ('all_members', 'managers_assign_all', 'self_only'));

COMMENT ON COLUMN public.tenant_settings.tasks_assignment_policy IS
  'all_members: jeder darf an alle Mandanten-Mitglieder zuweisen; managers_assign_all: nur Führungsrollen; self_only: nur Selbstzuweisung.';

CREATE OR REPLACE FUNCTION public.tasks_user_can_assign_others()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE COALESCE(
    (
      SELECT ts.tasks_assignment_policy
      FROM public.tenant_settings ts
      WHERE ts.tenant_id = public.current_tenant_id()
      LIMIT 1
    ),
    'all_members'
  )
    WHEN 'all_members' THEN true
    WHEN 'managers_assign_all' THEN public.has_tenant_role(
      ARRAY['admin', 'IT/Admin', 'office', 'hr', 'HR', 'project_lead', 'site_manager', 'manager']::text[]
    )
    ELSE false
  END;
$$;

GRANT EXECUTE ON FUNCTION public.tasks_user_can_assign_others() TO authenticated;

DROP POLICY IF EXISTS tenant_tasks_update ON public.tenant_tasks;
CREATE POLICY tenant_tasks_update ON public.tenant_tasks
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      created_by = auth.uid()
      OR assignee_user_id = auth.uid()
      OR public.tasks_user_can_assign_others()
    )
  )
  WITH CHECK (tenant_id = public.current_tenant_id());
