-- Fix: profiles_key_column() kann 'user_id' liefern, sobald die Spalte existiert — viele Zeilen
-- verknüpfen den Auth-User aber weiter über profiles.id = auth.uid() (user_id NULL).
-- Dann liefert public.current_tenant_id() NULL → has_permission / has_plus_admin schlagen fehl → Sidebar leer.
--
-- Außerdem: app.current_tenant_id() (RLS auf user_roles, roles, …) auf dieselbe Logik wie public legen.

create or replace function public.current_tenant_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  key_col text := 'id';
  v_tenant uuid;
begin
  begin
    key_col := coalesce(public.profiles_key_column(), 'id');
  exception
    when undefined_function then
      key_col := 'id';
  end;

  if key_col = 'user_id' then
    select p.tenant_id into v_tenant
    from public.profiles p
    where p.id = auth.uid()
       or (p.user_id is not null and p.user_id = auth.uid())
    limit 1;
  else
    select p.tenant_id into v_tenant
    from public.profiles p
    where p.id = auth.uid();
  end if;

  return v_tenant;
end;
$$;

grant execute on function public.current_tenant_id() to authenticated;

create or replace function app.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select public.current_tenant_id();
$$;

grant execute on function app.current_tenant_id() to anon, authenticated;

-- Rollennamen case-insensitive (z. B. "Admin", "IT/Admin")
create or replace function public.has_plus_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.has_permission('plus.manage')
  or exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
      and ur.tenant_id = public.current_tenant_id()
      and r.tenant_id = public.current_tenant_id()
      and regexp_replace(lower(r.name), '[^a-z0-9]', '', 'g') in ('admin', 'gf', 'itadmin')
  );
$$;

grant execute on function public.has_plus_admin() to authenticated;
