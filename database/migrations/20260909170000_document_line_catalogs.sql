-- Wiederholbare Einheiten und optional gemerkte Positionsbeschreibungen (mandantenweit).

create table if not exists finance.document_line_catalogs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  kind text not null check (kind in ('unit', 'description', 'subject')),
  label text not null
    check (char_length(btrim(label)) between 1 and 200),
  label_norm text generated always as (lower(btrim(label))) stored,
  created_at timestamptz not null default now(),
  unique (tenant_id, kind, label_norm)
);

create index if not exists document_line_catalogs_tenant_kind
  on finance.document_line_catalogs (tenant_id, kind, label);

insert into finance.document_line_catalogs (tenant_id, kind, label)
select distinct tenant_id, 'unit', btrim(unit)
from (
  select tenant_id, unit from finance.offer_items
  union
  select tenant_id, unit from finance.invoice_items
  union
  select tenant_id, unit from finance.order_items
) existing
where unit is not null
  and btrim(unit) <> ''
on conflict (tenant_id, kind, label_norm) do nothing;

alter table finance.document_line_catalogs enable row level security;

drop policy if exists document_line_catalogs_finance_read on finance.document_line_catalogs;
create policy document_line_catalogs_finance_read
  on finance.document_line_catalogs
  for select
  to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists document_line_catalogs_finance_write on finance.document_line_catalogs;
create policy document_line_catalogs_finance_write
  on finance.document_line_catalogs
  for all
  to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());

grant select, insert, delete, update on finance.document_line_catalogs to authenticated;
grant select, insert, delete, update on finance.document_line_catalogs to service_role;
grant select on finance.document_line_catalogs to anon;
