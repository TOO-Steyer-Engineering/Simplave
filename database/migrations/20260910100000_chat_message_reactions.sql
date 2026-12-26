-- File: 20260910100000_chat_message_reactions.sql
-- Message reactions (toggle) + reactions jsonb in chat_list_messages.

begin;

create table if not exists chat.message_reactions (
  message_id uuid not null references chat.messages(id) on delete cascade,
  user_id uuid not null,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji),
  constraint chat_message_reactions_emoji_check
    check (emoji in ('👍', '❤️', '🔥', '👀'))
);

alter table chat.message_reactions enable row level security;

revoke all on table chat.message_reactions from public, anon, authenticated;

create or replace function public.chat_toggle_reaction(
  p_message_id uuid,
  p_emoji text
)
returns boolean
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
  v_exists boolean;
begin
  if v_uid is null or not public.chat_actor_has_use_any() then
    raise exception 'forbidden';
  end if;

  if p_emoji is null or p_emoji not in ('👍', '❤️', '🔥', '👀') then
    raise exception 'invalid_emoji';
  end if;

  select m.room_id into v_room_id
  from chat.messages m
  where m.id = p_message_id;

  if v_room_id is null then
    raise exception 'not_found';
  end if;

  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = v_room_id and rm.user_id = v_uid
  ) then
    raise exception 'forbidden';
  end if;

  select exists (
    select 1
    from chat.message_reactions r
    where r.message_id = p_message_id
      and r.user_id = v_uid
      and r.emoji = p_emoji
  ) into v_exists;

  if v_exists then
    delete from chat.message_reactions
    where message_id = p_message_id
      and user_id = v_uid
      and emoji = p_emoji;
    return false;
  end if;

  insert into chat.message_reactions (message_id, user_id, emoji)
  values (p_message_id, v_uid, p_emoji);
  return true;
end;
$$;

revoke all on function public.chat_toggle_reaction(uuid, text) from public, anon;
grant execute on function public.chat_toggle_reaction(uuid, text) to authenticated;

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
  kind text,
  reactions jsonb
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
    coalesce(m.kind, 'text'),
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'emoji', agg.emoji,
          'count', agg.cnt,
          'mine', agg.mine
        )
        order by agg.emoji
      )
      from (
        select
          r.emoji,
          count(*)::int as cnt,
          bool_or(r.user_id = v_uid) as mine
        from chat.message_reactions r
        where r.message_id = m.id
        group by r.emoji
      ) agg
    ), '[]'::jsonb)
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
