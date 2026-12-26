-- Angemeldet bleiben: 48 Stunden ab der letzten Nutzung (jede Nutzung verlängert wieder auf 48 h),
-- spätestens nach 30 Tagen neu anmelden. Vorher: 45 Min. ohne Nutzung bzw. 10 h nach Anmeldung,
-- was am Handy jeden Tag eine neue Anmeldung bedeutete.

alter table public.installation_settings
  alter column session_inactivity_default_minutes set default 2880,
  alter column session_inactivity_max_minutes set default 2880,
  alter column session_timebox_default_hours set default 720,
  alter column session_timebox_max_hours set default 720;

update public.installation_settings
set session_inactivity_max_minutes = greatest(session_inactivity_max_minutes, 2880),
    session_inactivity_default_minutes = 2880,
    session_timebox_max_hours = greatest(session_timebox_max_hours, 720),
    session_timebox_default_hours = 720,
    updated_at = now()
where singleton = true;

-- Firmen-eigene kürzere Werte zurück auf den neuen Standard.
update public.tenant_settings
set session_inactivity_minutes = null,
    session_timebox_hours = null
where coalesce(session_inactivity_minutes, 0) < 2880
   or coalesce(session_timebox_hours, 0) < 720;

create or replace function public.get_installation_session_bounds() returns json
    language sql stable security definer
    set search_path to 'public'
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
      'inactivity_default_minutes', 2880,
      'inactivity_min_minutes', 15,
      'inactivity_max_minutes', 2880,
      'timebox_default_hours', 720,
      'timebox_min_hours', 4,
      'timebox_max_hours', 720
    )
  );
$$;
