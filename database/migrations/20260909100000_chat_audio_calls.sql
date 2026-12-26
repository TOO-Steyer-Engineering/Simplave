-- File: 20260909100000_chat_audio_calls.sql
-- Chat v2: 1:1-Audioanrufe (chat.calls), messages.kind, Call-RPCs.
-- Idempotent.

begin;

-- messages.kind: kind text not null default 'text' (applied idempotently below)
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'chat'
      and table_name = 'messages'
      and column_name = 'kind'
  ) then
    alter table chat.messages add column kind text;
    update chat.messages set kind = 'text' where kind is null;
    alter table chat.messages alter column kind set default 'text';
    alter table chat.messages alter column kind set not null;
  end if;
end;
$$;

alter table chat.messages drop constraint if exists chat_messages_kind_check;
alter table chat.messages add constraint chat_messages_kind_check
  check (kind in ('text', 'call_event'));

create table if not exists chat.calls (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references chat.rooms(id) on delete cascade,
  caller_id uuid not null,
  callee_id uuid not null,
  livekit_room text not null,
  status text not null check (status in ('ringing', 'active', 'ended', 'missed', 'rejected', 'failed')),
  started_at timestamptz,
  ended_at timestamptz,
  ended_reason text,
  created_at timestamptz not null default now(),
  check (caller_id <> callee_id)
);

create unique index if not exists chat_calls_one_busy_per_user
  on chat.calls (caller_id)
  where status in ('ringing', 'active');

create unique index if not exists chat_calls_one_busy_per_callee
  on chat.calls (callee_id)
  where status in ('ringing', 'active');

alter table chat.calls enable row level security;
revoke all on table chat.calls from public, anon, authenticated;

create or replace function public.chat_call_display_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    nullif(btrim(p.display_name), ''),
    nullif(btrim(p.email), ''),
    nullif(btrim(concat_ws(' ', e.first_name, e.last_name)), '')
  )
  from (select p_user_id as uid) u
  left join public.profiles p on p.id = u.uid
  left join public.hr_core_employees e on e.user_id = u.uid;
$$;

revoke all on function public.chat_call_display_name(uuid) from public, anon, authenticated;

create or replace function public.chat_call_emit_event(
  p_room_id uuid,
  p_author_id uuid,
  p_body text
)
returns void
language plpgsql
security definer
set search_path = public, chat
as $$
begin
  insert into chat.messages (room_id, author_id, body, kind)
  values (p_room_id, p_author_id, p_body, 'call_event');
end;
$$;

