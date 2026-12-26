-- Work-collection favorites (user-scoped, tenant-scoped), mirror of project_favorites.
-- File: 20260911120001_work_collection_favorites.sql (vorher 20260911120000, Nummer kollidierte mit global_search_documents_v2)
-- Idempotent.

begin;

create table if not exists public.work_collection_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  collection_id uuid not null references public.work_collections(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, collection_id, tenant_id)
);

create index if not exists idx_work_collection_favorites_user_tenant
  on public.work_collection_favorites (user_id, tenant_id);

create index if not exists idx_work_collection_favorites_tenant_collection
  on public.work_collection_favorites (tenant_id, collection_id);

grant select, insert, delete on public.work_collection_favorites to authenticated;

alter table public.work_collection_favorites enable row level security;

drop policy if exists work_collection_favorites_select on public.work_collection_favorites;
create policy work_collection_favorites_select on public.work_collection_favorites
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and user_id = auth.uid());

drop policy if exists work_collection_favorites_insert on public.work_collection_favorites;
create policy work_collection_favorites_insert on public.work_collection_favorites
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and user_id = auth.uid());

drop policy if exists work_collection_favorites_delete on public.work_collection_favorites;
create policy work_collection_favorites_delete on public.work_collection_favorites
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and user_id = auth.uid());

commit;
