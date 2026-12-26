-- Fix infinite RLS recursion via public.current_employee_id().
--
-- public.current_employee_id() reads from public.hr_core_employees, but the
-- SELECT policy on hr_core_employees (hr_core_employees_select) itself calls
-- current_employee_id() in its USING clause (id = current_employee_id()).
-- Because the function was SECURITY INVOKER, evaluating the policy re-ran the
-- function, which re-evaluated the policy, ... -> "stack depth limit exceeded"
-- (SQLSTATE 54001). This also broke every SELECT on public.finance_invoices,
-- whose finance_invoices_select_project_scope policy joins hr_core_employees.
--
-- Fix: make the helper SECURITY DEFINER (with a fixed search_path) so its own
-- read bypasses RLS and the cycle is broken. The function still only ever
-- resolves the *current* user's own employee id (scoped by current_tenant_id()
-- and auth.uid()), so this does not widen visibility.

create or replace function public.current_employee_id()
returns uuid
language sql
stable
security definer
set search_path to 'public'
as $function$
  select e.id
  from public.hr_core_employees e
  where e.tenant_id = public.current_tenant_id()
    and e.user_id = auth.uid()
  limit 1
$function$;
