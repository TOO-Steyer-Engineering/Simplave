-- Aufträge (AB) in ein Projekt übernehmen, auch mehrere (Dezember 2026)
-- File: 20261212100000_projects_add_finance_orders.sql
--
-- 1. projects_add_finance_orders: hängt eine oder mehrere ABs an ein Projekt, ohne andere
--    Verknüpfungen zu lösen. Angebote, aus denen die ABs stammen, kommen mit, sofern sie noch
--    an keinem Projekt hängen.
-- 2. projects_set_finance_document_links (Projekt bearbeiten, ein AB-/Angebotsfeld) löste bisher
--    alle anderen Verknüpfungen. Ist der gewählte Beleg schon mit dem Projekt verknüpft, bleibt
--    jetzt alles, wie es ist; sonst wie bisher (genau dieser Beleg bzw. leer = alle lösen).
--
-- Idempotent.

begin;

create or replace function public.projects_add_finance_orders(p_project_id uuid, p_order_ids uuid[])
returns integer
language plpgsql
security definer
set search_path to 'public', 'finance'
as $$
declare
  v_tenant uuid := public.current_tenant_id();
  v_count integer;
begin
  if v_tenant is null then
    raise exception 'tenant_not_set';
  end if;
  if not public.has_permission('projects.manage') then
    raise exception 'forbidden';
  end if;
  if not exists (select 1 from public.projects p where p.id = p_project_id and p.tenant_id = v_tenant) then
    raise exception 'unknown_project';
  end if;
  if coalesce(array_length(p_order_ids, 1), 0) = 0 then
    return 0;
  end if;

  update finance.orders
     set project_id = p_project_id
   where tenant_id = v_tenant and id = any(p_order_ids);
  get diagnostics v_count = row_count;

  update finance.offers f
     set project_id = p_project_id
   where f.tenant_id = v_tenant
     and f.project_id is null
     and f.id in (
       select o.offer_id from finance.orders o
        where o.tenant_id = v_tenant and o.id = any(p_order_ids) and o.offer_id is not null
     );

  return v_count;
end;
$$;

revoke all on function public.projects_add_finance_orders(uuid, uuid[]) from public;
grant execute on function public.projects_add_finance_orders(uuid, uuid[]) to authenticated;

create or replace function public.projects_set_finance_document_links(
  p_project_id uuid,
  p_offer_id uuid default null::uuid,
  p_order_id uuid default null::uuid
)
returns void
language plpgsql
security definer
set search_path to 'public', 'finance'
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    raise exception 'tenant_not_set';
  end if;
  if not public.has_permission('projects.manage') then
    raise exception 'forbidden';
  end if;
  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.tenant_id = v_tenant
  ) then
    raise exception 'unknown_project';
  end if;

  if p_offer_id is not null then
    if not exists (
      select 1 from finance.offers o
      where o.id = p_offer_id and o.tenant_id = v_tenant
    ) then
      raise exception 'unknown_offer';
    end if;
    -- Schon verknüpft (z. B. eines von mehreren): nichts ändern.
    if not exists (
      select 1 from finance.offers o
      where o.id = p_offer_id and o.tenant_id = v_tenant and o.project_id = p_project_id
    ) then
      update finance.offers
        set project_id = null
        where tenant_id = v_tenant and project_id = p_project_id and id is distinct from p_offer_id;
      update finance.offers
        set project_id = p_project_id
        where id = p_offer_id and tenant_id = v_tenant;
    end if;
  else
    update finance.offers
      set project_id = null
      where tenant_id = v_tenant and project_id = p_project_id;
  end if;

  if p_order_id is not null then
    if not exists (
      select 1 from finance.orders o
      where o.id = p_order_id and o.tenant_id = v_tenant
    ) then
      raise exception 'unknown_order';
    end if;
    if not exists (
      select 1 from finance.orders o
      where o.id = p_order_id and o.tenant_id = v_tenant and o.project_id = p_project_id
    ) then
      update finance.orders
        set project_id = null
        where tenant_id = v_tenant and project_id = p_project_id and id is distinct from p_order_id;
      update finance.orders
        set project_id = p_project_id
        where id = p_order_id and tenant_id = v_tenant;
    end if;
  else
    update finance.orders
      set project_id = null
      where tenant_id = v_tenant and project_id = p_project_id;
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';
