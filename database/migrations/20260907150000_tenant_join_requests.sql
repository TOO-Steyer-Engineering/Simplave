-- File: 20260907150000_tenant_join_requests.sql
-- Beitrittsanfragen zwischen Mandanten derselben Installation.
-- Idempotent.

begin;

create table if not exists public.tenant_join_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_role_id uuid references public.roles(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create unique index if not exists tenant_join_requests_one_pending
  on public.tenant_join_requests (tenant_id, requester_id)
  where status = 'pending';

alter table public.tenant_join_requests enable row level security;
revoke all on table public.tenant_join_requests from public, anon, authenticated;

create or replace function public.actor_can_list_install_tenants()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid()
        and lower(btrim(r.name)) in ('admin', 'it/admin', 'it_admin', 'administrator')
    )
    or exists (
      select 1
      from public.user_roles ur
      join public.role_permissions rp on rp.role_id = ur.role_id
      join public.permissions p on p.id = rp.permission_id
      where ur.user_id = auth.uid()
        and p.key = 'settings.manage'
    )
  ), false);
$$;

create or replace function public.is_tenant_join_admin(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid()
        and ur.tenant_id = p_tenant_id
        and lower(btrim(r.name)) in ('admin', 'it/admin', 'it_admin', 'administrator')
    )
  ), false);
$$;

revoke all on function public.actor_can_list_install_tenants() from public, anon, authenticated;
revoke all on function public.is_tenant_join_admin(uuid) from public, anon, authenticated;

create or replace function public.list_install_tenants_for_join()
returns table (
  tenant_id uuid,
  tenant_name text,
  is_member boolean,
  has_pending_request boolean,
  pending_request_id uuid
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  if not public.actor_can_list_install_tenants() then
    return;
  end if;
  return query
  select
    t.id,
    t.name,
    exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid() and ur.tenant_id = t.id
    ),
    exists (
      select 1 from public.tenant_join_requests r
      where r.requester_id = auth.uid()
        and r.tenant_id = t.id
        and r.status = 'pending'
    ),
    (
      select r.id from public.tenant_join_requests r
      where r.requester_id = auth.uid()
        and r.tenant_id = t.id
        and r.status = 'pending'
      limit 1
    )
  from public.tenants t
  order by t.name;
end;
$$;

create or replace function public.request_tenant_join(p_tenant_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_tenant_id is null then
    raise exception 'request_not_found';
  end if;
  if not public.actor_can_list_install_tenants() then
    raise exception 'join_request_forbidden';
  end if;
  if exists (
    select 1 from public.user_roles ur
    where ur.user_id = v_uid and ur.tenant_id = p_tenant_id
  ) then
    raise exception 'already_member';
  end if;
  if exists (
    select 1 from public.tenant_join_requests r
    where r.requester_id = v_uid
      and r.tenant_id = p_tenant_id
      and r.status = 'pending'
  ) then
    raise exception 'already_pending';
  end if;
  insert into public.tenant_join_requests (tenant_id, requester_id, status)
  values (p_tenant_id, v_uid, 'pending')
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.cancel_tenant_join_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.tenant_join_requests%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_req
  from public.tenant_join_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'request_not_found';
  end if;
  if v_req.requester_id <> v_uid then
    raise exception 'not_requester';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'already_decided';
  end if;
  update public.tenant_join_requests
     set status = 'cancelled',
         decided_by = v_uid,
         decided_at = now()
   where id = p_request_id;
  return p_request_id;
end;
$$;

create or replace function public.list_pending_tenant_join_requests()
returns table (
  request_id uuid,
  requester_id uuid,
  requester_email text,
  requester_display_name text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant uuid := public.current_tenant_id();
begin
  if auth.uid() is null or v_tenant is null then
    return;
  end if;
  if not public.is_tenant_join_admin(v_tenant) then
    return;
  end if;
  return query
  select
    r.id,
    r.requester_id,
    coalesce(p.email, ''),
    coalesce(nullif(btrim(p.display_name), ''), coalesce(p.email, '')),
    r.created_at
  from public.tenant_join_requests r
  join public.profiles p on p.id = r.requester_id
  where r.tenant_id = v_tenant
    and r.status = 'pending'
  order by r.created_at asc;
end;
$$;

create or replace function public.accept_tenant_join_request(
  p_request_id uuid,
  p_role_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid := public.current_tenant_id();
  v_req public.tenant_join_requests%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_req
  from public.tenant_join_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'request_not_found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'already_decided';
  end if;
  if v_tenant is null or v_req.tenant_id <> v_tenant then
    raise exception 'not_target_admin';
  end if;
  if not public.is_tenant_join_admin(v_req.tenant_id) then
    raise exception 'not_target_admin';
  end if;
  if not exists (
    select 1 from public.roles
    where id = p_role_id and tenant_id = v_req.tenant_id
  ) then
    raise exception 'role_not_found';
  end if;
  if exists (
    select 1 from public.user_roles ur
    where ur.tenant_id = v_req.tenant_id
      and ur.user_id = v_req.requester_id
  ) then
    raise exception 'already_decided';
  end if;
  insert into public.user_roles (tenant_id, user_id, role_id)
  values (v_req.tenant_id, v_req.requester_id, p_role_id);
  update public.tenant_join_requests
     set status = 'accepted',
         decided_by = v_uid,
         decided_role_id = p_role_id,
         decided_at = now()
   where id = p_request_id;
  return p_request_id;
end;
$$;

create or replace function public.reject_tenant_join_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tenant uuid := public.current_tenant_id();
  v_req public.tenant_join_requests%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_req
  from public.tenant_join_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'request_not_found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'already_decided';
  end if;
  if v_tenant is null or v_req.tenant_id <> v_tenant then
    raise exception 'not_target_admin';
  end if;
  if not public.is_tenant_join_admin(v_req.tenant_id) then
    raise exception 'not_target_admin';
  end if;
  update public.tenant_join_requests
     set status = 'rejected',
         decided_by = v_uid,
         decided_at = now()
   where id = p_request_id;
  return p_request_id;
end;
$$;

grant execute on function public.list_install_tenants_for_join() to authenticated;
grant execute on function public.request_tenant_join(uuid) to authenticated;
grant execute on function public.cancel_tenant_join_request(uuid) to authenticated;
grant execute on function public.list_pending_tenant_join_requests() to authenticated;
grant execute on function public.accept_tenant_join_request(uuid, uuid) to authenticated;
grant execute on function public.reject_tenant_join_request(uuid) to authenticated;

commit;
