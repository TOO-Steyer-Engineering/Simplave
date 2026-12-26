-- ============================================================================
-- Multi-Tenant pro User: aktiver Tenant kann zwischen mehreren Firmen wechseln.
--   - profiles.active_tenant_id: aktuell gewaehlter Tenant (Session-uebergreifend)
--   - public.current_tenant_id() liest active_tenant_id (mit Mitgliedschafts-Check)
--   - Mitgliedschaft ergibt sich aus public.user_roles
--   - RPCs: list_my_tenants(), switch_active_tenant(), create_additional_tenant()
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1) Spalte fuer den "aktiven" Tenant pro User
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists active_tenant_id uuid
    references public.tenants(id) on delete set null;

-- ---------------------------------------------------------------------------
-- 2) current_tenant_id() um Multi-Tenant-Auswahl erweitern
--    - active_tenant_id wird nur akzeptiert, wenn der User in dem Tenant
--      tatsaechlich eine user_role hat (Schutz gegen veraltete IDs).
--    - Fallback ist die historische profiles.tenant_id (Default-Firma).
-- ---------------------------------------------------------------------------
create or replace function public.current_tenant_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_active uuid;
  v_default uuid;
begin
  if v_uid is null then
    return null;
  end if;

  select p.active_tenant_id, p.tenant_id
    into v_active, v_default
  from public.profiles p
  where p.id = v_uid
  limit 1;

  if v_active is not null and exists (
    select 1
    from public.user_roles ur
    where ur.user_id = v_uid
      and ur.tenant_id = v_active
  ) then
    return v_active;
  end if;

  return v_default;
end;
$$;

grant execute on function public.current_tenant_id() to authenticated;

-- app.current_tenant_id() delegiert weiterhin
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

-- ---------------------------------------------------------------------------
-- 3) tenants_select_own erweitern: User sieht alle Tenants, in denen er
--    via user_roles Mitglied ist (nicht nur den Default-Tenant aus profiles).
-- ---------------------------------------------------------------------------
drop policy if exists "tenants_select_own" on public.tenants;
create policy "tenants_select_own"
  on public.tenants
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.tenant_id = tenants.id
    )
    or exists (
      select 1
      from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.tenant_id = tenants.id
    )
  );

-- ---------------------------------------------------------------------------
-- 4) RPC: list_my_tenants()
--    Liefert alle Firmen, in denen der eingeloggte User Mitglied ist, plus
--    Default-/Aktiv-Markierung. Reihenfolge: aktiv zuerst, dann alphabetisch.
-- ---------------------------------------------------------------------------
create or replace function public.list_my_tenants()
returns table (
  tenant_id uuid,
  tenant_name text,
  role_names text[],
  is_active boolean,
  is_default boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_default uuid;
  v_active uuid;
begin
  if v_uid is null then
    return;
  end if;

  select p.tenant_id, coalesce(p.active_tenant_id, p.tenant_id)
    into v_default, v_active
  from public.profiles p
  where p.id = v_uid;

  return query
  with memberships as (
    -- Default-Firma (profiles.tenant_id)
    select t.id, t.name, array[]::text[] as roles
    from public.tenants t
    where t.id = v_default
    union
    -- Tenants ueber user_roles (Multi-Tenant)
    select t.id, t.name,
      array_agg(distinct r.name order by r.name)
        filter (where r.name is not null) as roles
    from public.user_roles ur
    join public.tenants t on t.id = ur.tenant_id
    left join public.roles r on r.id = ur.role_id
    where ur.user_id = v_uid
    group by t.id, t.name
  )
  select
    m.id as tenant_id,
    m.name as tenant_name,
    coalesce(m.roles, array[]::text[]) as role_names,
    (m.id = v_active) as is_active,
    (m.id = v_default) as is_default
  from memberships m
  order by (m.id = v_active) desc, m.name asc;
end;
$$;

grant execute on function public.list_my_tenants() to authenticated;

-- ---------------------------------------------------------------------------
-- 5) RPC: switch_active_tenant(p_tenant_id)
--    Wechselt den aktiven Tenant fuer den eingeloggten User. Validiert, dass
--    der User in dem Ziel-Tenant tatsaechlich eine user_role hat.
-- ---------------------------------------------------------------------------
create or replace function public.switch_active_tenant(
  p_tenant_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_member boolean;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if p_tenant_id is null then
    raise exception 'Tenant id is required';
  end if;

  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = v_uid
      and ur.tenant_id = p_tenant_id
  )
    or exists (
      select 1
      from public.profiles p
      where p.id = v_uid
        and p.tenant_id = p_tenant_id
    )
  into v_member;

  if not v_member then
    raise exception 'User is not a member of tenant %', p_tenant_id;
  end if;

  update public.profiles
  set active_tenant_id = p_tenant_id,
      updated_at = now()
  where id = v_uid;

  return p_tenant_id;
