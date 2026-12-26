create or replace function public.planning_system_type_catalog_for_locale(p_locale text)
returns table (
  system_type_id uuid,
  code text,
  label text,
  allows_project boolean,
  sort_order integer,
  is_enabled boolean,
  is_favorite boolean
)
language sql
stable
as $$
  with loc as (
    select
      nullif(trim(p_locale), '') as locale,
      split_part(nullif(trim(p_locale), ''), '-', 1) as lang
  )
  select
    s.id as system_type_id,
    s.code,
    coalesce(tr_exact.label, tr_lang.label, s.label_default) as label,
    s.allows_project,
    coalesce(tset.sort_order_override, s.sort_order_default) as sort_order,
    coalesce(tset.is_enabled, false) as is_enabled,
    coalesce(tset.is_favorite, false) as is_favorite
  from public.system_planning_types s
  left join public.tenant_planning_type_settings tset
    on tset.system_type_id = s.id
   and tset.tenant_id = public.current_tenant_id()
  left join loc on true
  left join public.system_planning_type_translations tr_exact
    on tr_exact.system_type_id = s.id
   and tr_exact.locale = loc.locale
  left join public.system_planning_type_translations tr_lang
    on tr_lang.system_type_id = s.id
   and tr_lang.locale = loc.lang
  order by coalesce(tset.sort_order_override, s.sort_order_default), s.code;
$$;

grant execute on function public.planning_system_type_catalog_for_locale(text) to authenticated;
