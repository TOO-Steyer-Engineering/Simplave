-- ============================================================================
-- list_my_tenants(): Duplikate beseitigen
--   In 20260520080000 wurde `UNION` aus Default-Firma + user_roles-Membership
--   verwendet. Da die `roles`-Spalte fuer die Default-Firma leer ist und fuer
--   die user_roles-Variante einen aggregierten Array enthaelt, dedupliziert
--   `UNION` nicht – derselbe Tenant erscheint zweimal im Dropdown.
--
--   Hier: ein einziger LEFT JOIN, gruppiert nach tenant_id/name. Tenants ohne
--   user_roles-Eintrag (rein Default-Profile) erscheinen mit leerem
--   role_names-Array.
-- ============================================================================

begin;

create or replace function public.list_my_tenants()
returns table (
  tenant_id uuid,
  tenant_name text,
  role_names text[],
  is_active boolean,
  is_default boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_default uuid;
  v_active uuid;
begin
  if v_uid is null then
    return;
  end if;

  select p.tenant_id, coalesce(p.active_tenant_id, p.tenant_id)
    into v_default, v_active
  from public.profiles p
  where p.id = v_uid;

  return query
  select
    t.id as tenant_id,
    t.name as tenant_name,
    coalesce(
      array_agg(distinct r.name order by r.name) filter (where r.name is not null),
      array[]::text[]
    ) as role_names,
    (t.id = v_active) as is_active,
    (t.id = v_default) as is_default
  from public.tenants t
  left join public.user_roles ur
    on ur.tenant_id = t.id and ur.user_id = v_uid
  left join public.roles r
    on r.id = ur.role_id
  where
    t.id = v_default
    or exists (
      select 1 from public.user_roles ur2
      where ur2.user_id = v_uid
        and ur2.tenant_id = t.id
    )
  group by t.id, t.name
  order by (t.id = v_active) desc, t.name asc;
end;
$$;

grant execute on function public.list_my_tenants() to authenticated;

commit;
