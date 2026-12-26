-- Baustelle: Maßnahmen gehen in den normalen Aufgaben auf (Inhaber, Oktober 2026).
-- Bestehende Zeilen aus project_site_measures werden einmalig zu tenant_tasks am Projekt.
-- Die Tabelle bleibt als Archiv stehen; migrated_task_id verhindert doppeltes Übernehmen.

alter table public.project_site_measures
  add column if not exists migrated_task_id uuid references public.tenant_tasks(id) on delete set null;

do $$
declare
  m record;
  v_task_id uuid;
  v_creator uuid;
  v_label text;
  v_description text;
begin
  for m in
    select ms.*, p.code as project_code, p.name as project_name
    from public.project_site_measures ms
    join public.projects p on p.id = ms.project_id
    where ms.migrated_task_id is null
    order by ms.created_at
  loop
    v_creator := coalesce(
      m.created_by,
      (select pr.id from public.profiles pr where pr.tenant_id = m.tenant_id order by pr.created_at limit 1)
    );
    if v_creator is null then
      continue;
    end if;

    v_label := trim(both from concat_ws(' – ', nullif(m.project_code, ''), m.project_name));
    v_description := nullif(trim(both from concat_ws(E'\n',
      case when nullif(trim(m.assignee_name), '') is not null then 'Zuständig: ' || trim(m.assignee_name) end,
      'Aus der Baustelle (früher Maßnahme)'
    )), '');

    insert into public.tenant_tasks (
      tenant_id, created_by, title, description, status, priority, due_date,
      completed_at, linked_entity_type, linked_entity_id, linked_entity_label, created_at
    ) values (
      m.tenant_id,
      v_creator,
      m.title,
      v_description,
      case m.status
        when 'in_progress' then 'in_progress'
        when 'blocked' then 'waiting'
        when 'done' then 'done'
        else 'open'
      end,
      case when m.priority in ('low', 'normal', 'high') then m.priority else 'normal' end,
      m.due_on,
      case when m.status = 'done' then m.updated_at end,
      'project',
      m.project_id,
      nullif(v_label, ''),
      m.created_at
    )
    returning id into v_task_id;

    update public.project_site_measures set migrated_task_id = v_task_id where id = m.id;
  end loop;
end $$;
