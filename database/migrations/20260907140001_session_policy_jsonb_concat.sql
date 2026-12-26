-- json || json existiert in Postgres nicht; || gilt für jsonb.
-- touch_session_activity / get_my_session_policy concatinierten json-Werte
-- und scheiterten bei jedem Seitenaufruf.
-- File: 20260907140001_session_policy_jsonb_concat.sql (vorher 20260907140000, Nummer kollidierte mit der DATEV-Migration)
--
-- Idempotent.

begin;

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
      return (v_eval::jsonb || v_policy::jsonb)::json;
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

  return (v_eval::jsonb || v_policy::jsonb)::json;
end;
$$;

grant execute on function public.touch_session_activity() to authenticated;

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

  return (
    v_policy::jsonb
    || v_eval::jsonb
    || jsonb_build_object(
      'session_started_at', v_session_started,
      'last_activity_at', v_last_activity
    )
  )::json;
end;
$$;

grant execute on function public.get_my_session_policy() to authenticated;

commit;
