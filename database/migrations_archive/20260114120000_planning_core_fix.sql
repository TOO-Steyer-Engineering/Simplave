do $$
declare
  con_exists boolean;
  idx regclass;
begin
  if to_regclass('public.planning_types') is null then
    return;
  end if;

  select exists (
    select 1
    from pg_constraint
    where conname = 'uq_planning_types_tenant_code'
      and conrelid = 'public.planning_types'::regclass
  ) into con_exists;

  if con_exists then
    return;
  end if;

  idx := to_regclass('public.uq_planning_types_tenant_code');

  if idx is not null then
    begin
      execute format(
        'alter table public.planning_types add constraint uq_planning_types_tenant_code unique using index %s',
        idx
      );
      return;
    exception when others then
      execute format('drop index if exists %s', idx);
    end;
  end if;

  execute 'alter table public.planning_types add constraint uq_planning_types_tenant_code unique (tenant_id, code)';
end
$$;
