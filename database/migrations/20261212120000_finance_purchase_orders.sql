-- Einkauf: Bestellungen an Lieferanten (Dezember 2026)
-- File: 20261212120000_finance_purchase_orders.sql
--
-- finance.purchase_orders / purchase_order_items: Bestellung an einen Lieferanten mit Positionen,
-- optional einem Projekt zugeordnet. Status: Entwurf → versendet → bestätigt → erhalten
-- (oder storniert). Nummernkreis-Typ „purchase_order“ (BE-2026-00001).
-- Rechte wie bei den Kundenbelegen: Mandant und Finanzrolle.
--
-- Idempotent.

begin;

create table if not exists finance.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id) on delete cascade,
  po_number text not null,
  vendor_id uuid not null references finance.vendors(id),
  vendor_contact_id uuid references finance.vendor_contacts(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'confirmed', 'received', 'cancelled')),
  order_date date not null default current_date,
  delivery_date date,
  currency_code text not null default 'EUR',
  subject text,
  intro_text text,
  closing_text text,
  notes_internal text,
  total_net_minor bigint not null default 0,
  total_tax_minor bigint not null default 0,
  total_gross_minor bigint not null default 0,
  legal_entity_id uuid,
  sent_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists purchase_orders_tenant_number_uq on finance.purchase_orders (tenant_id, po_number);
create index if not exists purchase_orders_vendor_idx on finance.purchase_orders (vendor_id);
create index if not exists purchase_orders_project_idx on finance.purchase_orders (project_id) where project_id is not null;

create table if not exists finance.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id() references public.tenants(id) on delete cascade,
  purchase_order_id uuid not null references finance.purchase_orders(id) on delete cascade,
  position integer not null,
  title text not null default '',
  description text,
  quantity numeric not null default 1,
  unit text,
  unit_price_minor bigint not null default 0,
  tax_rate_bps integer not null default 1900,
  total_net_minor bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists purchase_order_items_po_idx on finance.purchase_order_items (purchase_order_id, position);

alter table finance.purchase_orders enable row level security;
alter table finance.purchase_order_items enable row level security;

drop policy if exists purchase_orders_finance on finance.purchase_orders;
create policy purchase_orders_finance on finance.purchase_orders to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists purchase_order_items_finance on finance.purchase_order_items;
create policy purchase_order_items_finance on finance.purchase_order_items to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());

grant select, insert, update, delete on finance.purchase_orders to authenticated;
grant select, insert, update, delete on finance.purchase_order_items to authenticated;

-- Summen aus den Positionen (netto je Position, Steuer je Satz).
create or replace function finance.recompute_purchase_order_totals(p_id uuid)
returns void
language sql
security invoker
set search_path = finance, public
as $$
  update finance.purchase_orders po
     set total_net_minor = coalesce(t.net, 0),
         total_tax_minor = coalesce(t.tax, 0),
         total_gross_minor = coalesce(t.net, 0) + coalesce(t.tax, 0),
         updated_at = now()
    from (
      select sum(i.total_net_minor) as net,
             sum(round(i.total_net_minor * i.tax_rate_bps / 10000.0))::bigint as tax
        from finance.purchase_order_items i
       where i.purchase_order_id = p_id
    ) t
   where po.id = p_id;
$$;

grant execute on function finance.recompute_purchase_order_totals(uuid) to authenticated;

-- Nummernkreis-Typ „purchase_order“.
alter table core.number_sequences drop constraint if exists number_sequences_type_check;
alter table core.number_sequences add constraint number_sequences_type_check check (
  type in (
    'offer', 'order', 'invoice', 'dunning', 'credit_note', 'delivery_note', 'proforma_invoice',
    'receipt', 'expense_receipt', 'payment_confirmation', 'employee', 'project', 'customer',
    'vendor', 'contact', 'article', 'purchase_order'
  )
);

drop policy if exists ns_finance_doc_sequences_write on core.number_sequences;
create policy ns_finance_doc_sequences_write on core.number_sequences to authenticated
  using (
    tenant_id = public.current_tenant_id() and public.has_finance_role()
    and type in ('offer', 'order', 'invoice', 'dunning', 'credit_note', 'delivery_note', 'proforma_invoice',
                 'receipt', 'expense_receipt', 'payment_confirmation', 'customer', 'vendor', 'contact',
                 'purchase_order')
  )
  with check (
    tenant_id = public.current_tenant_id() and public.has_finance_role()
    and type in ('offer', 'order', 'invoice', 'dunning', 'credit_note', 'delivery_note', 'proforma_invoice',
                 'receipt', 'expense_receipt', 'payment_confirmation', 'customer', 'vendor', 'contact',
                 'purchase_order')
  );

-- Für bestehende Mandanten einen Kreis BE-{JJJJ}-00001 anlegen (falls noch keiner da ist).
insert into core.number_sequences (
  tenant_id, site_id, type, name, description, format_prefix, format_infix, padding, reset_policy,
  next_value, year, is_active
)
select t.id, null, 'purchase_order', 'Bestellungen (Einkauf)', 'Bestellnummern an Lieferanten (BE-2026-00001, …)',
       'BE-', '{YYYY}-', 5, 'yearly', 1, extract(year from current_date)::int, true
  from public.tenants t
 where not exists (
   select 1 from core.number_sequences s where s.tenant_id = t.id and s.type = 'purchase_order'
 );

commit;

notify pgrst, 'reload schema';
