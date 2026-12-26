-- Lieferant ↔ Projekt (Dezember 2026)
-- File: 20261212130000_finance_vendor_projects.sql
--
-- finance.vendor_projects: Projekte, an denen ein Lieferant mitarbeitet (auf der Lieferantenseite
-- zuordenbar). Projekte aus Bestellungen und Eingangsrechnungen zeigt die Seite zusätzlich an.
-- Rechte wie bei den Lieferanten: Mandant und Finanzrolle.
--
-- Idempotent.

begin;

create table if not exists finance.vendor_projects (
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id) on delete cascade,
  vendor_id uuid not null references finance.vendors(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (vendor_id, project_id)
);

create index if not exists vendor_projects_project_idx on finance.vendor_projects (project_id);
create index if not exists vendor_projects_tenant_idx on finance.vendor_projects (tenant_id);

alter table finance.vendor_projects enable row level security;

drop policy if exists vendor_projects_finance on finance.vendor_projects;
create policy vendor_projects_finance on finance.vendor_projects to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());

grant select, insert, delete on finance.vendor_projects to authenticated;

commit;

notify pgrst, 'reload schema';
