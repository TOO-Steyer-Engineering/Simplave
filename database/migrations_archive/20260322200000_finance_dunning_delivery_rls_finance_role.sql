-- FSEQ: Align dunning / delivery_notes RLS with finance.orders (JWT tenant + finance role)

begin;

drop policy if exists "tenant_isolation_dunning" on finance.dunning_notices;

create policy dunning_notices_select on finance.dunning_notices
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

create policy dunning_notices_insert on finance.dunning_notices
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

create policy dunning_notices_update on finance.dunning_notices
  for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

create policy dunning_notices_delete on finance.dunning_notices
  for delete to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

drop policy if exists "tenant_isolation_delivery_notes" on finance.delivery_notes;

create policy delivery_notes_select on finance.delivery_notes
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

create policy delivery_notes_insert on finance.delivery_notes
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

create policy delivery_notes_update on finance.delivery_notes
  for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

create policy delivery_notes_delete on finance.delivery_notes
  for delete to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
  );

commit;
