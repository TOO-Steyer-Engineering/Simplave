-- Chat v3: gruppenfaehige Audio-/Videoanrufe mit Teilnehmerzeilen.
-- Die Migration ist wiederholbar und migriert das 1:1-Modell atomar.

begin;

alter table chat.calls
  add column if not exists initiated_by uuid,
  add column if not exists media_mode text;

update chat.calls
set media_mode = 'audio'
where media_mode is null;

create table if not exists chat.call_participants (
  call_id uuid not null references chat.calls(id) on delete cascade,
  user_id uuid not null,
  state text not null
    check (state in ('invited', 'joined', 'declined', 'left', 'missed')),
  invited_at timestamptz not null default now(),
  joined_at timestamptz,
  left_at timestamptz,
  last_seen_at timestamptz,
  primary key (call_id, user_id)
);

create table if not exists chat.livekit_removal_queue (
  livekit_room text not null,
  user_id uuid not null,
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  last_error_code text,
  primary key (livekit_room, user_id)
);

-- Legacy-Spalten werden nur innerhalb dieses Blocks gelesen. Dadurch bleibt
-- ein erneuter Lauf auch nach ihrem spaeteren Entfernen gueltig.
do $migration$
declare
  v_has_caller boolean;
  v_has_callee boolean;
  v_incomplete boolean;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'chat'
      and table_name = 'calls'
      and column_name = 'caller_id'
  ) into v_has_caller;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'chat'
      and table_name = 'calls'
      and column_name = 'callee_id'
  ) into v_has_callee;

  if v_has_caller <> v_has_callee then
    raise exception 'chat_call_legacy_columns_inconsistent';
  end if;

  if v_has_caller and v_has_callee then
    execute $sql$
      update chat.calls
      set initiated_by = caller_id,
          media_mode = 'audio'
      where initiated_by is null
         or media_mode is null
    $sql$;

    execute $sql$
      insert into chat.call_participants (
        call_id,
        user_id,
        state,
        invited_at,
        joined_at,
        left_at,
        last_seen_at
      )
      select
        c.id,
        legacy.user_id,
        case
          when c.status = 'ringing' and legacy.is_caller then 'joined'
          when c.status = 'ringing' then 'invited'
          when c.status = 'active' then 'joined'
          when c.status = 'rejected' and legacy.is_caller then 'left'
          when c.status = 'rejected' then 'declined'
          when c.status = 'missed' and legacy.is_caller then 'left'
          when c.status = 'missed' then 'missed'
          when c.status in ('ended', 'failed') then 'left'
          else 'left'
        end,
        c.created_at,
        case
          when legacy.is_caller then c.created_at
          when c.status = 'active' then coalesce(c.started_at, c.created_at)
          when c.status in ('ended', 'failed')
            and c.started_at is not null then c.started_at
          else null
        end,
        case
          when c.status in ('rejected', 'missed', 'ended', 'failed')
            then coalesce(c.ended_at, c.started_at, c.created_at)
          else null
        end,
        case
          when c.status = 'ringing' and legacy.is_caller then c.created_at
          when c.status = 'active' then coalesce(c.started_at, c.created_at)
          when legacy.is_caller
            and c.status in ('rejected', 'missed', 'ended', 'failed')
            then coalesce(c.ended_at, c.started_at, c.created_at)
          when not legacy.is_caller
            and c.status in ('ended', 'failed')
            and c.started_at is not null
            then coalesce(c.ended_at, c.started_at)
          else null
        end
      from chat.calls c
      cross join lateral (
        values
          (c.caller_id, true),
          (c.callee_id, false)
      ) as legacy(user_id, is_caller)
      on conflict (call_id, user_id) do nothing
    $sql$;

    execute $sql$
      select exists (
        select 1
        from chat.calls c
        left join lateral (
          select
            count(*) as participant_count,
            count(*) filter (where cp.user_id = c.caller_id) as caller_count,
            count(*) filter (where cp.user_id = c.callee_id) as callee_count,
            count(*) filter (
              where cp.user_id = c.caller_id
                and cp.state = case
                  when c.status in ('ringing', 'active') then 'joined'
                  else 'left'
                end
            ) as expected_caller_state_count,
            count(*) filter (
              where cp.user_id = c.callee_id
                and cp.state = case
                  when c.status = 'ringing' then 'invited'
                  when c.status = 'active' then 'joined'
                  when c.status = 'rejected' then 'declined'
                  when c.status = 'missed' then 'missed'
                  else 'left'
                end
            ) as expected_callee_state_count
          from chat.call_participants cp
          where cp.call_id = c.id
        ) checked on true
        where c.initiated_by is distinct from c.caller_id
           or c.media_mode is distinct from 'audio'
           or checked.participant_count <> 2
           or checked.caller_count <> 1
           or checked.callee_count <> 1
           or checked.expected_caller_state_count <> 1
           or checked.expected_callee_state_count <> 1
      )
    $sql$ into v_incomplete;

    if v_incomplete then
      raise exception 'chat_call_participant_backfill_incomplete';
    end if;
  end if;
end;
$migration$;

do $migration$
begin
  if exists (
    select 1
    from chat.calls
    where initiated_by is null
       or media_mode is null
  ) then
    raise exception 'chat_call_participant_backfill_incomplete';
  end if;
end;
$migration$;

update chat.calls
set status = 'ended',
    ended_at = coalesce(ended_at, started_at, created_at),
    ended_reason = coalesce(
      ended_reason,
      case
        when status = 'rejected' then 'rejected'
        else 'missed'
      end
    )
where status in ('rejected', 'missed');

alter table chat.calls
  alter column initiated_by set not null,
  alter column media_mode set default 'audio',
  alter column media_mode set not null;

alter table chat.calls
  drop constraint if exists calls_status_check,
  drop constraint if exists chat_calls_status_check,
  drop constraint if exists chat_calls_media_mode_check;