end;
$$;

grant execute on function public.switch_active_tenant(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6) RPC: create_additional_tenant(p_company_name, p_company_email)
--    Legt eine weitere Firma fuer den eingeloggten User an. Voraussetzung:
--      - Aktuelle Firma ist nicht NULL
--      - User hat admin- oder it/admin-Rolle in mindestens einer Firma
--      - Tenant-Quota ist noch nicht erreicht
--    Effekt:
--      - Neuer Tenant + Default tenant_settings
--      - Default-Rollen (admin, hr) im neuen Tenant
--      - User bekommt admin-Rolle im neuen Tenant
--      - active_tenant_id wird auf den neuen Tenant gesetzt
-- ---------------------------------------------------------------------------
create or replace function public.create_additional_tenant(
  p_company_name text,
  p_company_email text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_quota integer;
  v_existing integer;

  v_tenant_id uuid;
  v_admin_role_id uuid;
  v_hr_role_id uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_company_name is null or length(trim(p_company_name)) < 2 then
    raise exception 'Company name is required';
  end if;

  -- Admin-Check: irgendwo in mind. einem bestehenden Tenant
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_uid
      and lower(r.name) in ('admin', 'it/admin')
  ) into v_is_admin;
  if not v_is_admin then
    raise exception 'Only existing admins may add another company';
  end if;

  -- Quota
  select coalesce(tenant_quota, 3) into v_quota
  from public.installation_settings
  where singleton = true
  limit 1;
  if v_quota is null then v_quota := 3; end if;

  select count(*) into v_existing from public.tenants;
  if v_existing >= v_quota then
    raise exception 'Tenant quota reached: % of % firms in use', v_existing, v_quota
      using errcode = 'P0001';
  end if;

  insert into public.tenants (name)
  values (trim(p_company_name))
  returning id into v_tenant_id;

  insert into public.tenant_settings (tenant_id, legal_name, email, default_locale)
  values (
    v_tenant_id,
    trim(p_company_name),
    nullif(trim(coalesce(p_company_email, '')), ''),
    coalesce(
      (select default_locale from public.tenant_settings
        where tenant_id = (select tenant_id from public.profiles where id = v_uid)),
      'de'
    )
  );

  -- Default-Rollen im neuen Tenant
  insert into public.roles (tenant_id, name)
  values (v_tenant_id, 'admin')
  returning id into v_admin_role_id;

  insert into public.roles (tenant_id, name)
  values (v_tenant_id, 'hr')
  returning id into v_hr_role_id;

  -- Aktuellen User als Admin der neuen Firma eintragen
  insert into public.user_roles (tenant_id, user_id, role_id)
  values (v_tenant_id, v_uid, v_admin_role_id);

  -- Aktiv-Tenant umschalten
  update public.profiles
  set active_tenant_id = v_tenant_id,
      updated_at = now()
  where id = v_uid;

  return json_build_object(
    'tenant_id', v_tenant_id,
    'tenant_quota', v_quota,
    'tenants_in_use', v_existing + 1,
    'admin_role_id', v_admin_role_id,
    'hr_role_id', v_hr_role_id
  );
end;
$$;

grant execute on function public.create_additional_tenant(text, text) to authenticated;

commit;
