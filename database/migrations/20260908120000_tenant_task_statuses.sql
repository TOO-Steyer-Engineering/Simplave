-- Mandantenweiter Aufgaben-Statuskatalog: Tabelle, Seed, FK, Delete-RPC
-- File: 20260908120000_tenant_task_statuses.sql
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Tabelle
-- ─────────────────────────────────────────────────────

create table if not exists public.tenant_task_statuses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  status_key text not null
    check (status_key ~ '^[a-z][a-z0-9_]{0,39}$'),
  label text not null
    check (char_length(label) between 1 and 80),
  sort_order int not null default 0,
  kind text not null check (kind in ('active', 'done', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, status_key)
);

create unique index if not exists tenant_task_statuses_one_done
  on public.tenant_task_statuses (tenant_id)
  where kind = 'done';

create unique index if not exists tenant_task_statuses_one_cancelled
  on public.tenant_task_statuses (tenant_id)
  where kind = 'cancelled';

create index if not exists tenant_task_statuses_tenant_sort
  on public.tenant_task_statuses (tenant_id, sort_order);

drop trigger if exists set_updated_at_tenant_task_statuses on public.tenant_task_statuses;
create trigger set_updated_at_tenant_task_statuses
before update on public.tenant_task_statuses
for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- 2) Seed-Funktion
-- ─────────────────────────────────────────────────────

create or replace function public.seed_tenant_task_statuses_for_tenant(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.tenant_task_statuses
    where tenant_id = p_tenant_id
    limit 1
  ) then
    return;
  end if;

  insert into public.tenant_task_statuses
    (tenant_id, status_key, label, sort_order, kind)
  values
    (p_tenant_id, 'open', 'Offen', 10, 'active'),
    (p_tenant_id, 'in_progress', 'In Bearbeitung', 20, 'active'),
    (p_tenant_id, 'question', 'Rückfrage', 30, 'active'),
    (p_tenant_id, 'waiting', 'Wartet auf Antwort', 40, 'active'),
    (p_tenant_id, 'deferred', 'Zurückgestellt', 50, 'active'),
    (p_tenant_id, 'done', 'Erledigt', 60, 'done'),
    (p_tenant_id, 'cancelled', 'Storniert', 70, 'cancelled');
end;
$$;

grant execute on function public.seed_tenant_task_statuses_for_tenant(uuid) to authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Bestehende Mandanten seeden
-- ─────────────────────────────────────────────────────

do $$
declare
  r record;
begin
  for r in select id from public.tenants
  loop
    perform public.seed_tenant_task_statuses_for_tenant(r.id);
  end loop;
end;
$$;

-- ─────────────────────────────────────────────────────
-- 4) FK tenant_tasks.status → Katalog
-- ─────────────────────────────────────────────────────

alter table public.tenant_tasks
  drop constraint if exists tenant_tasks_status_check;

alter table public.tenant_tasks
  drop constraint if exists tenant_tasks_status_catalog_fkey;

alter table public.tenant_tasks
  add constraint tenant_tasks_status_catalog_fkey
  foreign key (tenant_id, status)
  references public.tenant_task_statuses (tenant_id, status_key)
  on delete restrict;

-- ─────────────────────────────────────────────────────
-- 5) Trigger für neue Mandanten
-- ─────────────────────────────────────────────────────

create or replace function public.tenants_after_insert_seed_task_statuses()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_tenant_task_statuses_for_tenant(new.id);
  return new;
end;
$$;

drop trigger if exists tenants_after_insert_seed_task_statuses on public.tenants;
create trigger tenants_after_insert_seed_task_statuses
after insert on public.tenants
for each row execute function public.tenants_after_insert_seed_task_statuses();

-- ─────────────────────────────────────────────────────
-- 6) GRANTs + RLS
-- ─────────────────────────────────────────────────────

grant select, insert, update, delete on public.tenant_task_statuses to authenticated;

alter table public.tenant_task_statuses enable row level security;

drop policy if exists tenant_task_statuses_select on public.tenant_task_statuses;
create policy tenant_task_statuses_select on public.tenant_task_statuses
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

drop policy if exists tenant_task_statuses_insert on public.tenant_task_statuses;
create policy tenant_task_statuses_insert on public.tenant_task_statuses
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_tenant_role(ARRAY['admin', 'IT/Admin', 'office']::text[])
  );

drop policy if exists tenant_task_statuses_update on public.tenant_task_statuses;
create policy tenant_task_statuses_update on public.tenant_task_statuses
  for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_tenant_role(ARRAY['admin', 'IT/Admin', 'office']::text[])
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_tenant_role(ARRAY['admin', 'IT/Admin', 'office']::text[])
  );

drop policy if exists tenant_task_statuses_delete on public.tenant_task_statuses;
create policy tenant_task_statuses_delete on public.tenant_task_statuses
  for delete to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_tenant_role(ARRAY['admin', 'IT/Admin', 'office']::text[])
  );

-- ─────────────────────────────────────────────────────
-- 7) Delete-RPC (Retarget + Katalogzeile löschen)
-- ─────────────────────────────────────────────────────

create or replace function public.delete_tenant_task_status(
  p_source_key text,
  p_target_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_source_kind text;
  v_target_exists boolean;
  v_remaining_active int;
begin
  if not public.has_tenant_role(ARRAY['admin', 'IT/Admin', 'office']::text[]) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select kind
    into v_source_kind
  from public.tenant_task_statuses
  where tenant_id = v_tenant_id
    and status_key = p_source_key;

  if v_source_kind is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_source_kind <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'system');
  end if;

  if p_source_key = p_target_key then
    return jsonb_build_object('ok', false, 'error', 'same_target');
  end if;

  select exists (
    select 1
    from public.tenant_task_statuses
    where tenant_id = v_tenant_id
      and status_key = p_target_key
  )
  into v_target_exists;

  if not v_target_exists then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  select count(*)::int
    into v_remaining_active
  from public.tenant_task_statuses
  where tenant_id = v_tenant_id
    and kind = 'active'
    and status_key <> p_source_key;

  if v_remaining_active = 0 then
    return jsonb_build_object('ok', false, 'error', 'last_active');
  end if;

  update public.tenant_tasks
  set status = p_target_key
  where tenant_id = v_tenant_id
    and status = p_source_key;

  delete from public.tenant_task_statuses
  where tenant_id = v_tenant_id
    and status_key = p_source_key;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.delete_tenant_task_status(text, text) to authenticated;

commit;
