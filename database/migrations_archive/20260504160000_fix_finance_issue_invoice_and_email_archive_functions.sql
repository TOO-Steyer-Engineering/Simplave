-- SDFF: Finance-Funktionen gegen Schema (db lint / Health-Scan).
-- 1) finance_issue_invoice: RETURNS TABLE erzeugt OUT-Parameternamen (invoice_number, …), die mit
--    Spaltennamen in SELECT kollidieren (42702) — Qualifizierung über Tabellenalias fi.
-- 2) email_archive_by_entity: email_audit_core.event_type ist email_audit_event_type (ENUM);
--    CASE liefert text — explizite Casts (42804).

begin;

-- ---------------------------------------------------------------------------
-- Letzte kanonische Logik aus 20260318200000_number_sequences_expand_types_rls_runtime.sql
-- ---------------------------------------------------------------------------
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
  select fi.tenant_id, fi.invoice_number, fi.status into v_tenant, v_no, v_status
  from public.finance_invoices fi
  where fi.id = p_invoice_id;

  if v_tenant is null then
    raise exception 'invoice_not_found';
  end if;

  if v_status <> 'draft' then
    return query
      select fi.id, fi.invoice_number, fi.status, fi.issued_at
      from public.finance_invoices fi
      where fi.id = p_invoice_id;
    return;
  end if;

  if v_no is null then
    v_year := extract(year from now())::int;
    select fn.invoice_number, fn.invoice_year, fn.invoice_seq
      into v_no, v_invoice_year, v_invoice_seq
    from public.finance_next_invoice_number(v_tenant, v_year) fn;

    update public.finance_invoices fiu
    set invoice_number = v_no,
        invoice_year = v_invoice_year,
        invoice_seq = v_invoice_seq
    where fiu.id = p_invoice_id
      and fiu.invoice_number is null;
  end if;

  update public.finance_invoices fiu
  set status = 'issued',
      issued_at = now()
  where fiu.id = p_invoice_id
    and fiu.status = 'draft';

  return query
    select fi.id, fi.invoice_number, fi.status, fi.issued_at
    from public.finance_invoices fi
    where fi.id = p_invoice_id;
end;
$$;

revoke all on function public.finance_issue_invoice(uuid) from public;
grant execute on function public.finance_issue_invoice(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Schema: 20260222100000_mail_core_create_enums_and_tables.sql — email_audit_event_type
-- ---------------------------------------------------------------------------
create or replace function public.email_archive_by_entity(
  p_entity_type email_entity_type,
  p_entity_id uuid,
  p_archive_flag boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
begin
  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then raise exception 'No tenant context'; end if;

  update public.email_messages_core m set archived = p_archive_flag
  from public.email_entity_links_core l
  where l.message_id = m.id and l.entity_type = p_entity_type and l.entity_id = p_entity_id
    and l.tenant_id = v_tenant_id and l.unlinked_at is null;

  insert into public.email_audit_core (tenant_id, event_type, actor_user_id, payload)
  values (
    v_tenant_id,
    case when p_archive_flag
      then 'archived'::public.email_audit_event_type
      else 'unarchived'::public.email_audit_event_type
    end,
    auth.uid(),
    jsonb_build_object('entity_type', p_entity_type, 'entity_id', p_entity_id)
  );
end;
$$;

grant execute on function public.email_archive_by_entity(email_entity_type, uuid, boolean) to authenticated;

commit;
