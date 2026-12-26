-- Angebotsbausteine: Einleitung und Schlusstext je Beleg, Zeilenarten in Positionen,
-- Textvorlagen je Belegart, Fußzeile im HTML-Briefpapier.

-- Einleitung/Schluss: null = Standardvorlage verwenden, '' = bewusst leer.
alter table finance.offers  add column if not exists intro_text text, add column if not exists closing_text text;
alter table finance.orders  add column if not exists intro_text text, add column if not exists closing_text text;
alter table finance.invoices add column if not exists intro_text text, add column if not exists closing_text text;

-- Zeilenarten: item (Position mit Preis), heading, text, spacer, subtotal (ohne Preis, Summe 0).
do $$
declare t text;
begin
  foreach t in array array['offer_items', 'order_items', 'invoice_items'] loop
    execute format('alter table finance.%I add column if not exists line_type text not null default ''item''', t);
    if not exists (select 1 from pg_constraint where conname = t || '_line_type_check') then
      execute format(
        'alter table finance.%I add constraint %I check (line_type in (''item'', ''heading'', ''text'', ''spacer'', ''subtotal''))',
        t, t || '_line_type_check');
    end if;
  end loop;
end $$;

-- Textvorlagen für Einleitung und Schluss.
create table if not exists finance.document_text_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default current_tenant_id() references public.tenants(id) on delete cascade,
  doc_kind text not null check (doc_kind in ('offer', 'order', 'invoice')),
  part text not null check (part in ('intro', 'closing')),
  name text not null,
  body text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists document_text_templates_tenant_idx
  on finance.document_text_templates (tenant_id, doc_kind, part);
create unique index if not exists document_text_templates_one_default
  on finance.document_text_templates (tenant_id, doc_kind, part) where is_default;

alter table finance.document_text_templates enable row level security;

drop policy if exists document_text_templates_read on finance.document_text_templates;
create policy document_text_templates_read on finance.document_text_templates
  for select using (tenant_id = current_tenant_id() and has_finance_role());

drop policy if exists document_text_templates_write on finance.document_text_templates;
create policy document_text_templates_write on finance.document_text_templates
  for all using (tenant_id = current_tenant_id() and has_finance_role())
  with check (tenant_id = current_tenant_id() and has_finance_role());

grant select, insert, update, delete on finance.document_text_templates to authenticated;

-- Fußzeile des HTML-Briefpapiers: steht im PDF auf jeder Seite unten.
alter table core.company_branding add column if not exists letterhead_footer_html text;
