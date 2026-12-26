create table if not exists public.planning_person_notes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  project_id uuid not null references public.projects(id) on delete cascade,
  person_kind text not null check (person_kind in ('EMPLOYEE','EXTERNAL')),
  person_id uuid not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_by uuid default auth.uid()
);

create unique index if not exists planning_person_notes_uniq
  on public.planning_person_notes (tenant_id, project_id, person_kind, person_id);

create or replace function public.set_updated_at_planning_person_notes()
returns trigger
language plpgsql
as $fn$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$fn$;

drop trigger if exists trg_set_updated_at_planning_person_notes on public.planning_person_notes;
create trigger trg_set_updated_at_planning_person_notes
before update on public.planning_person_notes
for each row
execute function public.set_updated_at_planning_person_notes();

create or replace function public.has_role_any(role_codes text[])
returns boolean
language plpgsql
stable
as $fn$
declare
  col text;
  sql text;
  ok boolean;
begin
  select c.column_name
    into col
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = 'roles'
    and c.column_name in ('code', 'role_code', 'key', 'slug', 'name')
  order by case c.column_name
    when 'code' then 1
    when 'role_code' then 2
    when 'key' then 3
    when 'slug' then 4
    when 'name' then 5
    else 99
  end
  limit 1;

  if col is null then
    return false;
  end if;

  sql := format($q$
    select exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.tenant_id = public.current_tenant_id()
        and ur.user_id = auth.uid()
        and lower(r.%I) = any (select lower(x) from unnest($1) as x)
    )
  $q$, col);

  execute sql into ok using role_codes;
  return ok;
end;
$fn$;

create or replace function public.is_hr_or_ceo()
returns boolean
language sql
stable
as $sql$
  select public.has_role_any(array['HR','CEO']);
$sql$;

-- robust: compiles even if profiles.employee_id does not exist
create or replace function public.current_employee_id()
returns uuid
language plpgsql
stable
as $fn$
declare
  emp uuid;
  has_profiles boolean;
  has_employee_id boolean;
  has_user_id boolean;
  has_tenant_id boolean;
begin
  select to_regclass('public.profiles') is not null into has_profiles;
  if not has_profiles then
    return null;
  end if;

  select exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='profiles' and column_name='employee_id'
  ) into has_employee_id;

  select exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='profiles' and column_name='user_id'
  ) into has_user_id;

  select exists (
    select 1
    from information_schema.columns
    where table_schema='public' and table_name='profiles' and column_name='tenant_id'
  ) into has_tenant_id;

  if not (has_employee_id and has_user_id and has_tenant_id) then
    return null;
  end if;

  execute
    'select p.employee_id
     from public.profiles p
     where p.tenant_id = public.current_tenant_id()
       and p.user_id = auth.uid()
     limit 1'
    into emp;

  return emp;
end;
$fn$;

create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
as $sql$
  select exists (
    select 1
    from public.project_members pm
    where pm.tenant_id = public.current_tenant_id()
      and pm.project_id = p_project_id
      and pm.employee_id = public.current_employee_id()
  );
$sql$;

alter table public.planning_person_notes enable row level security;

drop policy if exists planning_person_notes_select on public.planning_person_notes;
create policy planning_person_notes_select
on public.planning_person_notes
for select
using (
  tenant_id = public.current_tenant_id()
  and (public.is_hr_or_ceo() or public.is_project_member(project_id))
);

drop policy if exists planning_person_notes_insert on public.planning_person_notes;
create policy planning_person_notes_insert
on public.planning_person_notes
for insert
with check (
  tenant_id = public.current_tenant_id()
  and (public.is_hr_or_ceo() or public.is_project_member(project_id))
);

drop policy if exists planning_person_notes_update on public.planning_person_notes;
create policy planning_person_notes_update
on public.planning_person_notes
for update
using (
  tenant_id = public.current_tenant_id()
  and (public.is_hr_or_ceo() or public.is_project_member(project_id))
)
with check (
  tenant_id = public.current_tenant_id()
  and (public.is_hr_or_ceo() or public.is_project_member(project_id))
);

drop policy if exists planning_person_notes_delete on public.planning_person_notes;
create policy planning_person_notes_delete
on public.planning_person_notes
for delete
using (
  tenant_id = public.current_tenant_id()
  and (public.is_hr_or_ceo() or public.is_project_member(project_id))
);

grant select, insert, update, delete on public.planning_person_notes to authenticated;
