-- Zahlungen direkt an der Rechnung im Finanzkern (November 2026)
-- File: 20261104130000_finance_core_invoice_payments_status.sql
--
-- finance.invoice_payments gehört zu finance.invoices, wurde aber nicht benutzt; Zahlungen liefen
-- über den Altmodell-Datensatz gleicher Nummer, den es für neue Rechnungen oft nicht gibt.
-- Ab jetzt bucht die Rechnungsseite in finance.invoice_payments. Der Status (teilbezahlt/bezahlt)
-- zählt beide Quellen: finance.invoice_payments und erfolgreiche Zahlungen am Altmodell-Datensatz
-- gleicher Nummer (bisher erfasste Zahlungen bleiben gültig).
--
-- Idempotent.

begin;

create or replace function finance.recompute_invoice_payment_status(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public, finance, pg_temp
as $$
declare
  v_inv record;
  v_core bigint;
  v_legacy bigint;
  v_paid bigint;
  v_next text;
begin
  select id, tenant_id, invoice_number, status, total_gross_minor into v_inv
    from finance.invoices where id = p_invoice_id;
  if v_inv.id is null or v_inv.status not in ('sent', 'partial', 'paid') then
    return;
  end if;

  select coalesce(sum(amount_minor), 0)::bigint into v_core
    from finance.invoice_payments where invoice_id = p_invoice_id;

  select coalesce(sum(round(p.amount * 100)), 0)::bigint into v_legacy
    from public.finance_payments p
    join public.finance_invoices l on l.id = p.invoice_id
   where l.tenant_id = v_inv.tenant_id
     and l.invoice_number = v_inv.invoice_number
     and p.status = 'succeeded';

  v_paid := v_core + v_legacy;
  v_next := case
              when v_paid > 0 and v_paid >= v_inv.total_gross_minor then 'paid'
              when v_paid > 0 then 'partial'
              else 'sent'
            end;
  if v_next is distinct from v_inv.status then
    update finance.invoices set status = v_next where id = p_invoice_id;
  end if;
end;
$$;

revoke all on function finance.recompute_invoice_payment_status(uuid) from public;

-- Altmodell-Zahlung: alle Kern-Rechnungen gleicher Nummer neu rechnen.
create or replace function finance.sync_invoice_payment_status(p_legacy_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public, finance, pg_temp
as $$
declare
  r record;
begin
  if p_legacy_invoice_id is null then
    return;
  end if;
  for r in
    select i.id
      from public.finance_invoices l
      join finance.invoices i on i.tenant_id = l.tenant_id and i.invoice_number = l.invoice_number
     where l.id = p_legacy_invoice_id
  loop
    perform finance.recompute_invoice_payment_status(r.id);
  end loop;
end;
$$;

create or replace function finance.trg_invoice_payments_sync_status()
returns trigger
language plpgsql
security definer
set search_path = public, finance, pg_temp
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform finance.recompute_invoice_payment_status(old.invoice_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform finance.recompute_invoice_payment_status(new.invoice_id);
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_invoice_payments_sync_status on finance.invoice_payments;
create trigger trg_invoice_payments_sync_status
  after insert or update or delete on finance.invoice_payments
  for each row execute function finance.trg_invoice_payments_sync_status();

commit;
