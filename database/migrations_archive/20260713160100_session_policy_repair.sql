-- Repair: 20260626120000 was duplicated (finance_free_contacts + session_policy).
-- Only finance_free_contacts ran; session policy columns/RPCs were never applied.

-- ============================================================================
-- Session policy: installation bounds, tenant overrides, activity tracking
-- ============================================================================

alter table public.installation_settings
  add column if not exists session_inactivity_default_minutes integer not null default 45,
  add column if not exists session_inactivity_min_minutes integer not null default 15,
  add column if not exists session_inactivity_max_minutes integer not null default 480,
  add column if not exists session_timebox_default_hours integer not null default 10,
  add column if not exists session_timebox_min_hours integer not null default 4,
  add column if not exists session_timebox_max_hours integer not null default 24;

alter table public.installation_settings
  drop constraint if exists installation_settings_session_inactivity_bounds_check;
alter table public.installation_settings
  add constraint installation_settings_session_inactivity_bounds_check check (
    session_inactivity_min_minutes >= 1
    and session_inactivity_max_minutes >= session_inactivity_min_minutes
    and session_inactivity_default_minutes between session_inactivity_min_minutes and session_inactivity_max_minutes
  );

alter table public.installation_settings
  drop constraint if exists installation_settings_session_timebox_bounds_check;
alter table public.installation_settings
  add constraint installation_settings_session_timebox_bounds_check check (
    session_timebox_min_hours >= 1
    and session_timebox_max_hours >= session_timebox_min_hours
    and session_timebox_default_hours between session_timebox_min_hours and session_timebox_max_hours
  );

alter table public.tenant_settings
  add column if not exists session_inactivity_minutes integer,
  add column if not exists session_timebox_hours integer;

alter table public.profiles
  add column if not exists last_activity_at timestamptz,
  add column if not exists session_started_at timestamptz;


-- ---------------------------------------------------------------------------
-- Internal: clamp integer
-- ---------------------------------------------------------------------------
create or replace function public.clamp_int(p_value integer, p_min integer, p_max integer)
returns integer
language sql
immutable
as $$
  select greatest(p_min, least(p_max, p_value));
$$;


-- ---------------------------------------------------------------------------
-- Installation session bounds (defaults + min/max)
-- ---------------------------------------------------------------------------
create or replace function public.get_installation_session_bounds()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select json_build_object(
        'inactivity_default_minutes', session_inactivity_default_minutes,
        'inactivity_min_minutes', session_inactivity_min_minutes,
        'inactivity_max_minutes', session_inactivity_max_minutes,
        'timebox_default_hours', session_timebox_default_hours,
        'timebox_min_hours', session_timebox_min_hours,
        'timebox_max_hours', session_timebox_max_hours
      )
      from public.installation_settings
      where singleton = true
      limit 1
    ),
    json_build_object(
      'inactivity_default_minutes', 45,
      'inactivity_min_minutes', 15,
      'inactivity_max_minutes', 480,
      'timebox_default_hours', 10,
      'timebox_min_hours', 4,
      'timebox_max_hours', 24
    )
  );
$$;

grant execute on function public.get_installation_session_bounds() to authenticated;