revoke all on function public.chat_call_emit_event(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.chat_call_start(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_callee uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;
  if not exists (
    select 1 from chat.rooms r
    where r.id = p_room_id and r.kind = 'dm'
  ) then
    raise exception 'not_dm';
  end if;
  if not exists (
    select 1 from chat.room_members rm
    where rm.room_id = p_room_id and rm.user_id = v_uid
  ) then
    raise exception 'not_member';
  end if;

  select rm.user_id into v_callee
  from chat.room_members rm
  where rm.room_id = p_room_id
    and rm.user_id <> v_uid
  limit 1;

  if v_callee is null then
    raise exception 'not_member';
  end if;

  if exists (
    select 1
    from chat.calls c
    where c.status in ('ringing', 'active')
      and (
        c.caller_id in (v_uid, v_callee)
        or c.callee_id in (v_uid, v_callee)
      )
  ) then
    raise exception 'busy';
  end if;

  v_id := gen_random_uuid();

  insert into chat.calls (
    id,
    room_id,
    caller_id,
    callee_id,
    livekit_room,
    status
  )
  values (
    v_id,
    p_room_id,
    v_uid,
    v_callee,
    'easyerp-call-' || v_id::text,
    'ringing'
  );

  return v_id;
end;
$$;

create or replace function public.chat_call_accept(p_call_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_call chat.calls%rowtype;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;

  select * into v_call
  from chat.calls c
  where c.id = p_call_id;

  if v_call.id is null then
    raise exception 'call_not_found';
  end if;
  if v_call.callee_id <> v_uid then
    raise exception 'not_callee';
  end if;

  update chat.calls c
  set status = 'active',
      started_at = now()
  where c.id = p_call_id
    and c.status = 'ringing';

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'not_ringing';
  end if;

  return p_call_id;
end;
$$;

create or replace function public.chat_call_reject(p_call_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_call chat.calls%rowtype;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;

  select * into v_call
  from chat.calls c
  where c.id = p_call_id;

  if v_call.id is null then
    raise exception 'call_not_found';
  end if;
  if v_call.callee_id <> v_uid then
    raise exception 'not_callee';
  end if;

  update chat.calls c
  set status = 'rejected',
      ended_at = now(),
      ended_reason = 'reject'
  where c.id = p_call_id
    and c.status = 'ringing';

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'not_ringing';
  end if;

  perform public.chat_call_emit_event(v_call.room_id, v_uid, 'rejected');

  return p_call_id;
end;
$$;

create or replace function public.chat_call_hangup(p_call_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_call chat.calls%rowtype;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;

  select * into v_call
  from chat.calls c
  where c.id = p_call_id;

  if v_call.id is null then
    raise exception 'call_not_found';
  end if;
  if v_call.caller_id <> v_uid and v_call.callee_id <> v_uid then
    raise exception 'not_participant';
  end if;

  update chat.calls c
  set status = 'ended',
      ended_at = now(),
      ended_reason = 'hangup'
  where c.id = p_call_id
    and c.status in ('ringing', 'active');

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'not_active';
  end if;

  perform public.chat_call_emit_event(v_call.room_id, v_uid, 'ended');

  return p_call_id;
end;
$$;

create or replace function public.chat_call_fail(p_call_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_call chat.calls%rowtype;
  v_reason text;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_use_any() then
    raise exception 'chat_forbidden';
  end if;

  select * into v_call
  from chat.calls c
  where c.id = p_call_id;

  if v_call.id is null then
    raise exception 'call_not_found';
  end if;
  if v_call.caller_id <> v_uid and v_call.callee_id <> v_uid then
    raise exception 'not_participant';
  end if;

  v_reason := btrim(coalesce(p_reason, ''));
  if v_reason = '' then
    v_reason := 'livekit';
  end if;

  update chat.calls c
  set status = 'failed',
      ended_at = now(),
      ended_reason = v_reason
  where c.id = p_call_id
    and c.status in ('ringing', 'active');

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'not_active';
  end if;

  perform public.chat_call_emit_event(v_call.room_id, v_uid, 'failed');

  return p_call_id;
end;
$$;

create or replace function public.chat_call_expire_ringing()
returns integer
language plpgsql
security definer
set search_path = public, chat
as $$
declare
  v_call record;
  v_count integer := 0;
  v_rows integer;
begin
  for v_call in
    select c.id, c.room_id, c.caller_id
    from chat.calls c
    where c.status = 'ringing'
      and c.created_at < now() - interval '30 seconds'
  loop
    update chat.calls c
    set status = 'missed',
        ended_at = now(),
        ended_reason = 'timeout'
    where c.id = v_call.id
      and c.status = 'ringing';

    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      perform public.chat_call_emit_event(v_call.room_id, v_call.caller_id, 'missed');
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;

create or replace function public.chat_call_incoming()
returns table (
  id uuid,
  room_id uuid,
  caller_id uuid,
  callee_id uuid,
  livekit_room text,
  status text,
  started_at timestamptz,
  ended_at timestamptz,
  ended_reason text,
  created_at timestamptz,
  caller_name text,
  callee_name text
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
    c.id,
    c.room_id,
    c.caller_id,
    c.callee_id,
    c.livekit_room,
    c.status,
    c.started_at,
    c.ended_at,
    c.ended_reason,
    c.created_at,
    public.chat_call_display_name(c.caller_id) as caller_name,
    public.chat_call_display_name(c.callee_id) as callee_name
  from chat.calls c
  where c.callee_id = v_uid
    and c.status = 'ringing'
  order by c.created_at asc, c.id asc;
end;
$$;

create or replace function public.chat_call_get(p_call_id uuid)
returns table (
  id uuid,
  room_id uuid,
  caller_id uuid,
  callee_id uuid,
  livekit_room text,
  status text,
  started_at timestamptz,
  ended_at timestamptz,
  ended_reason text,
  created_at timestamptz,
  caller_name text,
  callee_name text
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
    c.id,
    c.room_id,
    c.caller_id,
    c.callee_id,
    c.livekit_room,
    c.status,
    c.started_at,
    c.ended_at,
    c.ended_reason,
    c.created_at,
    public.chat_call_display_name(c.caller_id) as caller_name,
    public.chat_call_display_name(c.callee_id) as callee_name
  from chat.calls c
  where c.id = p_call_id
    and (c.caller_id = v_uid or c.callee_id = v_uid);
end;
$$;

revoke all on function public.chat_call_start(uuid) from public, anon;
revoke all on function public.chat_call_accept(uuid) from public, anon;
revoke all on function public.chat_call_reject(uuid) from public, anon;
revoke all on function public.chat_call_hangup(uuid) from public, anon;
revoke all on function public.chat_call_fail(uuid, text) from public, anon;
revoke all on function public.chat_call_expire_ringing() from public, anon;
revoke all on function public.chat_call_incoming() from public, anon;
revoke all on function public.chat_call_get(uuid) from public, anon;

grant execute on function public.chat_call_start(uuid) to authenticated;
grant execute on function public.chat_call_accept(uuid) to authenticated;
grant execute on function public.chat_call_reject(uuid) to authenticated;
grant execute on function public.chat_call_hangup(uuid) to authenticated;
grant execute on function public.chat_call_fail(uuid, text) to authenticated;
grant execute on function public.chat_call_expire_ringing() to authenticated;
grant execute on function public.chat_call_incoming() to authenticated;
grant execute on function public.chat_call_get(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
