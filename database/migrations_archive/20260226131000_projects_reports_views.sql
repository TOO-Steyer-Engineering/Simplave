-- Projects: Reports View (last status per project)
-- File: 20260226131000_projects_reports_views.sql

begin;

create or replace view public.project_last_status as
select
  p.id as project_id,
  p.tenant_id,
  p.name as project_name,
  p.code as project_code,
  p.status as project_state,
  su.reported_at as last_reported_at,
  su.status as last_status,
  su.note as last_note
from public.projects p
left join lateral (
  select reported_at, status, note
  from public.project_status_updates
  where project_id = p.id
  order by reported_at desc, created_at desc
  limit 1
) su on true;

commit;
