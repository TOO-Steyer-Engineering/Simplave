do $$
begin
  if to_regclass('public.planning_types') is null then
    return;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'uq_planning_types_tenant_code'
  ) then
    if to_regclass('public.uq_planning_types_tenant_code') is null then
      alter table public.planning_types
        add constraint uq_planning_types_tenant_code unique (tenant_id, code);
    end if;
  end if;
end
$$;
