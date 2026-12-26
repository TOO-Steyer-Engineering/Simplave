-- ============================================================
-- Phase 5 / Step 2.4.3
-- Add explicit mapping: employees.user_id -> auth.users.id
-- Idempotent
-- ============================================================

alter table public.employees
  add column if not exists user_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'employees_user_id_fkey'
  ) then
    alter table public.employees
      add constraint employees_user_id_fkey
      foreign key (user_id)
      references auth.users(id)
      on delete set null;
  end if;
end $$;

create index if not exists idx_employees_user_id
  on public.employees(user_id);

create unique index if not exists uq_employees_tenant_user
  on public.employees(tenant_id, user_id)
  where user_id is not null;
