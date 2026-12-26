-- Basic Change Log / Audit Trail for employees
-- This is a "light" audit implementation for Basic HR

create table if not exists public.employee_change_log (
  id uuid not null primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  entity_type text not null default 'employee',
  entity_id uuid not null,
  field_name text not null,
  old_value text,
  new_value text,
  changed_by uuid references auth.users(id),
  changed_at timestamp with time zone not null default now()
);

-- Index for fast lookups
create index if not exists idx_employee_change_log_entity on public.employee_change_log(entity_id);
create index if not exists idx_employee_change_log_tenant on public.employee_change_log(tenant_id);
create index if not exists idx_employee_change_log_changed_at on public.employee_change_log(changed_at desc);

-- Enable RLS
alter table public.employee_change_log enable row level security;

-- RLS Policies
create policy employee_change_log_tenant_read 
  on public.employee_change_log 
  for select 
  using (tenant_id = public.current_tenant_id());

create policy employee_change_log_tenant_insert 
  on public.employee_change_log 
  for insert 
  with check (tenant_id = public.current_tenant_id());

-- Trigger function to log changes to employees table
create or replace function public.log_employee_changes()
returns trigger as $$
declare
  field_name text;
  old_val text;
  new_val text;
  user_id uuid;
begin
  -- Get current user
  user_id := auth.uid();
  
  -- Only log on UPDATE
  if (TG_OP = 'UPDATE') then
    -- Compare each tracked field
    -- first_name
    if OLD.first_name is distinct from NEW.first_name then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'first_name', OLD.first_name, NEW.first_name, user_id);
    end if;
    
    -- last_name
    if OLD.last_name is distinct from NEW.last_name then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'last_name', OLD.last_name, NEW.last_name, user_id);
    end if;
    
    -- email
    if OLD.email is distinct from NEW.email then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'email', OLD.email, NEW.email, user_id);
    end if;
    
    -- work_email
    if OLD.work_email is distinct from NEW.work_email then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'work_email', OLD.work_email, NEW.work_email, user_id);
    end if;
    
    -- phone
    if OLD.phone is distinct from NEW.phone then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'phone', OLD.phone, NEW.phone, user_id);
    end if;
    
    -- job_title
    if OLD.job_title is distinct from NEW.job_title then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'job_title', OLD.job_title, NEW.job_title, user_id);
    end if;
    
    -- department_id
    if OLD.department_id is distinct from NEW.department_id then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'department_id', OLD.department_id::text, NEW.department_id::text, user_id);
    end if;
    
    -- location_id
    if OLD.location_id is distinct from NEW.location_id then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'location_id', OLD.location_id::text, NEW.location_id::text, user_id);
    end if;
    
    -- manager_employee_id
    if OLD.manager_employee_id is distinct from NEW.manager_employee_id then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'manager_employee_id', OLD.manager_employee_id::text, NEW.manager_employee_id::text, user_id);
    end if;
    
    -- cost_center_id
    if OLD.cost_center_id is distinct from NEW.cost_center_id then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'cost_center_id', OLD.cost_center_id::text, NEW.cost_center_id::text, user_id);
    end if;
    
    -- status
    if OLD.status is distinct from NEW.status then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'status', OLD.status, NEW.status, user_id);
    end if;
    
    -- is_active
    if OLD.is_active is distinct from NEW.is_active then
      insert into public.employee_change_log(tenant_id, entity_id, field_name, old_value, new_value, changed_by)
      values (NEW.tenant_id, NEW.id, 'is_active', OLD.is_active::text, NEW.is_active::text, user_id);
    end if;
  end if;
  
  return NEW;
end;
$$ language plpgsql security definer;

-- Create trigger on employees table
drop trigger if exists trg_log_employee_changes on public.employees;
create trigger trg_log_employee_changes
  after update on public.employees
  for each row
  execute function public.log_employee_changes();

-- Grant access
grant select, insert on public.employee_change_log to authenticated;
