-- Erweitert erlaubte Chat-Reaktionen um WhatsApp-ähnliche Schnellwahl-Emojis.

begin;

alter table chat.message_reactions
  drop constraint if exists chat_message_reactions_emoji_check;

alter table chat.message_reactions
  add constraint chat_message_reactions_emoji_check
  check (emoji in ('👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '👀'));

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

  if p_emoji is null or p_emoji not in ('👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '👀') then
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

commit;
