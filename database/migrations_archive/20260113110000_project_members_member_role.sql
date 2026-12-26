begin;

alter table public.project_members
  add column if not exists member_role text not null default 'worker';

-- Ensure check constraint exists (idempotent)
alter table public.project_members
  drop constraint if exists project_members_member_role_check;

-- Keep compatibility with existing code that checks for 'project_lead' and 'site_manager'
alter table public.project_members
  add constraint project_members_member_role_check
  check (member_role in ('worker','project_lead','site_manager','tpl','pl','bl'));

create index if not exists project_members_tenant_project_role_idx
  on public.project_members (tenant_id, project_id, member_role);

commit;
