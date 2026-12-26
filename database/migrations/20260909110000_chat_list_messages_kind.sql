-- File: 20260909110000_chat_list_messages_kind.sql
-- DROP nötig: CREATE OR REPLACE ändert RETURNS TABLE nicht.
-- kind für call_event-Nachrichten in chat_list_messages.

begin;

drop function if exists public.chat_list_messages(uuid, timestamptz);

create function public.chat_list_messages(
  p_room_id uuid,
  p_after timestamptz default null
)
returns table (
  id uuid,
  author_id uuid,
  author_name text,
  body text,
  created_at timestamptz,
  seen boolean,
  kind text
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

  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    return;
  end if;

  return query
  select
    m.id,
    m.author_id,
    coalesce(nullif(btrim(p.display_name), ''), coalesce(p.email, '')),
    m.body,
    m.created_at,
    not exists (
      select 1
      from chat.room_members om
      where om.room_id = m.room_id
        and om.user_id <> m.author_id
        and om.last_read_at < m.created_at
    ),
    coalesce(m.kind, 'text')
  from chat.messages m
  left join public.profiles p on p.id = m.author_id
  where m.room_id = p_room_id
    and (p_after is null or m.created_at > p_after)
  order by m.created_at asc, m.id asc;
end;
$$;

revoke all on function public.chat_list_messages(uuid, timestamptz) from public, anon;
grant execute on function public.chat_list_messages(uuid, timestamptz) to authenticated;

notify pgrst, 'reload schema';

commit;
