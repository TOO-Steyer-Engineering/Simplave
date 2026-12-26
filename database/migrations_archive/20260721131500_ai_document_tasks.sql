-- KI Document Tasks — mehrstufige Chat-Tasks fuer Verkaufsdokumente
-- Human-in-the-Loop: Sammeln per Rückfragen, Erstellung nur nach Bestätigung.
-- Version 20260721131500 (20260721130000 war bereits durch setup_wizard_progress belegt).

begin;

create table if not exists public.ai_tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  chat_session_id text,
  task_type text not null
    check (task_type in ('offer', 'order', 'invoice', 'credit_note')),
  status text not null default 'collecting'
    check (status in ('collecting', 'confirming', 'creating', 'completed', 'cancelled', 'failed')),
  slots jsonb not null default '{}'::jsonb,
  resolved_entities jsonb not null default '{}'::jsonb,
  parent_task_id uuid references public.ai_tasks(id) on delete set null,
  result_entity_type text,
  result_entity_id uuid,
  turn_count int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_tasks_tenant_status_idx
  on public.ai_tasks (tenant_id, status);
create index if not exists ai_tasks_tenant_chat_session_idx
  on public.ai_tasks (tenant_id, chat_session_id)
  where chat_session_id is not null;
create index if not exists ai_tasks_parent_task_idx
  on public.ai_tasks (parent_task_id)
  where parent_task_id is not null;

drop trigger if exists set_updated_at_ai_tasks on public.ai_tasks;
create trigger set_updated_at_ai_tasks
before update on public.ai_tasks
for each row execute function public.set_updated_at();

alter table public.ai_tasks enable row level security;

drop policy if exists ai_tasks_select on public.ai_tasks;
create policy ai_tasks_select on public.ai_tasks
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  );

drop policy if exists ai_tasks_insert on public.ai_tasks;
create policy ai_tasks_insert on public.ai_tasks
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
    and created_by = auth.uid()
  );

drop policy if exists ai_tasks_update on public.ai_tasks;
create policy ai_tasks_update on public.ai_tasks
  for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  );

drop policy if exists ai_tasks_delete on public.ai_tasks;
create policy ai_tasks_delete on public.ai_tasks
  for delete to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_permission('ai.assist')
  );

-- Erweiterung ai_drafts scope fuer Audit optional
alter table public.ai_drafts drop constraint if exists ai_drafts_scope_check;
alter table public.ai_drafts add constraint ai_drafts_scope_check
  check (scope in ('dunning', 'project_risk', 'document_task'));

-- Demo-Mandant: KI-Assistent fuer lokale Entwicklung freischalten
update public.tenant_settings ts
   set ai_assist_mode = 'draft'
  from public.tenants t
 where ts.tenant_id = t.id
   and t.name = 'Nordbau Demo'
   and ts.ai_assist_mode = 'forbidden';

commit;
