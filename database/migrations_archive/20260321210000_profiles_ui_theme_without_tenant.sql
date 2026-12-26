-- SQP-05: User-scoped UI theme (primary/secondary/accent/gui_scale) when no tenant context is available.
-- Allows Einstellungen → Design to persist without company_branding row.

begin;

alter table public.profiles
  add column if not exists ui_primary_color text,
  add column if not exists ui_secondary_color text,
  add column if not exists ui_accent_color text,
  add column if not exists ui_gui_scale text;

comment on column public.profiles.ui_primary_color is 'Optional user UI primary hex when tenant branding is not used';
comment on column public.profiles.ui_secondary_color is 'Optional user UI secondary hex';
comment on column public.profiles.ui_accent_color is 'Optional user UI accent hex';
comment on column public.profiles.ui_gui_scale is 'Optional user GUI scale profile key';

-- Allow users to SELECT their own profile row even when app.current_tenant_id() is null (otherwise RLS hides the row).
drop policy if exists "profiles: select own tenant" on public.profiles;
create policy "profiles: select self or same tenant"
on public.profiles for select
to authenticated
using (
  id = auth.uid()
  or tenant_id = app.current_tenant_id()
);

commit;
