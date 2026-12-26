-- Schließt Rechte-Lücken aus der Logik-Prüfung (Oktober 2026)
-- File: 20261019140000_rls_close_tenant_only_write_policies.sql
--
-- Mehrere Tabellen hatten neben den rollenbasierten Policies eine alte permissive
-- Policy FOR ALL, die nur den Mandanten prüft. Permissive Policies werden mit ODER
-- verknüpft, damit waren die Rollenprüfungen wirkungslos. Über /api/database/rest/v1
-- konnte so jeder angemeldete Mitarbeiter:
--   - sich die Admin-Rolle zuweisen (user_roles) oder Rollen umbenennen (roles),
--   - sich jedes Recht per Override geben (user_permission_overrides),
--   - Bankdaten und Stammsätze von Kollegen ändern (hr_core_employees),
--   - Projekte löschen oder archivieren (projects),
--   - Rechnungspositionen ändern (finance_invoice_items),
--   - über profiles.tenant_id in eine fremde Firma wechseln.
--
-- Die App schreibt in diese Tabellen ausschließlich serverseitig mit service_role
-- oder über SECURITY-DEFINER-Funktionen; die Änderungen betreffen nur direkte
-- Zugriffe mit der Rolle authenticated.
--
-- Bewusst noch offen: Lesen von hr_core_employees bleibt mandantenweit, weil Namen
-- von Kollegen an vielen Stellen gebraucht werden. Sensible Spalten (IBAN, SV-Nr.,
-- Steuer-ID) brauchen eine eigene Sicht; das folgt separat.
--
-- Idempotent.

begin;

-- ── Rollen, Rollenzuordnung, Rechte-Overrides: Lesen im Mandanten, Schreiben nur mit roles.manage

drop policy if exists "roles: all own" on public.roles;
drop policy if exists roles_tenant_select on public.roles;
drop policy if exists roles_manage_write on public.roles;
create policy roles_tenant_select on public.roles
  for select to authenticated
  using (tenant_id = public.current_tenant_id());
create policy roles_manage_write on public.roles
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_permission('roles.manage'))
  with check (tenant_id = public.current_tenant_id() and public.has_permission('roles.manage'));

drop policy if exists "user_roles: all own" on public.user_roles;
drop policy if exists user_roles_tenant_select on public.user_roles;
drop policy if exists user_roles_manage_write on public.user_roles;
create policy user_roles_tenant_select on public.user_roles
  for select to authenticated
  using (tenant_id = public.current_tenant_id() or user_id = auth.uid());
create policy user_roles_manage_write on public.user_roles
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_permission('roles.manage'))
  with check (tenant_id = public.current_tenant_id() and public.has_permission('roles.manage'));

drop policy if exists "user_permission_overrides: all own" on public.user_permission_overrides;
drop policy if exists user_permission_overrides_select on public.user_permission_overrides;
create policy user_permission_overrides_select on public.user_permission_overrides
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (user_id = auth.uid() or public.has_permission('roles.manage'))
  );

-- ── Mitarbeiter und Projekte: Schreiben nur noch über die rollenbasierten Policies

drop policy if exists "employees: all own" on public.hr_core_employees;
drop policy if exists hr_core_employees_tenant_read on public.hr_core_employees;
create policy hr_core_employees_tenant_read on public.hr_core_employees
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

drop policy if exists projects_tenant on public.projects;
drop policy if exists projects_tenant_member_read on public.projects;
create policy projects_tenant_member_read on public.projects
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

-- ── Rechnungspositionen (Altmodell): nur noch finance_invoice_items_select / _write

drop policy if exists finance_invoice_items_rw on public.finance_invoice_items;

-- ── Profil: Mandant, aktive Firma und Aktiv-Status nicht selbst änderbar

create or replace function public.profiles_guard_self_update()
returns trigger
language plpgsql
as $$
begin
  -- Direkte Zugriffe laufen als authenticated; SECURITY-DEFINER-Funktionen
  -- (z. B. switch_active_tenant) und der Server (service_role) sind ausgenommen.
  if current_user in ('authenticated', 'anon') then
    if new.tenant_id is distinct from old.tenant_id
       or new.active_tenant_id is distinct from old.active_tenant_id
       or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email then
      raise exception 'profile_field_not_editable' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_self_update on public.profiles;
create trigger profiles_guard_self_update
  before update on public.profiles
  for each row execute function public.profiles_guard_self_update();

-- ── Firma: Stammdaten ändern nur Admins (vorher jedes Mitglied)

drop policy if exists "tenants: update own" on public.tenants;
drop policy if exists tenants_update_admin on public.tenants;
create policy tenants_update_admin on public.tenants
  for update to authenticated
  using (id = public.current_tenant_id() and public.has_plus_admin())
  with check (id = public.current_tenant_id() and public.has_plus_admin());

commit;
