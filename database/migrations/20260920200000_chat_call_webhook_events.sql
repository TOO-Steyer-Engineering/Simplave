-- Chat v2: idempotenter Abschluss von 1:1-Anrufen durch LiveKit-Webhooks.

begin;

create or replace function public.chat_call_webhook_room_finished(
  p_livekit_room text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_call record;
begin
  select c.id, c.room_id, c.caller_id
  into v_call
  from chat.calls c
  where c.livekit_room = p_livekit_room
    and c.status in ('ringing', 'active')
  for update;

  if not found then
    return null;
  end if;

  update chat.calls c
  set status = 'failed',
      ended_at = now(),
      ended_reason = 'livekit_room_finished'
  where c.id = v_call.id
    and c.status in ('ringing', 'active');

  if not found then
    return null;
  end if;

  perform public.chat_call_emit_event(
    v_call.room_id,
    v_call.caller_id,
    'failed'
  );

  return v_call.id;
end;
$$;

revoke all on function public.chat_call_webhook_room_finished(text, text)
  from public, anon, authenticated;
grant execute on function public.chat_call_webhook_room_finished(text, text)
  to service_role;

notify pgrst, 'reload schema';

commit;
