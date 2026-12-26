-- Erlaube SELECT auf Profile aller User, die im aktiven Mandanten Mitglied sind (user_roles).
-- Ohne dies: Aufgaben-Zuweisung und andere Team-Picker sehen nur „Nicht zugewiesen“,
-- wenn profiles.tenant_id ≠ active_tenant_id (Multi-Tenant).

begin;

drop policy if exists "profiles: select self or same tenant" on public.profiles;
create policy "profiles: select self or same tenant"
on public.profiles for select
to authenticated
using (
  id = auth.uid()
  or tenant_id = app.current_tenant_id()
  or exists (
    select 1
    from public.user_roles ur_self
    join public.user_roles ur_peer
      on ur_peer.tenant_id = ur_self.tenant_id
      and ur_peer.user_id = profiles.id
    where ur_self.user_id = auth.uid()
      and ur_self.tenant_id = app.current_tenant_id()
  )
);

commit;
