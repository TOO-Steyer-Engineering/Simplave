alter table public.tenant_tasks
  add column if not exists tags text[] not null default '{}';

create index if not exists idx_tenant_tasks_tags
  on public.tenant_tasks using gin (tags);

create table if not exists public.tenant_task_file_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  task_id uuid not null references public.tenant_tasks(id) on delete cascade,
  kind text not null check (kind in ('ocis', 'project_document')),
  drive_id text,
  path text,
  item_id text,
  project_document_id uuid,
  display_name text not null,
  created_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id) on delete cascade,
  constraint tenant_task_file_links_kind_shape check (
    (kind = 'ocis' and drive_id is not null and path is not null and project_document_id is null)
    or (kind = 'project_document' and project_document_id is not null and drive_id is null and path is null)
  )
);

create unique index if not exists uq_tenant_task_file_links_ocis
  on public.tenant_task_file_links (task_id, drive_id, path)
  where kind = 'ocis';

create unique index if not exists uq_tenant_task_file_links_project_document
  on public.tenant_task_file_links (task_id, project_document_id)
  where kind = 'project_document';

create index if not exists idx_tenant_task_file_links_task
  on public.tenant_task_file_links (tenant_id, task_id);

grant select, insert, update, delete on public.tenant_task_file_links to authenticated;
alter table public.tenant_task_file_links enable row level security;

drop policy if exists tenant_task_file_links_select on public.tenant_task_file_links;
create policy tenant_task_file_links_select on public.tenant_task_file_links
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and exists (
      select 1 from public.tenant_tasks t
      where t.id = task_id and t.tenant_id = public.current_tenant_id()
    )
  );

drop policy if exists tenant_task_file_links_insert on public.tenant_task_file_links;
create policy tenant_task_file_links_insert on public.tenant_task_file_links
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and created_by = auth.uid()
    and exists (
      select 1 from public.tenant_tasks t
      where t.id = task_id
        and t.tenant_id = public.current_tenant_id()
        and (
          t.created_by = auth.uid()
          or t.assignee_user_id = auth.uid()
          or public.tasks_user_can_assign_others()
        )
    )
  );

drop policy if exists tenant_task_file_links_update on public.tenant_task_file_links;
create policy tenant_task_file_links_update on public.tenant_task_file_links
  for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and exists (
      select 1 from public.tenant_tasks t
      where t.id = task_id
        and t.tenant_id = public.current_tenant_id()
        and (
          t.created_by = auth.uid()
          or t.assignee_user_id = auth.uid()
          or public.tasks_user_can_assign_others()
        )
    )
  )
  with check (tenant_id = public.current_tenant_id());

drop policy if exists tenant_task_file_links_delete on public.tenant_task_file_links;
create policy tenant_task_file_links_delete on public.tenant_task_file_links
  for delete to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and exists (
      select 1 from public.tenant_tasks t
      where t.id = task_id
        and t.tenant_id = public.current_tenant_id()
        and (
          t.created_by = auth.uid()
          or t.assignee_user_id = auth.uid()
          or public.tasks_user_can_assign_others()
        )
    )
  );
