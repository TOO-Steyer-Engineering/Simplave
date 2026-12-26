-- Eingangsrechnung ↔ Bestellung (Dezember 2026)
-- File: 20261213100000_finance_ap_purchase_order.sql
--
-- Eine Eingangsrechnung kann sich auf eine Bestellung an den Lieferanten beziehen.
-- Idempotent.

begin;

alter table public.finance_accounts_payable
  add column if not exists purchase_order_id uuid references finance.purchase_orders(id) on delete set null;

create index if not exists finance_accounts_payable_purchase_order_idx
  on public.finance_accounts_payable (purchase_order_id)
  where purchase_order_id is not null;

commit;

notify pgrst, 'reload schema';
