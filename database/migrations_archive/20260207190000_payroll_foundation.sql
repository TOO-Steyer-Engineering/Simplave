-- Pay Grades / Entgeltgruppen
create table if not exists public.pay_grades (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  name text not null,
  description text,
  min_salary numeric(12,2),
  max_salary numeric(12,2),
  currency text default 'EUR',
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create unique index if not exists idx_pay_grades_tenant_code on public.pay_grades(tenant_id, code);

-- Salary Records / Gehaltsentwicklung
create table if not exists public.salary_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  pay_grade_id uuid references public.pay_grades(id) on delete set null,
  effective_date date not null,
  end_date date, -- NULL = currently active
  base_salary numeric(12,2) not null,
  currency text default 'EUR',
  salary_type text default 'MONTHLY' check (salary_type in ('MONTHLY', 'ANNUAL', 'HOURLY')),
  bonus_target_percent numeric(5,2), -- Target bonus as % of base
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_salary_records_employee on public.salary_records(employee_id);
create index if not exists idx_salary_records_effective on public.salary_records(effective_date desc);

-- Salary Adjustments / Gehaltsanpassungen
create table if not exists public.salary_adjustments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  effective_date date not null,
  adjustment_type text not null check (adjustment_type in ('PERCENT', 'FIXED')),
  adjustment_value numeric(12,2) not null, -- % increase or fixed amount
  scope text default 'ALL' check (scope in ('ALL', 'PAY_GRADE', 'DEPARTMENT', 'INDIVIDUAL')),
  scope_value text, -- pay_grade_id, department_id, or employee_ids (comma-separated)
  status text default 'DRAFT' check (status in ('DRAFT', 'APPROVED', 'APPLIED', 'CANCELLED')),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  applied_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);

create index if not exists idx_salary_adjustments_tenant on public.salary_adjustments(tenant_id);
create index if not exists idx_salary_adjustments_status on public.salary_adjustments(status);

-- RLS
alter table public.pay_grades enable row level security;
alter table public.salary_records enable row level security;
alter table public.salary_adjustments enable row level security;

create policy pay_grades_tenant_read on public.pay_grades 
  for select using (tenant_id = public.current_tenant_id());
create policy pay_grades_tenant_write on public.pay_grades 
  for all using (tenant_id = public.current_tenant_id());

create policy salary_records_tenant_read on public.salary_records 
  for select using (tenant_id = public.current_tenant_id());
create policy salary_records_tenant_write on public.salary_records 
  for all using (tenant_id = public.current_tenant_id());

create policy salary_adjustments_tenant_read on public.salary_adjustments 
  for select using (tenant_id = public.current_tenant_id());
create policy salary_adjustments_tenant_write on public.salary_adjustments 
  for all using (tenant_id = public.current_tenant_id());

-- Grants
grant select, insert, update, delete on public.pay_grades to authenticated;
grant select, insert, update, delete on public.salary_records to authenticated;
grant select, insert, update, delete on public.salary_adjustments to authenticated;
