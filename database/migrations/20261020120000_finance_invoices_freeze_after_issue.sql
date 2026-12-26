-- Rechnungen nach dem Ausstellen festschreiben (Befund B-16, Oktober 2026)
-- File: 20261020120000_finance_invoices_freeze_after_issue.sql
--
-- 1. finance.invoices fehlten created_by und legal_entity_id, die das Anlegen im
--    Finanzkern schreibt (wie bei Gutschriften, Lieferscheinen usw.). Jede neue Rechnung
--    scheiterte deshalb mit creation_failed.
-- 2. Positionen und Beträge ließen sich nach dem Versand weiter ändern: in beiden
--    Rechnungsmodellen prüften weder RLS noch Trigger den Status, nur die Oberfläche
--    blendete die Bearbeitung aus. Ausgestellte Rechnungen sind unveränderlich (GoBD);
--    Korrekturen laufen über Storno bzw. Gutschrift. Trigger sperren jetzt Positionen
--    und die gedruckten Kopfdaten, sobald der Status nicht mehr 'draft' ist. Statuswechsel
--    (bezahlt, storniert), Versandvermerke und interne Notizen bleiben möglich.
-- 3. Altmodell: finance_set_invoice_status setzte 'sent' ohne Rechnungsnummer. Beim
--    Wechsel draft -> sent wird jetzt die nächste Nummer vergeben (wie finance_issue_invoice).
--
-- Notausgang für Datenkorrekturen durch den Betreiber:
--   set local finance.allow_frozen_edit = 'on';
--
-- Idempotent.

begin;

-- ── 1. Fehlende Spalten

alter table finance.invoices add column if not exists created_by uuid;
alter table finance.invoices add column if not exists legal_entity_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'invoices_created_by_fkey' and conrelid = 'finance.invoices'::regclass) then
    alter table finance.invoices
      add constraint invoices_created_by_fkey foreign key (created_by) references auth.users(id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'invoices_legal_entity_id_fkey' and conrelid = 'finance.invoices'::regclass) then
    alter table finance.invoices
      add constraint invoices_legal_entity_id_fkey foreign key (legal_entity_id) references public.hr_core_legal_entities(id);
  end if;
end;
$$;

-- ── 2a. Finanzkern

create or replace function finance.trg_invoice_items_frozen()
returns trigger
language plpgsql
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_status text;
begin
  if current_setting('finance.allow_frozen_edit', true) = 'on' then
    return coalesce(new, old);
  end if;
  select status into v_status from finance.invoices where id = v_invoice;
  -- Rechnung schon gelöscht (Kaskade beim Löschen eines Entwurfs): nichts zu schützen.
  if v_status is not null and v_status <> 'draft' then
    raise exception 'invoice_not_editable: Rechnung (Status %) ist ausgestellt; Korrektur per Gutschrift.', v_status
      using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' and new.invoice_id is distinct from old.invoice_id then
    select status into v_status from finance.invoices where id = old.invoice_id;
    if v_status is not null and v_status <> 'draft' then
      raise exception 'invoice_not_editable' using errcode = '55000';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_invoice_items_frozen on finance.invoice_items;
create trigger trg_invoice_items_frozen
  before insert or update or delete on finance.invoice_items
  for each row execute function finance.trg_invoice_items_frozen();

create or replace function finance.trg_invoice_header_frozen()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'draft' or current_setting('finance.allow_frozen_edit', true) = 'on' then
    return new;
  end if;
  if new.status = 'draft' then
    raise exception 'invoice_not_editable: ausgestellte Rechnung kann nicht zurück in den Entwurf' using errcode = '55000';
  end if;
  if new.tenant_id is distinct from old.tenant_id
     or new.invoice_number is distinct from old.invoice_number
     or new.customer_id is distinct from old.customer_id
     or new.order_id is distinct from old.order_id
     or new.site_id is distinct from old.site_id
     or new.invoice_date is distinct from old.invoice_date
     or new.due_date is distinct from old.due_date
     or new.language_code is distinct from old.language_code
     or new.currency_code is distinct from old.currency_code
     or new.subject is distinct from old.subject
     or new.total_net_minor is distinct from old.total_net_minor
     or new.total_tax_minor is distinct from old.total_tax_minor
     or new.total_gross_minor is distinct from old.total_gross_minor
     or new.rounding_delta_minor is distinct from old.rounding_delta_minor
     or new.tax_profile_id is distinct from old.tax_profile_id
     or new.legal_entity_id is distinct from old.legal_entity_id
     or new.replaces_invoice_id is distinct from old.replaces_invoice_id
     or (old.customer_snapshot is not null and new.customer_snapshot is distinct from old.customer_snapshot)
     or (old.issuer_snapshot is not null and new.issuer_snapshot is distinct from old.issuer_snapshot)
     or (old.payment_terms_snapshot is not null and new.payment_terms_snapshot is distinct from old.payment_terms_snapshot)
  then
    raise exception 'invoice_not_editable: Rechnung % (Status %) ist ausgestellt; Korrektur per Gutschrift.',
      old.invoice_number, old.status using errcode = '55000';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_invoice_header_frozen on finance.invoices;
create trigger trg_invoice_header_frozen
  before update on finance.invoices
  for each row execute function finance.trg_invoice_header_frozen();

-- ── 2b. Altmodell

create or replace function public.finance_invoice_items_frozen()
returns trigger
language plpgsql
as $$
declare
  v_status text;
