-- Rechnungsstatus folgt den Zahlungen (November 2026)
-- File: 20261104120000_finance_core_invoice_payment_status.sql
--
-- Zahlungen werden in public.finance_payments gegen den Altmodell-Datensatz
-- (public.finance_invoices, gleiche Rechnungsnummer) gebucht. Nur dieser bekam den Status
-- 'paid'; die Rechnungsliste liest aber finance.invoices und zeigte weiter „Versendet“.
--
-- Jetzt rechnet ein Trigger nach jeder Zahlungsänderung den Status der Rechnung im
-- Finanzkern neu: Summe erfolgreicher Zahlungen >= Brutto -> 'paid', > 0 -> 'partial',
-- sonst 'sent'. Entwürfe und stornierte Rechnungen bleiben unberührt. Danach einmal für
-- alle bestehenden Zahlungen nachgezogen.
--
-- Idempotent.

begin;

create or replace function finance.sync_invoice_payment_status(p_legacy_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public, finance, pg_temp
as $$
declare
  v_tenant uuid;
  v_number text;
  v_paid_minor bigint;
begin
  if p_legacy_invoice_id is null then
    return;
  end if;
  select tenant_id, invoice_number into v_tenant, v_number
    from public.finance_invoices where id = p_legacy_invoice_id;
  if v_number is null or btrim(v_number) = '' then
    return;
  end if;

  select coalesce(sum(round(amount * 100)), 0)::bigint into v_paid_minor
    from public.finance_payments
   where invoice_id = p_legacy_invoice_id and status = 'succeeded';

  update finance.invoices i
     set status = case
                    when v_paid_minor > 0 and v_paid_minor >= i.total_gross_minor then 'paid'
                    when v_paid_minor > 0 then 'partial'
                    else 'sent'
                  end
   where i.tenant_id = v_tenant
     and i.invoice_number = v_number
     and i.status in ('sent', 'partial', 'paid')
     and i.status is distinct from (case
                    when v_paid_minor > 0 and v_paid_minor >= i.total_gross_minor then 'paid'
                    when v_paid_minor > 0 then 'partial'
                    else 'sent'
                  end);
end;
$$;

revoke all on function finance.sync_invoice_payment_status(uuid) from public;

create or replace function public.trg_finance_payments_sync_invoice_status()
returns trigger
language plpgsql
security definer
set search_path = public, finance, pg_temp
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform finance.sync_invoice_payment_status(old.invoice_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.invoice_id is distinct from old.invoice_id
       or new.amount is distinct from old.amount or new.status is distinct from old.status) then
    perform finance.sync_invoice_payment_status(new.invoice_id);
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_finance_payments_sync_invoice_status on public.finance_payments;
create trigger trg_finance_payments_sync_invoice_status
  after insert or update or delete on public.finance_payments
  for each row execute function public.trg_finance_payments_sync_invoice_status();

-- Bestehende Zahlungen nachziehen.
do $$
declare
  r record;
begin
  for r in select distinct invoice_id from public.finance_payments where invoice_id is not null loop
    perform finance.sync_invoice_payment_status(r.invoice_id);
  end loop;
end;
$$;

commit;