alter table chat.calls
  add constraint chat_calls_status_check
    check (status in ('ringing', 'active', 'ended', 'failed')),
  add constraint chat_calls_media_mode_check
    check (media_mode in ('audio', 'video'));

drop index if exists chat.chat_calls_one_busy_per_user;
drop index if exists chat.chat_calls_one_busy_per_callee;

-- Alte Daten duerfen die neuen, strengeren Busy-Invarianten nicht still
-- verletzen. Ein Fehler rollt die gesamte Migration samt Backfill zurueck.
do $migration$
begin
  if exists (
    select 1
    from chat.calls c
    where c.status in ('ringing', 'active')
    group by c.room_id
    having count(*) > 1
  ) then
    raise exception 'chat_call_room_backfill_conflict';
  end if;

  if exists (
    select 1
    from chat.call_participants cp
    where cp.state in ('invited', 'joined')
    group by cp.user_id
    having count(*) > 1
  ) then
    raise exception 'chat_call_busy_backfill_conflict';
  end if;

  if exists (
    select 1
    from chat.calls c
    group by c.livekit_room
    having count(*) > 1
  ) then
    raise exception 'chat_call_livekit_room_duplicate';
  end if;
end;
$migration$;

create unique index if not exists chat_calls_one_nonterminal_per_room
  on chat.calls (room_id)
  where status in ('ringing', 'active');

create unique index if not exists chat_call_participants_one_busy_per_user
  on chat.call_participants (user_id)
  where state in ('invited', 'joined');

create unique index if not exists chat_calls_livekit_room_unique
  on chat.calls (livekit_room);

create index if not exists chat_call_participants_call_state_idx
  on chat.call_participants (call_id, state);

create index if not exists livekit_removal_queue_due_idx
  on chat.livekit_removal_queue (next_attempt_at, created_at);

alter table chat.call_participants enable row level security;
alter table chat.livekit_removal_queue enable row level security;
revoke all on table chat.calls, chat.call_participants
  from public, anon, authenticated;
revoke all on table chat.livekit_removal_queue
  from public, anon, authenticated, service_role;

alter table chat.calls
  drop column if exists caller_id,
  drop column if exists callee_id;

-- Die Legacy-RPCs koennen nach dem Spaltendrop nicht mehr sicher existieren.
drop function if exists public.chat_call_start(uuid);
drop function if exists public.chat_call_accept(uuid);
drop function if exists public.chat_call_reject(uuid);
drop function if exists public.chat_call_hangup(uuid);
drop function if exists public.chat_call_fail(uuid, text);
drop function if exists public.chat_call_expire_ringing();
drop function if exists public.chat_call_incoming();
drop function if exists public.chat_call_get(uuid);

