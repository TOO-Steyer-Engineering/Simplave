do $$
declare
  t record;
begin
  for t in select id as tenant_id from public.tenants loop
    insert into public.planning_types (tenant_id, code, label, is_project, is_active)
    values
      (t.tenant_id, 'PROJECT', 'Projekt', true, true)
    on conflict (tenant_id, code) do update
      set label = excluded.label,
          is_project = excluded.is_project,
          is_active = excluded.is_active,
          updated_at = now();

    insert into public.planning_types (tenant_id, code, label, is_project, is_active)
    values
      (t.tenant_id, 'ABSENCE', 'Abwesenheit', false, true)
    on conflict (tenant_id, code) do update
      set label = excluded.label,
          is_project = excluded.is_project,
          is_active = excluded.is_active,
          updated_at = now();
  end loop;
end
$$;
