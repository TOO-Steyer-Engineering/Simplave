create unique index if not exists planning_people_tenant_employee_uq
  on public.planning_people (tenant_id, employee_id)
  where employee_id is not null;
