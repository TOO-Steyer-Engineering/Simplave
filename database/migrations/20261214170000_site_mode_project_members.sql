-- Baustellenmodus für Projektmitglieder ohne Rolle (z. B. externe Mitarbeiter).
--
-- 1. Arbeiter und Externe am Projekt dürfen das Bautagebuch auch schreiben.
-- 2. Aufgaben: ohne Rolle nur eigene, zugewiesene und die an Mitgliedsprojekten.
-- 3. Notizen/Wiki: „Alle“-Freigaben gelten nur für Benutzer mit Rolle; Mitglieder
--    lesen das Wiki ihrer Projekte (an das Projekt verknüpfte Ordner und Notizen).

-- ── 1. Projektrechte ─────────────────────────────────────────────────────────

create or replace function public.project_capabilities(p_project_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_caps text[] := array[]::text[];
  v_role text;
begin
  if public.has_permission('projects.manage') then
    return array['view_project', 'sitelog.read', 'sitelog.write', 'plan.manage', 'config.manage'];
  end if;

  if public.has_permission('projects.write') or public.has_permission('projects.sitelog.write') then
    v_caps := v_caps || array['view_project', 'sitelog.read', 'sitelog.write'];
  elsif public.has_permission('projects.read') or public.has_permission('projects.sitelog.read') then
    v_caps := v_caps || array['view_project', 'sitelog.read'];
  end if;

  select pm.member_role into v_role
  from public.project_members pm
  where pm.tenant_id = public.current_tenant_id()
    and pm.project_id = p_project_id
    and pm.employee_id = public.current_employee_id()
  limit 1;

  if v_role is not null then
    if v_role in ('project_lead', 'site_manager', 'pl', 'bl', 'tpl', 'Admin', 'Office') then
      v_caps := v_caps || array['view_project', 'sitelog.read', 'sitelog.write'];
    end if;
    if v_role in ('project_lead', 'pl', 'bl', 'tpl', 'Admin') then
      v_caps := v_caps || array['plan.manage', 'config.manage'];
    elsif v_role in ('site_manager') then
      v_caps := v_caps || array['plan.manage'];
    elsif v_role in ('worker', 'external') then
      v_caps := v_caps || array['view_project', 'sitelog.read', 'sitelog.write'];
    end if;
  end if;

  select array(select distinct unnest(v_caps)) into v_caps;
  return coalesce(v_caps, array[]::text[]);
end;
$$;

-- ── 2. Aufgaben ──────────────────────────────────────────────────────────────

drop policy if exists tenant_tasks_select on public.tenant_tasks;
create policy tenant_tasks_select on public.tenant_tasks
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      public.has_any_tenant_role()
      or created_by = auth.uid()
      or assignee_user_id = auth.uid()
      or (
        linked_entity_type = 'project'
        and linked_entity_id in (select public.my_member_project_ids())
      )
    )
  );

-- ── 3. Notizen / Wiki ────────────────────────────────────────────────────────

create or replace function notes.share_matches_current_user(s notes.shares)
returns boolean
language sql
stable
security definer
set search_path to 'notes', 'public', 'pg_temp'
as $$
  select case s.grantee_type
    -- „Alle“ meint das Team, nicht externe Konten ohne Rolle.
    when 'everyone'   then public.has_any_tenant_role()
    when 'user'       then s.grantee_id = auth.uid()
    when 'role'       then exists (
                            select 1 from public.user_roles ur
                             where ur.user_id = auth.uid()
                               and ur.tenant_id = public.current_tenant_id()
                               and ur.role_id = s.grantee_id)
    when 'department' then exists (
                            select 1 from public.hr_core_employees e
                             where e.id = public.current_employee_id()
                               and e.department_id = s.grantee_id)
    else false
  end;
$$;

-- Ordnerkette an ein Mitgliedsprojekt verknüpft?
create or replace function notes.chain_linked_to_member_project(p_chain uuid[])
returns boolean
language sql
stable
security definer
set search_path to 'notes', 'public', 'pg_temp'
as $$
  select exists (
    select 1
      from notes.folder_links fl
     where fl.tenant_id = public.current_tenant_id()
       and fl.entity_type = 'project'
       and fl.folder_id = any(p_chain)
       and fl.entity_id in (select public.my_member_project_ids())
  );
$$;

revoke all on function notes.chain_linked_to_member_project(uuid[]) from public;
grant execute on function notes.chain_linked_to_member_project(uuid[]) to authenticated;

create or replace function notes.folder_permission(p_folder_id uuid)
returns text
language sql
stable
security definer
set search_path to 'notes', 'public', 'pg_temp'
as $$
  with f as (
    select id, scope, owner_id, ancestor_ids || id as chain
      from notes.folders
     where id = p_folder_id
       and tenant_id = public.current_tenant_id()
  )
  select case
    when not exists (select 1 from f) then 'none'
    when (select owner_id from f) = auth.uid() then 'write'
    when public.has_permission('notes.manage') and (select scope from f) = 'company' then 'write'
    else coalesce((
      select case
        when count(*) = 0 then null
        when bool_or(s.permission = 'write') then 'write'
        else 'read'
      end
        from notes.shares s, f
       where s.tenant_id = public.current_tenant_id()
         and s.target_type = 'folder'
         and s.target_id = any(f.chain)
         and notes.share_matches_current_user(s)
    ),
    case when notes.chain_linked_to_member_project((select chain from f)) then 'read' end,
    'none')
  end;
$$;

create or replace function notes.effective_permission(p_note_id uuid)
returns text
language sql
stable
security definer
set search_path to 'notes', 'public', 'pg_temp'
as $$
  with n as (
    select nt.id, nt.owner_id, nt.inherit_shares, f.scope,
           case when nt.inherit_shares then f.ancestor_ids || f.id else '{}'::uuid[] end as chain,
           f.ancestor_ids || f.id as folder_chain
      from notes.notes nt
      join notes.folders f on f.id = nt.folder_id and f.tenant_id = nt.tenant_id
     where nt.id = p_note_id
       and nt.tenant_id = public.current_tenant_id()
  )
  select case
    when not exists (select 1 from n) then 'none'
    when (select owner_id from n) = auth.uid() then 'write'
    when public.has_permission('notes.manage') and (select scope from n) = 'company' then 'write'
    else coalesce((
      select case
        when count(*) = 0 then null
        when bool_or(s.permission = 'write') then 'write'
        else 'read'
      end
        from notes.shares s, n
       where s.tenant_id = public.current_tenant_id()
         and notes.share_matches_current_user(s)
         and (
           (s.target_type = 'folder' and s.target_id = any(n.chain))
           or (s.target_type = 'note' and s.target_id = n.id)
         )
    ),
    case
      when notes.chain_linked_to_member_project((select folder_chain from n))
        or exists (
          select 1
            from notes.note_links nl
           where nl.tenant_id = public.current_tenant_id()
             and nl.note_id = p_note_id
             and nl.entity_type = 'project'
             and nl.entity_id in (select public.my_member_project_ids())
        )
      then 'read'
    end,
    'none')
  end;
$$;
