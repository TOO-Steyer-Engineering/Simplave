-- File: 20260911140000_chat_leave_room.sql
-- Self-leave for internal chat (DM + group) + rejoin on ensure_dm after leave.
-- Idempotent.

begin;

create or replace function public.chat_leave_room(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if not exists (select 1 from chat.rooms r where r.id = p_room_id) then
    raise exception 'room_not_found';
  end if;
  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    raise exception 'not_member';
  end if;

  select r.kind into v_kind
  from chat.rooms r
  where r.id = p_room_id;

  select count(*) into v_count
  from chat.room_members rm
  where rm.room_id = p_room_id;

  if v_kind = 'group' and v_count <= 1 then
    raise exception 'last_member';
  end if;

  delete from chat.room_members rm
  where rm.room_id = p_room_id and rm.user_id = v_uid;

  return p_room_id;
end;
$$;

create or replace function public.chat_ensure_dm(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_lo uuid;
  v_hi uuid;
  v_room_id uuid;
  v_home uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if p_other_user_id is null or p_other_user_id = v_uid then
    raise exception 'self_dm';
  end if;
  if not public.chat_is_candidate(p_other_user_id, null) then
    raise exception 'candidate_forbidden';
  end if;

  if v_uid < p_other_user_id then
    v_lo := v_uid;
    v_hi := p_other_user_id;
  else
    v_lo := p_other_user_id;
    v_hi := v_uid;
  end if;

  select dp.room_id into v_room_id
  from chat.dm_pairs dp
  where dp.user_lo = v_lo and dp.user_hi = v_hi;

  if v_room_id is not null then
    insert into chat.room_members (room_id, user_id)
    values (v_room_id, v_uid)
    on conflict do nothing;
    return v_room_id;
  end if;

  v_home := public.current_tenant_id();
  if v_home is null or not public.chat_user_has_use(v_uid, v_home)
     or not public.chat_user_has_use(p_other_user_id, v_home) then
    v_home := public.chat_first_shared_use_tenant(v_uid, p_other_user_id);
  end if;

  if v_home is null then
    raise exception 'candidate_forbidden';
  end if;

  insert into chat.rooms (kind, title, home_tenant_id, created_by)
  values ('dm', null, v_home, v_uid)
  returning id into v_room_id;

  insert into chat.room_tenants (room_id, tenant_id)
  values (v_room_id, v_home);

  insert into chat.room_members (room_id, user_id)
  values (v_room_id, v_uid), (v_room_id, p_other_user_id);

  insert into chat.dm_pairs (user_lo, user_hi, room_id)
  values (v_lo, v_hi, v_room_id);

  perform public.chat_expand_room_tenants(v_room_id);

  return v_room_id;
end;
$$;

grant execute on function public.chat_leave_room(uuid) to authenticated;

commit;
