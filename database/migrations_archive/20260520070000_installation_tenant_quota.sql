-- ============================================================================
-- Installation Settings: dynamisch konfigurierbares Tenant-Limit
-- Default: 3 Firmen pro Installation. Aenderbar durch Admin via UI / SQL.
-- bootstrap_with_license() prueft das Quota vor dem Anlegen einer neuen Firma.
-- ============================================================================

create table if not exists public.installation_settings (
  singleton boolean primary key default true,
  tenant_quota integer not null default 3,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint installation_settings_singleton_check check (singleton = true),
  constraint installation_settings_quota_positive check (tenant_quota >= 1)
);

-- Genau eine Zeile erzwingen (Default-Setup, idempotent)
insert into public.installation_settings (singleton, tenant_quota)
values (true, 3)
on conflict (singleton) do nothing;

alter table public.installation_settings enable row level security;

-- Lesezugriff fuer angemeldete Nutzer (UI-Anzeige).
-- Schreibzugriff laeuft ausschliesslich ueber Service-Role / RPC.
drop policy if exists installation_settings_read on public.installation_settings;
create policy installation_settings_read
  on public.installation_settings
  for select
  to authenticated
  using (true);


-- ---------------------------------------------------------------------------
-- Hilfsfunktion: aktuelles Quota lesen (security definer, fuer RPCs)
-- ---------------------------------------------------------------------------
create or replace function public.installation_tenant_quota()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select tenant_quota from public.installation_settings where singleton = true limit 1),
    3
  );
$$;

grant execute on function public.installation_tenant_quota() to anon, authenticated;


-- ---------------------------------------------------------------------------
-- RPC: Quota dynamisch aendern (nur fuer Admins eines beliebigen Tenants
-- oder waehrend der Ersteinrichtung, wenn noch kein Tenant existiert).
-- ---------------------------------------------------------------------------
create or replace function public.set_installation_tenant_quota(
  p_quota integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_admin boolean;
  v_tenant_count integer;
begin
  if p_quota is null or p_quota < 1 then
    raise exception 'Tenant quota must be at least 1';
  end if;

  select count(*) into v_tenant_count from public.tenants;

  -- Bei laufendem Betrieb: nur Admins duerfen das Quota aendern.
  if v_tenant_count > 0 then
    if v_user_id is null then
      raise exception 'Not authenticated';
    end if;

    select exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = v_user_id
        and lower(r.name) in ('admin', 'it/admin')
    ) into v_is_admin;

    if not v_is_admin then
      raise exception 'Only admins may change the tenant quota';
    end if;

    if p_quota < v_tenant_count then
      raise exception 'Quota (%) is below existing tenant count (%)', p_quota, v_tenant_count;
    end if;
  end if;

  insert into public.installation_settings (singleton, tenant_quota)
  values (true, p_quota)
  on conflict (singleton) do update
    set tenant_quota = excluded.tenant_quota,
        updated_at = now();

  return p_quota;
end;
$$;

grant execute on function public.set_installation_tenant_quota(integer) to authenticated;


-- ---------------------------------------------------------------------------
-- bootstrap_with_license() um Quota-Check erweitern
-- ---------------------------------------------------------------------------
drop function if exists public.bootstrap_with_license(text, text, text);

create function public.bootstrap_with_license(
  p_license_key text,
  p_company_name text,
  p_display_name text
)
returns json
language plpgsql
security definer
as $$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_license_id uuid;

  v_admin_role_id uuid;
  v_hr_role_id uuid;

  v_email text := nullif(current_setting('request.jwt.claim.email', true), '');

  v_quota integer;
  v_existing integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- 0) Quota: belegte Firmen vs. Maximum
  select coalesce(tenant_quota, 3) into v_quota
  from public.installation_settings
  where singleton = true
  limit 1;
  if v_quota is null then
    v_quota := 3;
  end if;

  select count(*) into v_existing from public.tenants;

  if v_existing >= v_quota then
    raise exception 'Tenant quota reached: % of % firms in use', v_existing, v_quota
      using errcode = 'P0001';
  end if;

  -- 1) License lookup + consume
  select id into v_license_id
  from public.license_keys
  where license_key = p_license_key
    and is_used = false
  limit 1;

  if v_license_id is null then
    raise exception 'Invalid or already used license key';
  end if;

  -- 2) Create tenant
  insert into public.tenants (name)
  values (p_company_name)
  returning id into v_tenant_id;

  -- 3) Create profile (incl. email)
  insert into public.profiles (id, tenant_id, display_name, email)
  values (v_user_id, v_tenant_id, p_display_name, v_email)
  on conflict (id) do update set
    tenant_id = excluded.tenant_id,
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    email = coalesce(excluded.email, public.profiles.email),
    updated_at = now();

  -- 4) Create admin role (tenant-scoped) if missing
  select id into v_admin_role_id
  from public.roles
  where tenant_id = v_tenant_id and name = 'admin'
  limit 1;

  if v_admin_role_id is null then
    insert into public.roles (tenant_id, name)
    values (v_tenant_id, 'admin')
    returning id into v_admin_role_id;
  end if;

  -- 5) Create hr role (tenant-scoped) if missing
  select id into v_hr_role_id
  from public.roles
  where tenant_id = v_tenant_id and name = 'hr'
  limit 1;

  if v_hr_role_id is null then
    insert into public.roles (tenant_id, name)
    values (v_tenant_id, 'hr')
    returning id into v_hr_role_id;
  end if;

  -- 6) Assign admin role to bootstrapping user (idempotent)
  insert into public.user_roles (tenant_id, user_id, role_id)
  select v_tenant_id, v_user_id, v_admin_role_id
  where not exists (
    select 1 from public.user_roles
    where tenant_id = v_tenant_id
      and user_id = v_user_id
      and role_id = v_admin_role_id
  );

  -- 7) Mark license used (inkl. used_by / used_tenant_id falls Spalten existieren)
  update public.license_keys
  set is_used = true,
      used_at = now(),
      used_by = v_user_id,
      used_tenant_id = v_tenant_id
  where id = v_license_id;

  return json_build_object(
    'tenant_id', v_tenant_id,
    'profile_id', v_user_id,
    'admin_role_id', v_admin_role_id,
    'hr_role_id', v_hr_role_id,
    'tenant_quota', v_quota,
    'tenants_in_use', v_existing + 1
  );
end;
$$;

grant execute on function public.bootstrap_with_license(text, text, text) to anon, authenticated;
