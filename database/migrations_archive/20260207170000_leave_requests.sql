-- Leave Types (Urlaubsarten)
create table if not exists public.leave_types (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  name text not null,
  color text default '#3B82F6', -- For calendar display
  is_paid boolean default true,
  requires_approval boolean default true,
  max_days_per_year int, -- NULL = unlimited
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create unique index if not exists idx_leave_types_tenant_code on public.leave_types(tenant_id, code);

-- Leave Requests (Urlaubsanträge)
create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  leave_type_id uuid not null references public.leave_types(id) on delete restrict,
  start_date date not null,
  end_date date not null,
  days_count numeric(5,2) not null, -- Allows half days
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  reason text, -- Employee's reason/note
  rejection_reason text, -- Manager's rejection reason
  submitted_at timestamptz default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_leave_requests_employee on public.leave_requests(employee_id);
create index if not exists idx_leave_requests_tenant on public.leave_requests(tenant_id);
create index if not exists idx_leave_requests_dates on public.leave_requests(start_date, end_date);
create index if not exists idx_leave_requests_status on public.leave_requests(status);

-- Leave Balances (Urlaubskontingent pro Jahr)
create table if not exists public.leave_balances (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  leave_type_id uuid not null references public.leave_types(id) on delete cascade,
  year int not null,
  entitlement numeric(5,2) not null default 0, -- Anspruch
  used numeric(5,2) not null default 0, -- Verbraucht
  carried_over numeric(5,2) not null default 0, -- Übertrag vom Vorjahr
  adjustment numeric(5,2) not null default 0, -- Manuelle Anpassungen
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(employee_id, leave_type_id, year)
);

create index if not exists idx_leave_balances_employee on public.leave_balances(employee_id);

-- RLS
alter table public.leave_types enable row level security;
alter table public.leave_requests enable row level security;
alter table public.leave_balances enable row level security;

create policy leave_types_tenant_read on public.leave_types 
  for select using (tenant_id = public.current_tenant_id());
create policy leave_types_tenant_write on public.leave_types 
  for all using (tenant_id = public.current_tenant_id());

create policy leave_requests_tenant_read on public.leave_requests 
  for select using (tenant_id = public.current_tenant_id());
create policy leave_requests_tenant_write on public.leave_requests 
  for all using (tenant_id = public.current_tenant_id());

create policy leave_balances_tenant_read on public.leave_balances 
  for select using (tenant_id = public.current_tenant_id());
create policy leave_balances_tenant_write on public.leave_balances 
  for all using (tenant_id = public.current_tenant_id());

-- Grants
grant select, insert, update, delete on public.leave_types to authenticated;
grant select, insert, update, delete on public.leave_requests to authenticated;
grant select, insert, update, delete on public.leave_balances to authenticated;
