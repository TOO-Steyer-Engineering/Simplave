-- ============================================================================
-- Multi-Tenant: tenant_settings speichern + tenants.name aktualisieren
--
-- Problem:
--   - tenant_settings hatte nur SELECT + UPDATE, kein INSERT → upsert aus
--     dem Unternehmensprofil scheitert mit RLS, wenn noch keine Zeile existiert.
--   - tenants hatte nur SELECT, kein UPDATE → Firmenname im Profil nicht speicherbar.
--   - current_tenant_id() pruefte active_tenant_id nur gegen user_roles, nicht
--     gegen profiles.tenant_id (Default-Firma), obwohl switch_active_tenant beides erlaubt.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1) current_tenant_id(): Mitgliedschaft wie switch_active_tenant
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

  if v_active is not null and (
    exists (
      select 1
      from public.user_roles ur
      where ur.user_id = v_uid
        and ur.tenant_id = v_active
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = v_uid
        and p.tenant_id = v_active
    )
  ) then
    return v_active;
  end if;

  return v_default;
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

-- ---------------------------------------------------------------------------
-- 2) tenant_settings: INSERT fuer upsert (z. B. zweite Firma ohne Settings-Zeile)
-- ---------------------------------------------------------------------------
drop policy if exists "tenant_settings: insert own" on public.tenant_settings;

create policy "tenant_settings: insert own"
  on public.tenant_settings
  for insert
  to authenticated
  with check (tenant_id = app.current_tenant_id());

-- Bestehende UPDATE-Policy bleibt; sicherstellen dass sie existiert
drop policy if exists "tenant_settings: update own" on public.tenant_settings;

create policy "tenant_settings: update own"
  on public.tenant_settings
  for update
  to authenticated
  using (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());

grant insert, update on public.tenant_settings to authenticated;

-- ---------------------------------------------------------------------------
-- 3) tenants: UPDATE fuer Unternehmensprofil (Firmenname)
-- ---------------------------------------------------------------------------
drop policy if exists "tenants: update own" on public.tenants;

create policy "tenants: update own"
  on public.tenants
  for update
  to authenticated
  using (
    id = app.current_tenant_id()
    and (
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
    )
  )
  with check (
    id = app.current_tenant_id()
    and (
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
    )
  );

grant update on public.tenants to authenticated;

-- ---------------------------------------------------------------------------
-- 4) Fehlende tenant_settings-Zeilen fuer bestehende Tenants anlegen (idempotent)
-- ---------------------------------------------------------------------------
insert into public.tenant_settings (tenant_id, legal_name, default_locale)
select t.id, t.name, 'de'
from public.tenants t
where not exists (
  select 1 from public.tenant_settings ts where ts.tenant_id = t.id
);

commit;
