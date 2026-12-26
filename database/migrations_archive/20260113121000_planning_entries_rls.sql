do $$
begin
  if to_regclass('public.planning_entries') is null then
    return;
  end if;

  execute 'alter table public.planning_entries enable row level security';

  execute 'grant select, insert, update, delete on public.planning_entries to authenticated';

  execute 'drop policy if exists planning_entries_select on public.planning_entries';
  execute $p$
    create policy planning_entries_select
    on public.planning_entries
    for select
    to authenticated
    using (tenant_id = public.current_tenant_id())
  $p$;

  execute 'drop policy if exists planning_entries_write on public.planning_entries';
  execute $p$
    create policy planning_entries_write
    on public.planning_entries
    for all
    to authenticated
    using (tenant_id = public.current_tenant_id())
    with check (tenant_id = public.current_tenant_id())
  $p$;
end
$$;