create or replace function public.chat_actor_has_room_use(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, chat
as $$
  select
    auth.uid() is not null
    and exists (
      select 1
      from chat.room_members rm
      where rm.room_id = p_room_id
        and rm.user_id = auth.uid()
    )
    and exists (
      select 1
      from chat.room_tenants rt
      where rt.room_id = p_room_id
        and public.chat_user_has_use(auth.uid(), rt.tenant_id)
    );
$$;

revoke all on function public.chat_actor_has_room_use(uuid)
  from public, anon, authenticated;

create or replace function public.chat_add_member(
  p_room_id uuid,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select r.kind
  into v_kind
  from chat.rooms r
  where r.id = p_room_id
  for update;

  if not found then
    raise exception 'room_not_found';
  end if;
  if not public.chat_actor_has_room_use(p_room_id) then
    raise exception 'room_forbidden';
  end if;
  if v_kind = 'dm' then
    raise exception 'dm_locked';
  end if;
  if not public.chat_is_candidate(p_user_id, p_room_id) then
    raise exception 'candidate_forbidden';
  end if;
  if not public.chat_holding_ok(p_room_id, p_user_id) then
    raise exception 'holding_violation';
  end if;

  insert into chat.room_members (room_id, user_id)
  values (p_room_id, p_user_id)
  on conflict do nothing;

  perform public.chat_expand_room_tenants(p_room_id);

  return p_room_id;
end;
$$;

create or replace function public.chat_leave_room(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text;
  v_count integer;
  v_call record;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select r.kind
  into v_kind
  from chat.rooms r
  where r.id = p_room_id
  for update;

  if not found then
    raise exception 'room_not_found';
  end if;
  if not public.chat_actor_has_room_use(p_room_id) then
    raise exception 'room_forbidden';
  end if;

  select count(*)
  into v_count
  from chat.room_members rm
  where rm.room_id = p_room_id;

  if v_kind = 'group' and v_count <= 1 then
    raise exception 'last_member';
  end if;

  -- Lockordnung: Room -> Calls nach ID -> Participants.
  for v_call in
    select c.id, c.initiated_by
    from chat.calls c
    where c.room_id = p_room_id
      and c.status in ('ringing', 'active')
    order by c.id
    for update
  loop
    update chat.call_participants cp
    set state = case
          when cp.state = 'invited' then 'missed'
          else 'left'
        end,
        left_at = coalesce(left_at, now()),
        last_seen_at = case
          when cp.state = 'joined' then now()
          else cp.last_seen_at
        end
    where cp.call_id = v_call.id
      and cp.user_id = v_uid
      and cp.state in ('invited', 'joined');

    if not exists (
      select 1
      from chat.call_participants cp
      where cp.call_id = v_call.id
        and cp.state = 'joined'
    ) then
      update chat.call_participants cp
      set state = 'missed',
          left_at = coalesce(left_at, now())
      where cp.call_id = v_call.id
        and cp.state = 'invited';

      update chat.calls
      set status = 'ended',
          ended_at = now(),
          ended_reason = 'last_participant_left_room'
      where id = v_call.id
        and status in ('ringing', 'active');

      get diagnostics v_rows = row_count;
      if v_rows > 0 then
        perform public.chat_call_emit_event(
          p_room_id,
          v_uid,
          'ended'
        );
      end if;
    end if;
  end loop;

  delete from chat.room_members rm
  where rm.room_id = p_room_id
    and rm.user_id = v_uid;

  return p_room_id;
end;
$$;

create or replace function public.chat_call_eligible_room_users(p_room_id uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = pg_catalog, public, chat
as $$
  select rm.user_id
  from chat.room_members rm
  where rm.room_id = p_room_id
    and exists (
      select 1
      from chat.room_tenants rt
      where rt.room_id = p_room_id
        and public.chat_user_has_use(rm.user_id, rt.tenant_id)
    )
  order by rm.user_id;
$$;

revoke all on function public.chat_call_eligible_room_users(uuid)
  from public, anon, authenticated;

create or replace function public.chat_call_start(
  p_room_id uuid,
  p_media_mode text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_kind text;
  v_member_count integer;
  v_eligible_user_ids uuid[];
  v_eligible record;
  -- Stabiler Advisory-Namespace fuer globale Chat-Call-User-Locks.
  v_advisory_seed constant bigint := 72623859790382856;
  v_mode text := lower(btrim(coalesce(p_media_mode, '')));
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if v_mode not in ('audio', 'video') then
    raise exception 'invalid_media_mode';
  end if;

  select r.kind
  into v_kind
  from chat.rooms r
  where r.id = p_room_id
    and r.kind in ('dm', 'group')
  for update;

  if not found then
    raise exception 'room_not_found';
  end if;
  if not public.chat_actor_has_room_use(p_room_id) then
    raise exception 'room_forbidden';
  end if;

  -- Lockordnung: Room -> Call -> Participant. Der Room-Lock serialisiert
  -- Membership-Mutationen; erst danach wird der aktuelle Snapshot gesperrt.
  perform 1
  from chat.room_members rm
  where rm.room_id = p_room_id
  order by rm.user_id
  for update;

  -- Der initiale eligible Snapshot bleibt stabil. Spaetere Grants werden
  -- nicht nachgeladen; Revokes werden vor Busy und Insert erneut geprueft.
  select coalesce(
    array_agg(eligible.user_id order by eligible.user_id),
    '{}'::uuid[]
  )
  into v_eligible_user_ids
  from public.chat_call_eligible_room_users(p_room_id) eligible;

  if not (v_uid = any(v_eligible_user_ids)) then
    raise exception 'room_forbidden';
  end if;
  if cardinality(v_eligible_user_ids) < 2 then
    raise exception 'not_enough_members';
  end if;

  -- Alle Cross-Room-Busy-Slots werden global und in derselben User-ID-
  -- Reihenfolge serialisiert. Hashkollisionen serialisieren nur zusaetzlich.
  for v_eligible in
    select eligible.user_id
    from unnest(v_eligible_user_ids) as eligible(user_id)
    order by eligible.user_id
  loop
    perform pg_advisory_xact_lock(
      hashtextextended(
        'chat-call-user:' || v_eligible.user_id::text,
        v_advisory_seed
      )
    );
  end loop;

  select count(*)
  into v_member_count
  from public.chat_call_eligible_room_users(p_room_id) eligible
  where eligible.user_id = any(v_eligible_user_ids);

  if v_member_count < 2 then
    raise exception 'not_enough_members';
  end if;
  if not exists (
    select 1
    from public.chat_call_eligible_room_users(p_room_id) eligible
    where eligible.user_id = v_uid
      and eligible.user_id = any(v_eligible_user_ids)
  ) then
    raise exception 'room_forbidden';
  end if;

  -- Vorpruefungen liefern gute Fehler im Normalfall; die partiellen
  -- Unique-Indizes bleiben die Autoritaet fuer parallele Starts.
  if exists (
    select 1
    from chat.calls c
    where c.room_id = p_room_id
      and c.status in ('ringing', 'active')
  ) then
    raise exception 'room_busy';
  end if;

  if exists (
    select 1
    from public.chat_call_eligible_room_users(p_room_id) eligible
    join chat.call_participants cp
      on cp.user_id = eligible.user_id
    where cp.state in ('invited', 'joined')
      and eligible.user_id = any(v_eligible_user_ids)
  ) then
    raise exception 'busy';
  end if;

  begin
    insert into chat.calls (
      id,
      room_id,
      initiated_by,
      media_mode,
      livekit_room,
      status
    )
    values (
      v_id,
      p_room_id,
      v_uid,
      v_mode,
      'easyerp-call-' || v_id::text,
      'ringing'
    );
  exception
    when unique_violation then
      raise exception 'room_busy';
  end;

  begin
    insert into chat.call_participants (
      call_id,
      user_id,
      state,
      invited_at,
      joined_at,
      last_seen_at
    )
    select
      v_id,
      eligible.user_id,
      case when eligible.user_id = v_uid then 'joined' else 'invited' end,
      now(),
      case when eligible.user_id = v_uid then now() else null end,
      case when eligible.user_id = v_uid then now() else null end
    from public.chat_call_eligible_room_users(p_room_id) eligible
    where eligible.user_id = any(v_eligible_user_ids)
    order by eligible.user_id;

    get diagnostics v_member_count = row_count;
    if v_member_count < 2 then
      raise exception 'not_enough_members';
    end if;
    if not exists (
      select 1
      from chat.call_participants cp
      where cp.call_id = v_id
        and cp.user_id = v_uid
        and cp.state = 'joined'
    ) then
      raise exception 'room_forbidden';
    end if;
  exception
    when unique_violation then
      raise exception 'busy';
  end;

  return v_id;
end;
$$;

create or replace function public.chat_call_join(p_call_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
  v_call record;
  v_state text;
  v_joined integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select c.room_id
  into v_room_id
  from chat.calls c
  where c.id = p_call_id;

  if not found then
    raise exception 'call_not_found';
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if not public.chat_actor_has_room_use(v_room_id) then
    raise exception 'room_forbidden';
  end if;

  select c.id, c.room_id, c.initiated_by, c.status
  into v_call
  from chat.calls c
  where c.id = p_call_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if v_call.status not in ('ringing', 'active') then
    raise exception 'not_active';
  end if;

  select cp.state
  into v_state
  from chat.call_participants cp
  where cp.call_id = p_call_id
    and cp.user_id = v_uid
  for update;

  if not found then
    raise exception 'not_participant';
  end if;
  if v_state <> 'invited' then
    raise exception 'not_invited';
  end if;

  select count(*)
  into v_joined
  from chat.call_participants cp
  where cp.call_id = p_call_id
    and cp.state = 'joined';

  if v_joined >= 16 then
    raise exception 'call_full';
  end if;

  begin
    update chat.call_participants cp
    set state = 'joined',
        joined_at = coalesce(joined_at, now()),
        left_at = null,
        last_seen_at = now()
    where cp.call_id = p_call_id
      and cp.user_id = v_uid
      and cp.state = 'invited';
  exception
    when unique_violation then
      raise exception 'busy';
  end;

  if v_uid <> v_call.initiated_by then
    update chat.calls
    set status = 'active',
        started_at = coalesce(started_at, now())
    where id = p_call_id
      and status = 'ringing';
  end if;

  return p_call_id;
end;
$$;

create or replace function public.chat_call_decline(p_call_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
  v_call record;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select c.room_id
  into v_room_id
  from chat.calls c
  where c.id = p_call_id;

  if not found then
    raise exception 'call_not_found';
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if not public.chat_actor_has_room_use(v_room_id) then
    raise exception 'room_forbidden';
  end if;

  select c.id, c.room_id, c.initiated_by, c.status
  into v_call
  from chat.calls c
  where c.id = p_call_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if v_call.status not in ('ringing', 'active') then
    raise exception 'not_active';
  end if;

  update chat.call_participants cp
  set state = 'declined',
      left_at = now(),
      last_seen_at = now()
  where cp.call_id = p_call_id
    and cp.user_id = v_uid
    and cp.state = 'invited';

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'not_invited';
  end if;

  -- Eine Absage beendet nur dann, wenn der Initiator allein blieb und keine
  -- weitere Einladung offen ist. Gruppenanrufe bleiben sonst erreichbar.
  if not exists (
    select 1
    from chat.call_participants cp
    where cp.call_id = p_call_id
      and cp.user_id <> v_call.initiated_by
      and cp.state = 'joined'
  ) and not exists (
    select 1
    from chat.call_participants cp
    where cp.call_id = p_call_id
      and cp.state = 'invited'
  ) then
    update chat.call_participants cp
    set state = 'left',
        left_at = coalesce(left_at, now()),
        last_seen_at = coalesce(last_seen_at, now())
    where cp.call_id = p_call_id
      and cp.state = 'joined';

    update chat.calls
    set status = 'ended',
        ended_at = now(),
        ended_reason = 'declined'
    where id = p_call_id
      and status in ('ringing', 'active');

    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      perform public.chat_call_emit_event(
        v_call.room_id,
        v_uid,
        'rejected'
      );
    end if;
  end if;

  return p_call_id;
end;
$$;

create or replace function public.chat_call_leave(p_call_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
  v_call record;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select c.room_id
  into v_room_id
  from chat.calls c
  where c.id = p_call_id;

  if not found then
    raise exception 'call_not_found';
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if not public.chat_actor_has_room_use(v_room_id) then
    raise exception 'room_forbidden';
  end if;

  select c.id, c.room_id, c.status
  into v_call
  from chat.calls c
  where c.id = p_call_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if v_call.status not in ('ringing', 'active') then
    raise exception 'not_active';
  end if;

  update chat.call_participants cp
  set state = 'left',
      left_at = now(),
      last_seen_at = now()
  where cp.call_id = p_call_id
    and cp.user_id = v_uid
    and cp.state = 'joined';

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'not_joined';
  end if;

  if not exists (
    select 1
    from chat.call_participants cp
    where cp.call_id = p_call_id
      and cp.state = 'joined'
  ) then
    update chat.call_participants cp
    set state = 'missed',
        left_at = coalesce(left_at, now())
    where cp.call_id = p_call_id
      and cp.state = 'invited';

    update chat.calls
    set status = 'ended',
        ended_at = now(),
        ended_reason = 'last_participant_left'
    where id = p_call_id
      and status in ('ringing', 'active');

    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      perform public.chat_call_emit_event(
        v_call.room_id,
        v_uid,
        'ended'
      );
    end if;
  end if;

  return p_call_id;
end;
$$;

create or replace function public.chat_call_end_for_all(p_call_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
  v_call record;
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select c.room_id
  into v_room_id
  from chat.calls c
  where c.id = p_call_id;

  if not found then
    raise exception 'call_not_found';
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if not public.chat_actor_has_room_use(v_room_id) then
    raise exception 'room_forbidden';
  end if;

  select c.id, c.room_id, c.initiated_by, c.status
  into v_call
  from chat.calls c
  where c.id = p_call_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if v_call.initiated_by <> v_uid then
    raise exception 'not_initiator';
  end if;
  if v_call.status not in ('ringing', 'active') then
    raise exception 'not_active';
  end if;

  update chat.call_participants cp
  set state = case
        when cp.state = 'invited' then 'missed'
        else 'left'
      end,
      left_at = coalesce(left_at, now()),
      last_seen_at = case
        when cp.state = 'joined' then now()
        else cp.last_seen_at
      end
  where cp.call_id = p_call_id
    and cp.state in ('invited', 'joined');

  update chat.calls
  set status = 'ended',
      ended_at = now(),
      ended_reason = 'ended_by_initiator'
  where id = p_call_id
    and status in ('ringing', 'active');

  get diagnostics v_rows = row_count;
  if v_rows > 0 then
    perform public.chat_call_emit_event(
      v_call.room_id,
      v_uid,
      'ended'
    );
  end if;

  return p_call_id;
end;
$$;

create or replace function public.chat_call_heartbeat(p_call_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
  v_seen timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select c.room_id
  into v_room_id
  from chat.calls c
  where c.id = p_call_id
    and c.status in ('ringing', 'active');

  if not found then
    raise exception 'not_active';
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    raise exception 'not_active';
  end if;
  if not public.chat_actor_has_room_use(v_room_id) then
    raise exception 'room_forbidden';
  end if;

  perform 1
  from chat.calls c
  where c.id = p_call_id
    and c.status in ('ringing', 'active')
  for update;

  if not found then
    raise exception 'not_active';
  end if;

  update chat.call_participants cp
  set last_seen_at = now()
  where cp.call_id = p_call_id
    and cp.user_id = v_uid
    and cp.state = 'joined'
    and (
      cp.last_seen_at is null
      or cp.last_seen_at <= now() - interval '10 seconds'
    )
  returning cp.last_seen_at into v_seen;

  if not found then
    select cp.last_seen_at
    into v_seen
    from chat.call_participants cp
    where cp.call_id = p_call_id
      and cp.user_id = v_uid
      and cp.state = 'joined';

    if not found then
      raise exception 'not_joined';
    end if;
  end if;

  return v_seen;
end;
$$;

create or replace function public.chat_call_fail(
  p_call_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room_id uuid;
  v_call record;
  v_reason constant text := case lower(btrim(coalesce(p_reason, '')))
    when 'no_media' then 'no_media'
    when 'livekit' then 'livekit'
    when 'connection_failed' then 'connection_failed'
    else 'livekit'
  end;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select c.room_id
  into v_room_id
  from chat.calls c
  where c.id = p_call_id;

  if not found then
    raise exception 'call_not_found';
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if not public.chat_actor_has_room_use(v_room_id) then
    raise exception 'room_forbidden';
  end if;

  select c.id, c.room_id, c.status
  into v_call
  from chat.calls c
  where c.id = p_call_id
  for update;

  if not found then
    raise exception 'call_not_found';
  end if;
  if not exists (
    select 1
    from chat.call_participants cp
    where cp.call_id = p_call_id
      and cp.user_id = v_uid
      and cp.state = 'joined'
  ) then
    raise exception 'not_participant';
  end if;
  if v_call.status not in ('ringing', 'active') then
    raise exception 'not_active';
  end if;

  update chat.call_participants cp
  set state = case
        when cp.state = 'joined' then 'left'
        when cp.state = 'invited' then 'missed'
        else cp.state
      end,
      left_at = case
        when cp.state in ('joined', 'invited') then coalesce(cp.left_at, now())
        else cp.left_at
      end,
      last_seen_at = case
        when cp.state = 'joined' then now()
        else cp.last_seen_at
      end
  where cp.call_id = p_call_id
    and cp.state in ('joined', 'invited');

  update chat.calls c
  set status = 'failed',
      ended_at = now(),
      ended_reason = v_reason
  where c.id = p_call_id;

  perform public.chat_call_emit_event(
    v_call.room_id,
    v_uid,
    'failed'
  );

  return p_call_id;
end;
$$;

create or replace function public.chat_call_expire_ringing()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_room record;
  v_call record;
  v_rows integer;
  v_touched integer := 0;
  v_call_touched boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Mehrraum-Aufraeumen sperrt erst Rooms nach ID und darin Calls nach ID.
  for v_room in
    select r.id
    from chat.rooms r
    join chat.room_members rm
      on rm.room_id = r.id
     and rm.user_id = v_uid
    order by r.id
  loop
    perform 1
    from chat.rooms r
    where r.id = v_room.id
    for update;

    if not public.chat_actor_has_room_use(v_room.id) then
      continue;
    end if;

    for v_call in
      select c.id, c.room_id, c.initiated_by, c.status, c.created_at
      from chat.calls c
      where c.room_id = v_room.id
        and c.status in ('ringing', 'active')
      order by c.id
      for update
    loop
      v_call_touched := false;

      update chat.call_participants cp
      set state = 'missed',
          left_at = coalesce(left_at, now())
      where cp.call_id = v_call.id
        and cp.state = 'invited'
        and cp.invited_at <= now() - interval '30 seconds';

      get diagnostics v_rows = row_count;
      if v_rows > 0 then
        v_call_touched := true;
      end if;

      -- Aktive Calls bleiben bestehen. Nur ein weiterhin klingelnder Call
      -- ohne weiteren verbundenen Teilnehmer endet nach 30 Sekunden.
      if v_call.status = 'ringing'
        and v_call.created_at <= now() - interval '30 seconds'
        and not exists (
          select 1
          from chat.call_participants cp
          where cp.call_id = v_call.id
            and cp.user_id <> v_call.initiated_by
            and cp.state = 'joined'
        )
      then
        update chat.call_participants cp
        set state = case
              when cp.state = 'invited' then 'missed'
              else 'left'
            end,
            left_at = coalesce(left_at, now()),
            last_seen_at = case
              when cp.state = 'joined' then now()
              else cp.last_seen_at
            end
        where cp.call_id = v_call.id
          and cp.state in ('invited', 'joined');

        update chat.calls
        set status = 'ended',
            ended_at = now(),
            ended_reason = 'missed'
        where id = v_call.id
          and status = 'ringing';

        get diagnostics v_rows = row_count;
        if v_rows > 0 then
          perform public.chat_call_emit_event(
            v_call.room_id,
            v_call.initiated_by,
            'missed'
          );
          v_call_touched := true;
        end if;
      end if;

      if v_call_touched then
        v_touched := v_touched + 1;
      end if;
    end loop;
  end loop;

  return v_touched;
end;
$$;

create or replace function public.chat_call_incoming()
returns table (
  id uuid,
  room_id uuid,
  livekit_room text,
  status text,
  started_at timestamptz,
  ended_at timestamptz,
  ended_reason text,
  created_at timestamptz,
  room_kind text,
  room_title text,
  initiated_by uuid,
  initiator_name text,
  media_mode text,
  participants jsonb
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  return query
  select
    c.id,
    c.room_id,
    c.livekit_room,
    c.status,
    c.started_at,
    c.ended_at,
    c.ended_reason,
    c.created_at,
    r.kind,
    r.title,
    c.initiated_by,
    public.chat_call_display_name(c.initiated_by),
    c.media_mode,
    participant_rows.participants
  from chat.calls c
  join chat.rooms r
    on r.id = c.room_id
  join chat.call_participants cp_self
    on cp_self.call_id = c.id
   and cp_self.user_id = v_uid
   and cp_self.state = 'invited'
  cross join lateral (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'user_id', cp.user_id,
          'display_name', public.chat_call_display_name(cp.user_id),
          'state', cp.state,
          'invited_at', cp.invited_at,
          'joined_at', cp.joined_at,
          'left_at', cp.left_at,
          'last_seen_at', cp.last_seen_at
        )
        order by cp.user_id
      ),
      '[]'::jsonb
    ) as participants
    from chat.call_participants cp
    where cp.call_id = c.id
  ) participant_rows
  where c.status in ('ringing', 'active')
    and public.chat_actor_has_room_use(c.room_id)
  order by c.created_at, c.id;
end;
$$;

create or replace function public.chat_call_get(p_call_id uuid)
returns table (
  id uuid,
  room_id uuid,
  livekit_room text,
  status text,
  started_at timestamptz,
  ended_at timestamptz,
  ended_reason text,
  created_at timestamptz,
  room_kind text,
  room_title text,
  initiated_by uuid,
  initiator_name text,
  media_mode text,
  participants jsonb
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  return query
  select
    c.id,
    c.room_id,
    c.livekit_room,
    c.status,
    c.started_at,
    c.ended_at,
    c.ended_reason,
    c.created_at,
    r.kind,
    r.title,
    c.initiated_by,
    public.chat_call_display_name(c.initiated_by),
    c.media_mode,
    participant_rows.participants
  from chat.calls c
  join chat.rooms r
    on r.id = c.room_id
  join chat.call_participants cp_self
    on cp_self.call_id = c.id
   and cp_self.user_id = v_uid
  cross join lateral (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'user_id', cp.user_id,
          'display_name', public.chat_call_display_name(cp.user_id),
          'state', cp.state,
          'invited_at', cp.invited_at,
          'joined_at', cp.joined_at,
          'left_at', cp.left_at,
          'last_seen_at', cp.last_seen_at
        )
        order by cp.user_id
      ),
      '[]'::jsonb
    ) as participants
    from chat.call_participants cp
    where cp.call_id = c.id
  ) participant_rows
  where c.id = p_call_id
    and public.chat_actor_has_room_use(c.room_id);
end;
$$;

create or replace function public.chat_call_active_room_name(p_room_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_livekit_room text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not public.chat_actor_has_room_use(p_room_id) then
    raise exception 'room_forbidden';
  end if;

  select c.livekit_room
  into v_livekit_room
  from chat.calls c
  join chat.call_participants cp
    on cp.call_id = c.id
   and cp.user_id = v_uid
   and cp.state in ('invited', 'joined')
  where c.room_id = p_room_id
    and c.status in ('ringing', 'active')
  order by c.created_at desc
  limit 1;

  return v_livekit_room;
end;
$$;

create or replace function public.chat_livekit_removal_list_due(
  p_limit integer
)
returns table (
  livekit_room text,
  user_id uuid,
  attempts integer
)
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
begin
  return query
  with due as (
    select q.livekit_room, q.user_id
    from chat.livekit_removal_queue q
    where q.next_attempt_at <= now()
    order by q.next_attempt_at, q.created_at, q.livekit_room, q.user_id
    limit greatest(1, least(coalesce(p_limit, 20), 100))
    for update skip locked
  ),
  claimed as (
    update chat.livekit_removal_queue q
    set next_attempt_at = now() + interval '1 minute'
    from due
    where q.livekit_room = due.livekit_room
      and q.user_id = due.user_id
    returning q.livekit_room, q.user_id, q.attempts
  )
  select claimed.livekit_room, claimed.user_id, claimed.attempts
  from claimed
  order by claimed.livekit_room, claimed.user_id;
end;
$$;

create or replace function public.chat_livekit_removal_ack(
  p_livekit_room text,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_rows integer;
begin
  delete from chat.livekit_removal_queue q
  where q.livekit_room = p_livekit_room
    and q.user_id = p_user_id;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

create or replace function public.chat_livekit_removal_retry(
  p_livekit_room text,
  p_user_id uuid,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_rows integer;
begin
  update chat.livekit_removal_queue q
  set attempts = q.attempts + 1,
      next_attempt_at = now() + (
        least(
          300,
          power(2, least(q.attempts, 8))::integer * 5
        ) * interval '1 second'
      ),
      last_error_code = case lower(btrim(coalesce(p_error_code, '')))
        when 'unavailable' then 'unavailable'
        when 'timeout' then 'timeout'
        when 'configuration' then 'configuration'
        else 'livekit'
      end
  where q.livekit_room = p_livekit_room
    and q.user_id = p_user_id;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

drop function if exists public.chat_call_webhook_participant_joined(text, uuid);

create or replace function public.chat_call_webhook_participant_joined(
  p_livekit_room text,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_room_id uuid;
  v_call_id uuid;
  v_authorized boolean := false;
begin
  select c.room_id
  into v_room_id
  from chat.calls c
  where c.livekit_room = p_livekit_room
    and c.status in ('ringing', 'active')
  order by c.created_at desc
  limit 1;

  if not found then
    insert into chat.livekit_removal_queue (
      livekit_room,
      user_id,
      next_attempt_at,
      last_error_code
    )
    values (p_livekit_room, p_user_id, now(), null)
    on conflict (livekit_room, user_id) do update
    set next_attempt_at = least(
          chat.livekit_removal_queue.next_attempt_at,
          excluded.next_attempt_at
        ),
        last_error_code = null;
    return false;
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    return false;
  end if;

  select c.id
  into v_call_id
  from chat.calls c
  where c.livekit_room = p_livekit_room
    and c.status in ('ringing', 'active')
  order by c.created_at desc
  limit 1
  for update;

  if found then
    select exists (
      select 1
      from chat.room_members rm
      join chat.room_tenants rt
        on rt.room_id = rm.room_id
      join chat.call_participants cp
        on cp.call_id = v_call_id
       and cp.user_id = rm.user_id
      where cp.call_id = v_call_id
        and cp.user_id = p_user_id
        and rm.room_id = v_room_id
        and rm.user_id = p_user_id
        and cp.state = 'joined'
        and public.chat_user_has_use(p_user_id, rt.tenant_id)
    )
    into v_authorized;
  end if;

  if not v_authorized then
    insert into chat.livekit_removal_queue (
      livekit_room,
      user_id,
      next_attempt_at,
      last_error_code
    )
    values (p_livekit_room, p_user_id, now(), null)
    on conflict (livekit_room, user_id) do update
    set next_attempt_at = least(
          chat.livekit_removal_queue.next_attempt_at,
          excluded.next_attempt_at
        ),
        last_error_code = null;
  end if;

  return v_authorized;
end;
$$;

create or replace function public.chat_call_webhook_participant_left(
  p_livekit_room text,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_room_id uuid;
  v_call record;
  v_rows integer;
begin
  select c.room_id
  into v_room_id
  from chat.calls c
  where c.livekit_room = p_livekit_room
  order by c.created_at desc
  limit 1;

  if not found then
    return null;
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    return null;
  end if;

  select c.id, c.room_id, c.initiated_by, c.status, cp.state
  into v_call
  from chat.calls c
  join chat.call_participants cp
    on cp.call_id = c.id
   and cp.user_id = p_user_id
  where c.livekit_room = p_livekit_room
  order by c.created_at desc
  limit 1
  for update of c, cp;

  if not found then
    return null;
  end if;
  if v_call.status not in ('ringing', 'active') then
    return v_call.id;
  end if;
  if v_call.state <> 'joined' then
    return v_call.id;
  end if;

  update chat.call_participants cp
  set state = 'left',
      left_at = coalesce(left_at, now()),
      last_seen_at = now()
  where cp.call_id = v_call.id
    and cp.user_id = p_user_id
    and cp.state = 'joined';

  if not exists (
    select 1
    from chat.call_participants cp
    where cp.call_id = v_call.id
      and cp.state = 'joined'
  ) then
    update chat.call_participants cp
    set state = 'missed',
        left_at = coalesce(left_at, now())
    where cp.call_id = v_call.id
      and cp.state = 'invited';

    update chat.calls
    set status = 'ended',
        ended_at = now(),
        ended_reason = 'last_participant_left'
    where id = v_call.id
      and status in ('ringing', 'active');

    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      perform public.chat_call_emit_event(
        v_call.room_id,
        v_call.initiated_by,
        'ended'
      );
    end if;
  end if;

  return v_call.id;
end;
$$;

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
  v_room_id uuid;
  v_call record;
  v_rows integer;
begin
  select c.room_id
  into v_room_id
  from chat.calls c
  where c.livekit_room = p_livekit_room
  order by c.created_at desc
  limit 1;

  if not found then
    return null;
  end if;

  perform 1
  from chat.rooms r
  where r.id = v_room_id
  for update;

  if not found then
    return null;
  end if;

  select c.id, c.room_id, c.initiated_by, c.status
  into v_call
  from chat.calls c
  where c.livekit_room = p_livekit_room
  order by c.created_at desc
  limit 1
  for update;

  if not found then
    return null;
  end if;
  if v_call.status not in ('ringing', 'active') then
    return v_call.id;
  end if;

  update chat.call_participants cp
  set state = case
        when cp.state = 'invited' then 'missed'
        else 'left'
      end,
      left_at = coalesce(left_at, now()),
      last_seen_at = case
        when cp.state = 'joined' then now()
        else cp.last_seen_at
      end
  where cp.call_id = v_call.id
    and cp.state in ('invited', 'joined');

  update chat.calls
  set status = 'failed',
      ended_at = now(),
      ended_reason = 'livekit_room_finished'
  where id = v_call.id
    and status in ('ringing', 'active');

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return v_call.id;
  end if;

  perform public.chat_call_emit_event(
    v_call.room_id,
    v_call.initiated_by,
    'failed'
  );

  return v_call.id;
end;
$$;

-- Bewahrt die bisherigen Gruppenrechte unveraendert und erweitert nur die
-- atomare Call-Bereinigung fuer das entfernte Mitglied.
drop function if exists public.chat_remove_member(uuid, uuid);

create or replace function public.chat_remove_member(
  p_room_id uuid,
  p_user_id uuid
)
returns table (
  room_id uuid,
  livekit_room text
)
language plpgsql
security definer
set search_path = pg_catalog, public, chat
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text;
  v_count integer;
  v_call record;
  v_rows integer;
  v_livekit_room text := null;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select r.kind
  into v_kind
  from chat.rooms r
  where r.id = p_room_id
  for update;

  if not found then
    raise exception 'room_not_found';
  end if;
  if not public.chat_actor_has_room_use(p_room_id) then
    raise exception 'room_forbidden';
  end if;
  if v_kind = 'dm' then
    raise exception 'dm_locked';
  end if;
  if not exists (
    select 1
    from chat.room_members rm
    where rm.room_id = p_room_id
      and rm.user_id = p_user_id
  ) then
    raise exception 'not_member';
  end if;

  select count(*)
  into v_count
  from chat.room_members rm
  where rm.room_id = p_room_id;

  if v_count <= 1 then
    raise exception 'last_member';
  end if;

  for v_call in
    select c.id, c.initiated_by, c.livekit_room
    from chat.calls c
    where c.room_id = p_room_id
      and c.status in ('ringing', 'active')
    order by c.id
    for update
  loop
    if exists (
      select 1
      from chat.call_participants cp
      where cp.call_id = v_call.id
        and cp.user_id = p_user_id
    ) then
      v_livekit_room := v_call.livekit_room;

      insert into chat.livekit_removal_queue (
        livekit_room,
        user_id,
        next_attempt_at,
        last_error_code
      )
      values (v_call.livekit_room, p_user_id, now(), null)
      on conflict (livekit_room, user_id) do update
      set next_attempt_at = least(
            chat.livekit_removal_queue.next_attempt_at,
            excluded.next_attempt_at
          ),
          last_error_code = null;
    end if;

    update chat.call_participants cp
    set state = case
          when cp.state = 'invited' then 'missed'
          else 'left'
        end,
        left_at = coalesce(left_at, now()),
        last_seen_at = case
          when cp.state = 'joined' then now()
          else cp.last_seen_at
        end
    where cp.call_id = v_call.id
      and cp.user_id = p_user_id
      and cp.state in ('invited', 'joined');

    if not exists (
      select 1
      from chat.call_participants cp
      where cp.call_id = v_call.id
        and cp.state = 'joined'
    ) then
      update chat.call_participants cp
      set state = 'missed',
          left_at = coalesce(left_at, now())
      where cp.call_id = v_call.id
        and cp.state = 'invited';

      update chat.calls
      set status = 'ended',
          ended_at = now(),
          ended_reason = 'last_participant_removed'
      where id = v_call.id
        and status in ('ringing', 'active');

      get diagnostics v_rows = row_count;
      if v_rows > 0 then
        perform public.chat_call_emit_event(
          p_room_id,
          v_uid,
          'ended'
        );
      end if;
    end if;
  end loop;

  delete from chat.room_members rm
  where rm.room_id = p_room_id
    and rm.user_id = p_user_id;

  return query
  select p_room_id, v_livekit_room;
end;
$$;

revoke all on function public.chat_call_start(uuid, text)
  from public, anon;
revoke all on function public.chat_call_join(uuid)
  from public, anon;
revoke all on function public.chat_call_decline(uuid)
  from public, anon;
revoke all on function public.chat_call_leave(uuid)
  from public, anon;
revoke all on function public.chat_call_end_for_all(uuid)
  from public, anon;
revoke all on function public.chat_call_heartbeat(uuid)
  from public, anon;
revoke all on function public.chat_call_fail(uuid, text)
  from public, anon;
revoke all on function public.chat_call_expire_ringing()
  from public, anon;
revoke all on function public.chat_call_incoming()
  from public, anon;
revoke all on function public.chat_call_get(uuid)
  from public, anon;
revoke all on function public.chat_call_active_room_name(uuid)
  from public, anon;
revoke all on function public.chat_add_member(uuid, uuid)
  from public, anon;
revoke all on function public.chat_remove_member(uuid, uuid)
  from public, anon;
revoke all on function public.chat_leave_room(uuid)
  from public, anon;

grant execute on function public.chat_call_start(uuid, text)
  to authenticated;
grant execute on function public.chat_call_join(uuid)
  to authenticated;
grant execute on function public.chat_call_decline(uuid)
  to authenticated;
grant execute on function public.chat_call_leave(uuid)
  to authenticated;
grant execute on function public.chat_call_end_for_all(uuid)
  to authenticated;
grant execute on function public.chat_call_heartbeat(uuid)
  to authenticated;
grant execute on function public.chat_call_fail(uuid, text)
  to authenticated;
grant execute on function public.chat_call_expire_ringing()
  to authenticated;
grant execute on function public.chat_call_incoming()
  to authenticated;
grant execute on function public.chat_call_get(uuid)
  to authenticated;
grant execute on function public.chat_call_active_room_name(uuid)
  to authenticated;
grant execute on function public.chat_add_member(uuid, uuid)
  to authenticated;
grant execute on function public.chat_remove_member(uuid, uuid)
  to authenticated;
grant execute on function public.chat_leave_room(uuid)
  to authenticated;

revoke all on function public.chat_call_webhook_room_finished(text, text)
  from public, anon, authenticated;
revoke all on function public.chat_call_webhook_participant_joined(text, uuid)
  from public, anon, authenticated;
revoke all on function public.chat_call_webhook_participant_left(text, uuid)
  from public, anon, authenticated;
revoke all on function public.chat_livekit_removal_list_due(integer)
  from public, anon, authenticated;
revoke all on function public.chat_livekit_removal_ack(text, uuid)
  from public, anon, authenticated;
revoke all on function public.chat_livekit_removal_retry(text, uuid, text)
  from public, anon, authenticated;

grant execute on function public.chat_call_webhook_room_finished(text, text)
  to service_role;
grant execute on function public.chat_call_webhook_participant_joined(text, uuid)
  to service_role;
grant execute on function public.chat_call_webhook_participant_left(text, uuid)
  to service_role;
grant execute on function public.chat_livekit_removal_list_due(integer)
  to service_role;
grant execute on function public.chat_livekit_removal_ack(text, uuid)
  to service_role;
grant execute on function public.chat_livekit_removal_retry(text, uuid, text)
  to service_role;

notify pgrst, 'reload schema';

commit;
