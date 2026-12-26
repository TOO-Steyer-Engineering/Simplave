-- NS: Expand number sequence types, split RLS by module, safe next helper, invoice RPC uses core when configured

begin;

-- 1) Widen type constraint on core.number_sequences
alter table core.number_sequences drop constraint if exists number_sequences_type_check;
alter table core.number_sequences add constraint number_sequences_type_check check (
  type in (
    'offer',
    'order',
    'invoice',
    'dunning',
    'credit_note',
    'delivery_note',
    'proforma_invoice',
    'receipt',
    'expense_receipt',
    'payment_confirmation',
    'employee',
    'project'
  )
);

-- 2) next_number_or_null – same as core.next_number but returns NULL if no active row (no exception)
create or replace function core.next_number_or_null(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = core, public
as $$
declare
  v_seq core.number_sequences%rowtype;
  v_year int := extract(year from current_date)::int;
  v_num int;
  v_result text;
  v_infix text;
begin
  if p_site_id is not null then
    select * into v_seq
    from core.number_sequences
    where tenant_id = p_tenant_id
      and type = p_type
      and site_id = p_site_id
      and is_active = true
      and (reset_policy = 'never' or (reset_policy = 'yearly' and year = v_year))
    limit 1
    for update;
  else
    select * into v_seq
    from core.number_sequences
    where tenant_id = p_tenant_id
      and type = p_type
      and site_id is null
      and is_active = true
      and (reset_policy = 'never' or (reset_policy = 'yearly' and year = v_year))
    limit 1
    for update;
  end if;

  if v_seq.id is null then
    return null;
  end if;

  if v_seq.reset_policy = 'yearly' and (v_seq.year is null or v_seq.year < v_year) then
    update core.number_sequences
    set next_value = 1, year = v_year
    where id = v_seq.id;
    v_seq.next_value := 1;
    v_seq.year := v_year;
  end if;

  v_num := v_seq.next_value;

  update core.number_sequences
  set next_value = next_value + 1
  where id = v_seq.id;

  v_infix := coalesce(v_seq.format_infix, '');
  v_infix := replace(v_infix, '{YY}', lpad(mod(v_year, 100)::text, 2, '0'));
  v_infix := replace(v_infix, '{YYYY}', v_year::text);

  v_result := coalesce(v_seq.format_prefix, '')
    || v_infix
    || lpad(v_num::text, v_seq.padding, '0');

  return v_result;
end;
$$;

grant execute on function core.next_number_or_null(uuid, text, uuid) to authenticated;

-- 3) Public wrapper for app/runtime (tenant from session)
create or replace function public.try_next_core_sequence_number(p_type text, p_site_id uuid default null)
returns text
language sql
security definer
set search_path = core, public
as $$
  select core.next_number_or_null(public.current_tenant_id(), p_type, p_site_id);
$$;

revoke all on function public.try_next_core_sequence_number(text, uuid) from public;
grant execute on function public.try_next_core_sequence_number(text, uuid) to authenticated;

-- 4) Replace single finance write policy with typed policies
drop policy if exists ns_finance_write on core.number_sequences;

drop policy if exists ns_finance_doc_sequences_write on core.number_sequences;
create policy ns_finance_doc_sequences_write on core.number_sequences
  for all
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
    and type in (
      'offer',
      'order',
      'invoice',
      'dunning',
      'credit_note',
      'delivery_note',
      'proforma_invoice',
      'receipt',
      'expense_receipt',
      'payment_confirmation'
    )
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
    and type in (
      'offer',
      'order',
      'invoice',
      'dunning',
      'credit_note',
      'delivery_note',
      'proforma_invoice',
      'receipt',
      'expense_receipt',
      'payment_confirmation'
    )
  );

drop policy if exists ns_hr_employee_sequence_write on core.number_sequences;
create policy ns_hr_employee_sequence_write on core.number_sequences
  for all
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and type = 'employee'
    and public.hr_core_can_manage()
  )
  with check (
    tenant_id = public.current_tenant_id()
    and type = 'employee'
    and public.hr_core_can_manage()
  );

drop policy if exists ns_projects_sequence_write on core.number_sequences;
create policy ns_projects_sequence_write on core.number_sequences
  for all
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and type = 'project'
    and public.has_permission('projects.manage')
  )
  with check (
    tenant_id = public.current_tenant_id()
    and type = 'project'
    and public.has_permission('projects.manage')
  );

-- 5) Invoice numbering: prefer core sequence when active; else legacy counter
create or replace function public.finance_next_invoice_number(p_tenant_id uuid, p_year int)
returns table(invoice_number text, invoice_year int, invoice_seq int)
language plpgsql
security definer
set search_path = public, core
as $$
declare
  v_no text;
  v_seq int;
  v_digits text[];
begin
  v_no := core.next_number_or_null(p_tenant_id, 'invoice', null);
  if v_no is not null then
    invoice_number := v_no;
    invoice_year := p_year;
    v_digits := regexp_match(v_no, '([0-9]+)\s*$');
    invoice_seq := case
      when v_digits is not null and v_digits[1] is not null then v_digits[1]::int
      else null
    end;
    return next;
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

-- 6) Issue invoice: use RPC return values for year/seq (no fragile split_part)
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
  v_year int;
  v_invoice_year int;
  v_invoice_seq int;
begin
  select tenant_id, invoice_number, status into v_tenant, v_no, v_status
  from public.finance_invoices
  where id = p_invoice_id;

  if v_tenant is null then
    raise exception 'invoice_not_found';
  end if;

  if v_status <> 'draft' then
    return query
      select id, invoice_number, status, issued_at
      from public.finance_invoices
      where id = p_invoice_id;
    return;
  end if;

  if v_no is null then
    v_year := extract(year from now())::int;
    select fn.invoice_number, fn.invoice_year, fn.invoice_seq
      into v_no, v_invoice_year, v_invoice_seq
    from public.finance_next_invoice_number(v_tenant, v_year) fn;

    update public.finance_invoices
    set invoice_number = v_no,
        invoice_year = v_invoice_year,
        invoice_seq = v_invoice_seq
    where id = p_invoice_id
      and invoice_number is null;
  end if;

  update public.finance_invoices
  set status = 'issued',
      issued_at = now()
  where id = p_invoice_id
    and status = 'draft';

  return query
    select id, invoice_number, status, issued_at
    from public.finance_invoices
    where id = p_invoice_id;
end;
$$;

commit;