-- ---------------------------------------------------------------------------
-- Effective session policy for a tenant (clamped to installation bounds)
-- ---------------------------------------------------------------------------
create or replace function public.get_effective_session_policy(p_tenant_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_bounds json;
  v_inactivity_default integer;
  v_inactivity_min integer;
  v_inactivity_max integer;
  v_timebox_default integer;
  v_timebox_min integer;
  v_timebox_max integer;
  v_tenant_inactivity integer;
  v_tenant_timebox integer;
begin
  v_bounds := public.get_installation_session_bounds();
  v_inactivity_default := (v_bounds->>'inactivity_default_minutes')::integer;
  v_inactivity_min := (v_bounds->>'inactivity_min_minutes')::integer;
  v_inactivity_max := (v_bounds->>'inactivity_max_minutes')::integer;
  v_timebox_default := (v_bounds->>'timebox_default_hours')::integer;
  v_timebox_min := (v_bounds->>'timebox_min_hours')::integer;
  v_timebox_max := (v_bounds->>'timebox_max_hours')::integer;

  select ts.session_inactivity_minutes, ts.session_timebox_hours
  into v_tenant_inactivity, v_tenant_timebox
  from public.tenant_settings ts
  where ts.tenant_id = p_tenant_id;

  return json_build_object(
    'inactivity_minutes', public.clamp_int(
      coalesce(v_tenant_inactivity, v_inactivity_default),
      v_inactivity_min,
      v_inactivity_max
    ),
    'timebox_hours', public.clamp_int(
      coalesce(v_tenant_timebox, v_timebox_default),
      v_timebox_min,
      v_timebox_max
    ),
    'inactivity_min_minutes', v_inactivity_min,
    'inactivity_max_minutes', v_inactivity_max,
    'timebox_min_hours', v_timebox_min,
    'timebox_max_hours', v_timebox_max,
    'warning_minutes', 3
  );
end;
$$;

grant execute on function public.get_effective_session_policy(uuid) to authenticated;


-- ---------------------------------------------------------------------------
-- Session expiry evaluation (shared logic)
-- ---------------------------------------------------------------------------
create or replace function public.evaluate_session_expiry(
  p_last_activity_at timestamptz,
  p_session_started_at timestamptz,
  p_inactivity_minutes integer,
  p_timebox_hours integer
)
returns json
language plpgsql
stable
as $$
declare
  v_now timestamptz := now();
  v_inactivity_deadline timestamptz;
  v_timebox_deadline timestamptz;
  v_seconds_inactivity integer;
  v_seconds_timebox integer;
  v_reason text := null;
begin
  if p_last_activity_at is null or p_session_started_at is null then
    return json_build_object(
      'expired', false,
      'reason', null,
      'seconds_until_inactivity', p_inactivity_minutes * 60,
      'seconds_until_timebox', p_timebox_hours * 3600
    );
  end if;

  v_inactivity_deadline := p_last_activity_at + make_interval(mins => p_inactivity_minutes);
  v_timebox_deadline := p_session_started_at + make_interval(hours => p_timebox_hours);

  v_seconds_inactivity := greatest(0, floor(extract(epoch from (v_inactivity_deadline - v_now)))::integer);
  v_seconds_timebox := greatest(0, floor(extract(epoch from (v_timebox_deadline - v_now)))::integer);

  if v_now >= v_inactivity_deadline then
    v_reason := 'inactivity';
  elsif v_now >= v_timebox_deadline then
    v_reason := 'timebox';
  end if;

  return json_build_object(
    'expired', v_reason is not null,
    'reason', v_reason,
    'seconds_until_inactivity', v_seconds_inactivity,
    'seconds_until_timebox', v_seconds_timebox
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- Init session timestamps on login
-- ---------------------------------------------------------------------------
create or replace function public.init_session_activity()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  update public.profiles
  set last_activity_at = now(),
      session_started_at = now(),
      updated_at = now()
  where id = v_user_id;
end;
$$;

grant execute on function public.init_session_activity() to authenticated;


-- ---------------------------------------------------------------------------
-- Touch activity + return policy / expiry (debounced update: max 1/min)
-- ---------------------------------------------------------------------------
create or replace function public.touch_session_activity()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_last_activity timestamptz;
  v_session_started timestamptz;
  v_policy json;
  v_inactivity_minutes integer;
  v_timebox_hours integer;
  v_eval json;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select p.last_activity_at, p.session_started_at, public.current_tenant_id()
  into v_last_activity, v_session_started, v_tenant_id
  from public.profiles p
  where p.id = v_user_id;

  if v_tenant_id is null then
    select coalesce(p.active_tenant_id, p.tenant_id)
    into v_tenant_id
    from public.profiles p
    where p.id = v_user_id;
  end if;

  if v_tenant_id is null then
    return json_build_object('expired', false, 'reason', null);
  end if;

  v_policy := public.get_effective_session_policy(v_tenant_id);
  v_inactivity_minutes := (v_policy->>'inactivity_minutes')::integer;
  v_timebox_hours := (v_policy->>'timebox_hours')::integer;

  if v_last_activity is null or v_session_started is null then
    update public.profiles
    set last_activity_at = now(),
        session_started_at = now(),
        updated_at = now()
    where id = v_user_id;
    v_last_activity := now();
    v_session_started := now();
  else
    v_eval := public.evaluate_session_expiry(
      v_last_activity,
      v_session_started,
      v_inactivity_minutes,
      v_timebox_hours
    );

    if (v_eval->>'expired')::boolean then
      return v_eval || v_policy;
    end if;

    if v_last_activity < now() - interval '1 minute' then
      update public.profiles
      set last_activity_at = now(),
          updated_at = now()
      where id = v_user_id;
      v_last_activity := now();
    end if;
  end if;

  v_eval := public.evaluate_session_expiry(
    v_last_activity,
    v_session_started,
    v_inactivity_minutes,
    v_timebox_hours
  );

  return v_eval || v_policy;
end;
$$;

grant execute on function public.touch_session_activity() to authenticated;


-- ---------------------------------------------------------------------------
-- Current user's effective policy (read-only, for UI)
-- ---------------------------------------------------------------------------
create or replace function public.get_my_session_policy()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_policy json;
  v_last_activity timestamptz;
  v_session_started timestamptz;
  v_eval json;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select coalesce(p.active_tenant_id, p.tenant_id), p.last_activity_at, p.session_started_at
  into v_tenant_id, v_last_activity, v_session_started
  from public.profiles p
  where p.id = v_user_id;

  if v_tenant_id is null then
    return json_build_object('inactivity_minutes', 45, 'timebox_hours', 10, 'warning_minutes', 3);
  end if;

  v_policy := public.get_effective_session_policy(v_tenant_id);
  v_eval := public.evaluate_session_expiry(
    v_last_activity,
    v_session_started,
    (v_policy->>'inactivity_minutes')::integer,
    (v_policy->>'timebox_hours')::integer
  );

  return v_policy || v_eval || json_build_object(
    'session_started_at', v_session_started,
    'last_activity_at', v_last_activity
  );
end;
$$;

grant execute on function public.get_my_session_policy() to authenticated;


-- ---------------------------------------------------------------------------
-- RPC: Installation session policy (admin only)
-- ---------------------------------------------------------------------------
create or replace function public.set_installation_session_policy(
  p_inactivity_default_minutes integer,
  p_inactivity_min_minutes integer,
  p_inactivity_max_minutes integer,
  p_timebox_default_hours integer,
  p_timebox_min_hours integer,
  p_timebox_max_hours integer
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_admin boolean;
begin
  if p_inactivity_min_minutes is null or p_inactivity_min_minutes < 1
     or p_inactivity_max_minutes is null or p_inactivity_max_minutes < p_inactivity_min_minutes
     or p_inactivity_default_minutes is null
     or p_inactivity_default_minutes < p_inactivity_min_minutes
     or p_inactivity_default_minutes > p_inactivity_max_minutes then
    raise exception 'Invalid inactivity bounds';
  end if;

  if p_timebox_min_hours is null or p_timebox_min_hours < 1
     or p_timebox_max_hours is null or p_timebox_max_hours < p_timebox_min_hours
     or p_timebox_default_hours is null
     or p_timebox_default_hours < p_timebox_min_hours
     or p_timebox_default_hours > p_timebox_max_hours then
    raise exception 'Invalid timebox bounds';
  end if;

  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = v_user_id
      and lower(r.name) in ('admin', 'it/admin', 'it_admin', 'gf')
  ) into v_is_admin;

  if not v_is_admin then
    raise exception 'Only admins may change the session policy';
  end if;

  insert into public.installation_settings (
    singleton,
    session_inactivity_default_minutes,
    session_inactivity_min_minutes,
    session_inactivity_max_minutes,
    session_timebox_default_hours,
    session_timebox_min_hours,
    session_timebox_max_hours
  )
  values (
    true,
    p_inactivity_default_minutes,
    p_inactivity_min_minutes,
    p_inactivity_max_minutes,
    p_timebox_default_hours,
    p_timebox_min_hours,
    p_timebox_max_hours
  )
  on conflict (singleton) do update
    set session_inactivity_default_minutes = excluded.session_inactivity_default_minutes,
        session_inactivity_min_minutes = excluded.session_inactivity_min_minutes,
        session_inactivity_max_minutes = excluded.session_inactivity_max_minutes,
        session_timebox_default_hours = excluded.session_timebox_default_hours,
        session_timebox_min_hours = excluded.session_timebox_min_hours,
        session_timebox_max_hours = excluded.session_timebox_max_hours,
        updated_at = now();

  return public.get_installation_session_bounds();
end;
$$;

grant execute on function public.set_installation_session_policy(integer, integer, integer, integer, integer, integer) to authenticated;
