-- Dokumentvorlagen als HTML (z. B. von Claude abgelegt)
-- File: 20270103090000_document_templates.sql
--
-- Einfache Vorlagen je Firma: HTML mit Platzhaltern ({{name}}, Listen {{#positionen}}…{{/positionen}}).
-- Claude legt sie über die Anbindung ab, füllt sie aus und hängt das PDF an einen Mailentwurf.
-- Unabhängig vom Vorlagen-Designer (template_definitions).
--
-- Lesen und Schreiben: Personen mit einer Rolle in der aktiven Firma (keine Externen ohne Rolle).
--
-- Idempotent.

begin;

create table if not exists public.document_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  html text not null,
  placeholders text[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_templates_name_len check (char_length(name) between 1 and 200),
  constraint document_templates_html_len check (octet_length(html) <= 2000000)
);

create unique index if not exists document_templates_tenant_name_idx
  on public.document_templates (tenant_id, lower(name));

alter table public.document_templates enable row level security;

revoke all on public.document_templates from anon, authenticated;
grant select, insert, update, delete on public.document_templates to authenticated;
grant all on public.document_templates to service_role;

drop policy if exists document_templates_tenant on public.document_templates;
create policy document_templates_tenant on public.document_templates
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_any_tenant_role())
  with check (tenant_id = public.current_tenant_id() and public.has_any_tenant_role());

commit;

notify pgrst, 'reload schema';
