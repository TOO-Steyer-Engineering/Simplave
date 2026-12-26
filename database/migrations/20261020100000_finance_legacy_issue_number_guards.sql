-- Rechnungsnummern und Ausstellen im Altmodell absichern (Befund B-16, Oktober 2026)
-- File: 20261020100000_finance_legacy_issue_number_guards.sql
--
-- finance_next_invoice_number(p_tenant_id, p_year) lief als SECURITY DEFINER ohne jede
-- Prüfung und war für authenticated freigegeben: Jeder angemeldete Nutzer konnte damit
-- Nummern einer fremden Firma verbrauchen und so Lücken in deren Rechnungsnummern
-- erzeugen (GoBD: fortlaufend und lückenlos). Die Funktion wird nur noch von anderen
-- Datenbankfunktionen aufgerufen; direkter Aufruf ist nur noch für die eigene Firma und mit
-- Finanz-Schreibrecht erlaubt.
--
-- finance_issue_invoice(p_invoice_id) prüfte weder Recht noch Firma und setzte den Status
-- 'issued', den finance_invoices_status_check verbietet; jeder Aufruf schlug deshalb fehl,
-- nachdem er eine Nummer gezogen hatte. Jetzt: Recht finance.write/manage, eigene Firma,
-- Nummer vergeben und Status 'sent' (wie finance_set_invoice_status).
--
-- Außerdem war core.next_number_or_null(p_tenant_id, 'invoice', null) mehrdeutig
-- (Überladung mit p_context), die Nummernvergabe schlug dadurch immer fehl.
--
-- Idempotent.

begin;

create or replace function public.finance_assert_tenant_scope(p_tenant_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- Server (service_role) darf jede Firma, Nutzer nur die eigene. Maßgeblich ist die
  -- Rolle aus dem Token: in SECURITY-DEFINER-Funktionen ist current_user der Besitzer.
  if coalesce(auth.role(), 'anon') in ('authenticated', 'anon')
     and p_tenant_id is distinct from public.current_tenant_id() then
    raise exception 'Tenant scope violation' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.finance_assert_tenant_scope(uuid) from public;
grant execute on function public.finance_assert_tenant_scope(uuid) to authenticated, service_role;

create or replace function public.finance_next_invoice_number(p_tenant_id uuid, p_year integer)
returns table(invoice_number text, invoice_year integer, invoice_seq integer)
language plpgsql
security definer
set search_path = public, core
as $$
declare
  v_no text;
  v_seq int;
  v_digits text[];
begin
  perform public.finance_assert_tenant_scope(p_tenant_id);
  -- Jede gezogene Nummer ist vergeben; ohne Finanzrecht darf niemand Lücken erzeugen.
  if coalesce(auth.role(), 'anon') in ('authenticated', 'anon')
     and not (public.has_permission('finance.write') or public.has_permission('finance.manage')) then
    raise exception 'Permission denied: finance.write or finance.manage required' using errcode = '42501';
  end if;

  -- Alle vier Argumente: sonst ist der Aufruf zwischen den beiden Überladungen mehrdeutig.
  v_no := core.next_number_or_null(p_tenant_id, 'invoice'::text, null::uuid, '{}'::jsonb);
  if v_no is not null then
    invoice_number := v_no;
    invoice_year := p_year;
    v_digits := regexp_match(v_no, '([0-9]+)\s*$');
    invoice_seq := case
      when v_digits is not null and v_digits[1] is not null then v_digits[1]::int
      else null
    end;
    return next;
    return;
  end if;

  insert into public.finance_invoice_counters (tenant_id, year, next_seq)
  values (p_tenant_id, p_year, 1)
  on conflict (tenant_id, year) do nothing;

  select next_seq into v_seq
  from public.finance_invoice_counters
  where tenant_id = p_tenant_id and year = p_year
  for update;

  update public.finance_invoice_counters
  set next_seq = v_seq + 1,
      updated_at = now()
  where tenant_id = p_tenant_id and year = p_year;

  invoice_year := p_year;
  invoice_seq := v_seq;
  invoice_number := 'INV-' || p_year::text || '-' || lpad(v_seq::text, 6, '0');
  return next;
end;
$$;

create or replace function public.finance_issue_invoice(p_invoice_id uuid)
returns table(invoice_id uuid, invoice_number text, status text, issued_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
  v_no text;
  v_status text;
  v_total bigint;
  v_invoice_year int;
  v_invoice_seq int;
begin
  if not (public.has_permission('finance.write') or public.has_permission('finance.manage')) then
    raise exception 'Permission denied: finance.write or finance.manage required' using errcode = '42501';
  end if;

  select fi.tenant_id, fi.invoice_number, fi.status, coalesce(fi.total_cents, 0)
    into v_tenant, v_no, v_status, v_total
  from public.finance_invoices fi
  where fi.id = p_invoice_id
  for update;

  if v_tenant is null then
    raise exception 'invoice_not_found';
  end if;
  if v_tenant is distinct from public.current_tenant_id() then
    raise exception 'Tenant scope violation' using errcode = '42501';
  end if;

  if v_status = 'draft' then
    if v_total < 0 then
      raise exception 'Cannot send invoice with negative total';
    end if;
    if v_no is null then
      select fn.invoice_number, fn.invoice_year, fn.invoice_seq
        into v_no, v_invoice_year, v_invoice_seq
      from public.finance_next_invoice_number(v_tenant, extract(year from now())::int) fn;

      update public.finance_invoices fiu
      set invoice_number = v_no,
          invoice_year = v_invoice_year,
          invoice_seq = v_invoice_seq
      where fiu.id = p_invoice_id;
    end if;

    update public.finance_invoices fiu
    set status = 'sent',
        issued_at = coalesce(fiu.issued_at, now()),
        issue_date = coalesce(fiu.issue_date, current_date)
    where fiu.id = p_invoice_id;
  end if;

  return query
    select fi.id, fi.invoice_number, fi.status, fi.issued_at
    from public.finance_invoices fi
    where fi.id = p_invoice_id;
end;
$$;

commit;
