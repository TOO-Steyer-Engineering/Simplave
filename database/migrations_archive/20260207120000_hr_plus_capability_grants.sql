-- HR+ Add-on: Capability Grants
-- Temporary/delegated permissions with expiration and auto-revoke

-- ============================================
-- Capability Definitions (what can be granted)
-- ============================================
create table if not exists public.capability_definitions (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  
  -- Capability Info
  code text not null, -- e.g., "hr.employees.edit", "planning.approve", "finance.view_salaries"
  name text not null, -- Human readable name
  description text,
  module text not null, -- e.g., "hr", "planning", "finance"
  
  -- Flags
  is_sensitive boolean not null default false, -- Requires additional approval
  is_active boolean not null default true,
  
  -- Metadata
  created_at timestamp with time zone not null default now()
);

create unique index if not exists idx_capability_definitions_code 
  on public.capability_definitions(tenant_id, code);

alter table public.capability_definitions enable row level security;

create policy capability_definitions_tenant_read 
  on public.capability_definitions for select 
  using (tenant_id = public.current_tenant_id());

create policy capability_definitions_tenant_write 
  on public.capability_definitions for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Capability Grants (actual assignments)
-- ============================================
create table if not exists public.capability_grants (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  
  -- Who gets the capability
  employee_id uuid not null references public.employees(id) on delete cascade,
  
  -- What capability
  capability_id uuid not null references public.capability_definitions(id) on delete cascade,
  
  -- Validity period
  valid_from timestamp with time zone not null default now(),
  valid_until timestamp with time zone, -- NULL = indefinite
  
  -- Status
  status text not null default 'ACTIVE', -- ACTIVE, EXPIRED, REVOKED
  
  -- Context (optional scoping)
  context_type text, -- e.g., "project", "department", "location"
  context_id uuid, -- ID of the scoped entity
  
  -- Delegation chain
  granted_by uuid references auth.users(id),
  revoked_by uuid references auth.users(id),
  revoked_at timestamp with time zone,
  revoke_reason text,
  
  -- Reminder settings
  reminder_days_before integer default 7, -- Days before expiry to remind
  reminder_sent_at timestamp with time zone,
  
  -- Notes
  notes text,
  
  -- Metadata
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

create index if not exists idx_capability_grants_employee on public.capability_grants(employee_id);
create index if not exists idx_capability_grants_capability on public.capability_grants(capability_id);
create index if not exists idx_capability_grants_status on public.capability_grants(status);
create index if not exists idx_capability_grants_valid_until on public.capability_grants(valid_until) where valid_until is not null;

alter table public.capability_grants enable row level security;

create policy capability_grants_tenant_read 
  on public.capability_grants for select 
  using (tenant_id = public.current_tenant_id());

create policy capability_grants_tenant_write 
  on public.capability_grants for all 
  using (tenant_id = public.current_tenant_id()) 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Capability Grant Log (audit trail)
-- ============================================
create table if not exists public.capability_grant_log (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  grant_id uuid not null references public.capability_grants(id) on delete cascade,
  
  -- What happened
  action text not null, -- GRANTED, EXTENDED, REVOKED, EXPIRED, REMINDER_SENT
  
  -- Who did it
  performed_by uuid references auth.users(id),
  
  -- Details
  old_valid_until timestamp with time zone,
  new_valid_until timestamp with time zone,
  notes text,
  
  -- When
  created_at timestamp with time zone not null default now()
);

create index if not exists idx_capability_grant_log_grant on public.capability_grant_log(grant_id);

alter table public.capability_grant_log enable row level security;

create policy capability_grant_log_tenant_read 
  on public.capability_grant_log for select 
  using (tenant_id = public.current_tenant_id());

create policy capability_grant_log_tenant_insert 
  on public.capability_grant_log for insert 
  with check (tenant_id = public.current_tenant_id());

-- ============================================
-- Function to check if employee has capability
-- ============================================
create or replace function public.employee_has_capability(
  p_employee_id uuid,
  p_capability_code text,
  p_context_type text default null,
  p_context_id uuid default null
)
returns boolean as $$
declare
  v_has_cap boolean;
begin
  select exists(
    select 1 
    from public.capability_grants g
    join public.capability_definitions d on d.id = g.capability_id
    where g.employee_id = p_employee_id
      and d.code = p_capability_code
      and g.status = 'ACTIVE'
      and g.valid_from <= now()
      and (g.valid_until is null or g.valid_until > now())
      and (p_context_type is null or g.context_type is null or g.context_type = p_context_type)
      and (p_context_id is null or g.context_id is null or g.context_id = p_context_id)
  ) into v_has_cap;
  
  return v_has_cap;
end;
$$ language plpgsql security definer stable;

-- ============================================
-- Function to auto-expire grants (run periodically)
-- ============================================
create or replace function public.expire_capability_grants()
returns integer as $$
declare
  v_expired_count integer;
begin
  with expired as (
    update public.capability_grants
    set status = 'EXPIRED', updated_at = now()
    where status = 'ACTIVE'
      and valid_until is not null
      and valid_until < now()
    returning id, tenant_id
  )
  insert into public.capability_grant_log(tenant_id, grant_id, action, notes)
  select tenant_id, id, 'EXPIRED', 'Auto-expired by system'
  from expired;
  
  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$$ language plpgsql security definer;

-- ============================================
-- Seed some default capability definitions
-- (will be created per tenant when first accessed)
-- ============================================

-- ============================================
-- Grants
-- ============================================
grant select, insert, update, delete on public.capability_definitions to authenticated;
grant select, insert, update, delete on public.capability_grants to authenticated;
grant select, insert on public.capability_grant_log to authenticated;
grant execute on function public.employee_has_capability to authenticated;
grant execute on function public.expire_capability_grants to authenticated;