begin
  if current_setting('finance.allow_frozen_edit', true) = 'on' then
    return coalesce(new, old);
  end if;
  select status into v_status from public.finance_invoices
  where id = coalesce(new.invoice_id, old.invoice_id);
  if v_status is not null and v_status <> 'draft' then
    raise exception 'invoice_not_editable: Rechnung (Status %) ist ausgestellt; Korrektur per Gutschrift.', v_status
      using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' and new.invoice_id is distinct from old.invoice_id then
    select status into v_status from public.finance_invoices where id = old.invoice_id;
    if v_status is not null and v_status <> 'draft' then
      raise exception 'invoice_not_editable' using errcode = '55000';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_finance_invoice_items_frozen on public.finance_invoice_items;
create trigger trg_finance_invoice_items_frozen
  before insert or update or delete on public.finance_invoice_items
  for each row execute function public.finance_invoice_items_frozen();

create or replace function public.finance_invoices_header_frozen()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'draft' or current_setting('finance.allow_frozen_edit', true) = 'on' then
    return new;
  end if;
  if new.status = 'draft' then
    raise exception 'invoice_not_editable: ausgestellte Rechnung kann nicht zurück in den Entwurf' using errcode = '55000';
  end if;
  if new.tenant_id is distinct from old.tenant_id
     or new.customer_id is distinct from old.customer_id
     or new.invoice_number is distinct from old.invoice_number
     or new.invoice_year is distinct from old.invoice_year
     or new.invoice_seq is distinct from old.invoice_seq
     or new.currency_code is distinct from old.currency_code
     or new.subtotal is distinct from old.subtotal
     or new.tax_amount is distinct from old.tax_amount
     or new.total is distinct from old.total
     or new.subtotal_cents is distinct from old.subtotal_cents
     or new.tax_cents is distinct from old.tax_cents
     or new.total_cents is distinct from old.total_cents
     or new.legal_entity_id is distinct from old.legal_entity_id
     or new.location_id is distinct from old.location_id
     or new.bank_account_id is distinct from old.bank_account_id
     or new.subject is distinct from old.subject
     or new.buyer_reference is distinct from old.buyer_reference
     or (old.company_snapshot is not null and new.company_snapshot is distinct from old.company_snapshot)
     or (old.issue_date is not null and new.issue_date is distinct from old.issue_date)
     or (old.due_date is not null and new.due_date is distinct from old.due_date)
  then
    raise exception 'invoice_not_editable: Rechnung % (Status %) ist ausgestellt; Korrektur per Gutschrift.',
      old.invoice_number, old.status using errcode = '55000';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_finance_invoices_header_frozen on public.finance_invoices;
create trigger trg_finance_invoices_header_frozen
  before update on public.finance_invoices
  for each row execute function public.finance_invoices_header_frozen();

-- ── 3. Altmodell: Nummer beim Versand vergeben

create or replace function public.finance_set_invoice_status(p_invoice_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_no text;
  v_year int;
  v_seq int;
begin
  if not (public.has_permission('finance.write') or public.has_permission('finance.manage')) then
    raise exception 'Permission denied: finance.write or finance.manage required';
  end if;

  select id, tenant_id, status, issue_date, due_date, total_cents, invoice_number
  into v_row
  from public.finance_invoices
  where id = p_invoice_id
  for update;

  if v_row.id is null then
    raise exception 'Invoice not found';
  end if;
  if v_row.tenant_id != public.current_tenant_id() then
    raise exception 'Tenant scope violation';
  end if;

  if v_row.status in ('paid', 'void') then
    raise exception 'Cannot change status from %', v_row.status;
  end if;

  p_status := lower(trim(p_status));
  if p_status not in ('draft','sent','paid','void','overdue') then
    raise exception 'Invalid status: %', p_status;
  end if;

  if v_row.status = 'draft' and p_status = 'sent' then
    if coalesce(v_row.total_cents, 0) < 0 then
      raise exception 'Cannot send invoice with negative total';
    end if;
    if v_row.invoice_number is null then
      select fn.invoice_number, fn.invoice_year, fn.invoice_seq
        into v_no, v_year, v_seq
      from public.finance_next_invoice_number(v_row.tenant_id, extract(year from now())::int) fn;
      update public.finance_invoices
      set invoice_number = v_no, invoice_year = v_year, invoice_seq = v_seq
      where id = p_invoice_id;
    end if;
    update public.finance_invoices
    set status = 'sent',
        issue_date = coalesce(issue_date, current_date),
        issued_at = coalesce(issued_at, now())
    where id = p_invoice_id;
    return;
  end if;

  if v_row.status = 'draft' and p_status = 'void' then
    update public.finance_invoices set status = 'void' where id = p_invoice_id;
    return;
  end if;

  if v_row.status in ('sent', 'overdue') and p_status = 'paid' then
    if coalesce(v_row.total_cents, 0) <= 0 then
      raise exception 'Cannot mark as paid: total must be > 0';
    end if;
    update public.finance_invoices
    set status = 'paid',
        issue_date = coalesce(issue_date, current_date),
        due_date = coalesce(due_date, current_date)
    where id = p_invoice_id;
    return;
  end if;

  if v_row.status in ('sent', 'overdue') and p_status = 'void' then
    update public.finance_invoices set status = 'void' where id = p_invoice_id;
    return;
  end if;

  raise exception 'Invalid transition from % to %', v_row.status, p_status;
end;
$$;

commit;

notify pgrst, 'reload schema';
