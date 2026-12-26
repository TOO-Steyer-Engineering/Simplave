-- File: 20260908210000_chat_list_rooms_peer_name.sql
-- DROP nötig: CREATE OR REPLACE ändert RETURNS TABLE nicht.
-- peer_name und display_name müssen namentlich zurückkommen.

begin;

drop function if exists public.chat_unread_count();
drop function if exists public.chat_list_rooms();
drop function if exists public.chat_list_member_ids(uuid);

create function public.chat_list_rooms()
returns table (
  room_id uuid,
  kind text,
  title text,
  peer_name text,
  last_message_at timestamptz,
  last_author_id uuid,
  last_read_at timestamptz,
  unread boolean
)
language plpgsql
stable
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.chat_actor_has_use_any() then
    return;
  end if;

  return query
  select
    r.id as room_id,
    r.kind::text as kind,
    r.title as title,
    case
      when r.kind = 'dm' then (
        select coalesce(
          nullif(btrim(p.display_name), ''),
          nullif(btrim(p.email), ''),
          nullif(btrim(concat_ws(' ', e.first_name, e.last_name)), '')
        )
        from chat.room_members om
        left join public.profiles p on p.id = om.user_id
        left join public.hr_core_employees e on e.user_id = om.user_id
        where om.room_id = r.id
          and om.user_id <> v_uid
        limit 1
      )
      else null
    end as peer_name,
    lm.created_at as last_message_at,
    lm.author_id as last_author_id,
    rm.last_read_at as last_read_at,
    coalesce(
      lm.author_id is not null
      and lm.author_id <> v_uid
      and lm.created_at > rm.last_read_at,
      false
    ) as unread
  from chat.room_members rm
  join chat.rooms r on r.id = rm.room_id
  left join lateral (
    select m.author_id, m.created_at
    from chat.messages m
    where m.room_id = r.id
    order by m.created_at desc
    limit 1
  ) lm on true
  where rm.user_id = v_uid
  order by coalesce(lm.created_at, r.created_at) desc, r.id;
end;
$$;

create function public.chat_unread_count()
returns integer
language sql
stable
security definer
set search_path = public, chat
as $$
  select count(*)::integer
  from public.chat_list_rooms() rooms
  where rooms.unread;
$$;

create function public.chat_list_member_ids(p_room_id uuid)
returns table (user_id uuid, display_name text)
language plpgsql
stable
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.chat_actor_has_use_any() then
    return;
  end if;

  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    return;
  end if;

  return query
  select
    rm.user_id as user_id,
    coalesce(
      nullif(btrim(p.display_name), ''),
      nullif(btrim(p.email), ''),
      nullif(btrim(concat_ws(' ', e.first_name, e.last_name)), '')
    ) as display_name
  from chat.room_members rm
  left join public.profiles p on p.id = rm.user_id
  left join public.hr_core_employees e on e.user_id = rm.user_id
  where rm.room_id = p_room_id
  order by rm.user_id;
end;
$$;

revoke all on function public.chat_list_rooms() from public, anon;
revoke all on function public.chat_unread_count() from public, anon;
revoke all on function public.chat_list_member_ids(uuid) from public, anon;

grant execute on function public.chat_list_rooms() to authenticated;
grant execute on function public.chat_unread_count() to authenticated;
grant execute on function public.chat_list_member_ids(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
