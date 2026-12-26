-- Phase 1: Explizite Mapping-Brücke public.finance_invoices ↔ finance.invoices (keine Heuristik).
-- Read-only Nutzung zunächst in App-Services; kein automatischer Backfill.

begin;

create table if not exists public.finance_receivables_dunning_bridge (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  public_invoice_id uuid not null references public.finance_invoices(id) on delete cascade,
  finance_invoice_id uuid not null references finance.invoices(id) on delete cascade,
  source text not null default 'manual' check (source in ('manual', 'migration', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, public_invoice_id),
  unique (tenant_id, finance_invoice_id)
);

create index if not exists idx_fin_rcv_dun_bridge_tenant_public
  on public.finance_receivables_dunning_bridge (tenant_id, public_invoice_id);

create index if not exists idx_fin_rcv_dun_bridge_tenant_finance
  on public.finance_receivables_dunning_bridge (tenant_id, finance_invoice_id);

comment on table public.finance_receivables_dunning_bridge is
  'Explizite Zuordnung Receivables (public.finance_invoices) ↔ Legacy-Rechnung (finance.invoices). Keine automatische Nummern-Zuordnung.';

-- Tenant-Konsistenz: beide Rechnungen müssen zum Mapping-tenant gehören.
create or replace function public.finance_receivables_dunning_bridge_enforce_tenant()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pub_tid uuid;
  fin_tid uuid;
begin
  select fi.tenant_id into pub_tid from public.finance_invoices fi where fi.id = new.public_invoice_id;
  select inv.tenant_id into fin_tid from finance.invoices inv where inv.id = new.finance_invoice_id;
  if pub_tid is null or fin_tid is null then
    raise exception 'finance_receivables_dunning_bridge: invoice not found';
  end if;
  if pub_tid <> new.tenant_id or fin_tid <> new.tenant_id then
    raise exception 'finance_receivables_dunning_bridge: tenant mismatch';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_fin_rcv_dun_bridge_enforce on public.finance_receivables_dunning_bridge;
create trigger trg_fin_rcv_dun_bridge_enforce
  before insert or update of tenant_id, public_invoice_id, finance_invoice_id
  on public.finance_receivables_dunning_bridge
  for each row execute function public.finance_receivables_dunning_bridge_enforce_tenant();

drop trigger if exists trg_fin_rcv_dun_bridge_updated_at on public.finance_receivables_dunning_bridge;
create trigger trg_fin_rcv_dun_bridge_updated_at
  before update on public.finance_receivables_dunning_bridge
  for each row execute function public.finance_core_set_updated_at();

alter table public.finance_receivables_dunning_bridge enable row level security;

drop policy if exists finance_receivables_dunning_bridge_select on public.finance_receivables_dunning_bridge;
drop policy if exists finance_receivables_dunning_bridge_write on public.finance_receivables_dunning_bridge;

create policy finance_receivables_dunning_bridge_select on public.finance_receivables_dunning_bridge
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.finance_core_can_manage());

create policy finance_receivables_dunning_bridge_write on public.finance_receivables_dunning_bridge
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and public.finance_core_can_manage())
  with check (tenant_id = public.current_tenant_id() and public.finance_core_can_manage());

grant select, insert, update, delete on public.finance_receivables_dunning_bridge to authenticated;

-- Kontrollierter Backfill: absichtlich leer — nur manuelle/admin-Einträge oder spätere Migration mit source=migration.

commit;
