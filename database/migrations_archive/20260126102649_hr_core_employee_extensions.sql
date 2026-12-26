-- HR Core: Employee extensions (profile, employment history, documents)
-- Built to extend existing public.employees without changing it.

begin;

-- ---------- helpers ----------
create or replace function public.hr_core_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace function public.hr_core_assert_employee_same_tenant()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from public.employees e
    where e.id = new.employee_id
      and e.tenant_id = new.tenant_id
  ) then
    raise exception 'employee_id % does not belong to tenant_id %', new.employee_id, new.tenant_id;
  end if;

  return new;
end $$;

-- ---------- employee_profiles ----------
create table if not exists public.employee_profiles (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,

  -- Core (non-payroll) contact + org metadata
  private_email text null,
  mobile_phone text null,

  -- Address (kept separate from employees to allow stricter RLS)
  address_line1 text null,
  address_line2 text null,
  postal_code text null,
  city text null,
  country_code text null,

  preferred_language text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_employee_profiles_tenant on public.employee_profiles(tenant_id);
create index if not exists idx_employee_profiles_employee on public.employee_profiles(employee_id);

drop trigger if exists trg_employee_profiles_updated_at on public.employee_profiles;
create trigger trg_employee_profiles_updated_at
before update on public.employee_profiles
for each row execute function public.hr_core_set_updated_at();

drop trigger if exists trg_employee_profiles_employee_tenant on public.employee_profiles;
create trigger trg_employee_profiles_employee_tenant
before insert or update on public.employee_profiles
for each row execute function public.hr_core_assert_employee_same_tenant();

alter table public.employee_profiles enable row level security;

drop policy if exists employee_profiles_select on public.employee_profiles;
drop policy if exists employee_profiles_write on public.employee_profiles;

create policy employee_profiles_select
on public.employee_profiles
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.is_admin()
    or public.is_hr()
    or public.has_role('office')
    or employee_id = public.current_employee_id()
  )
);

create policy employee_profiles_write
on public.employee_profiles
for all
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr() or public.has_role('office'))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr() or public.has_role('office'))
);

-- ---------- employee_employments (history) ----------
create table if not exists public.employee_employments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,

  valid_from date not null,
  valid_to date null,

  employment_kind text not null, -- e.g. FULL_TIME, PART_TIME, MINIJOB, APPRENTICE, INTERN, WORK_STUDENT, TEMP, EXTERNAL
  weekly_hours numeric(5,2) null,

  department_id uuid null references public.departments(id) on delete set null,
  location_id uuid null references public.locations(id) on delete set null,

  job_title text null,

  note text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_employee_employments_tenant on public.employee_employments(tenant_id);
create index if not exists idx_employee_employments_employee on public.employee_employments(employee_id);
create index if not exists idx_employee_employments_range on public.employee_employments(employee_id, valid_from, valid_to);

drop trigger if exists trg_employee_employments_updated_at on public.employee_employments;
create trigger trg_employee_employments_updated_at
before update on public.employee_employments
for each row execute function public.hr_core_set_updated_at();

drop trigger if exists trg_employee_employments_employee_tenant on public.employee_employments;
create trigger trg_employee_employments_employee_tenant
before insert or update on public.employee_employments
for each row execute function public.hr_core_assert_employee_same_tenant();

alter table public.employee_employments enable row level security;

drop policy if exists employee_employments_select on public.employee_employments;
drop policy if exists employee_employments_write on public.employee_employments;

create policy employee_employments_select
on public.employee_employments
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.is_admin()
    or public.is_hr()
    or public.has_role('office')
    or employee_id = public.current_employee_id()
  )
);

create policy employee_employments_write
on public.employee_employments
for all
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr() or public.has_role('office'))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr() or public.has_role('office'))
);

-- ---------- employee_documents ----------
create table if not exists public.employee_documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,

  category text not null,     -- e.g. QUALIFICATION, TRAINING, INSTRUCTION, LICENSE, CONTRACT, ID_CHECK, OTHER
  title text not null,
  issuer text null,
  issued_at date null,
  expires_at date null,

  -- storage integration later (Supabase Storage path)
  storage_path text null,

  is_private boolean not null default false,
  note text null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_employee_documents_tenant on public.employee_documents(tenant_id);
create index if not exists idx_employee_documents_employee on public.employee_documents(employee_id);
create index if not exists idx_employee_documents_expiry on public.employee_documents(expires_at);

drop trigger if exists trg_employee_documents_updated_at on public.employee_documents;
create trigger trg_employee_documents_updated_at
before update on public.employee_documents
for each row execute function public.hr_core_set_updated_at();

drop trigger if exists trg_employee_documents_employee_tenant on public.employee_documents;
create trigger trg_employee_documents_employee_tenant
before insert or update on public.employee_documents
for each row execute function public.hr_core_assert_employee_same_tenant();

alter table public.employee_documents enable row level security;

drop policy if exists employee_documents_select on public.employee_documents;
drop policy if exists employee_documents_write on public.employee_documents;

create policy employee_documents_select
on public.employee_documents
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.is_admin()
    or public.is_hr()
    or public.has_role('office')
    or (employee_id = public.current_employee_id() and is_private = false)
  )
);

create policy employee_documents_write
on public.employee_documents
for all
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr() or public.has_role('office'))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.is_admin() or public.is_hr() or public.has_role('office'))
);

commit;
