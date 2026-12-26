-- Angemeldet bleiben: 72 Stunden ab der letzten Nutzung (jede Nutzung startet die Frist neu),
-- spätestens nach 30 Tagen neu anmelden. Vorher 48 h. Der Anmelde-Dienst (GoTrue) wird beim
-- Deploy mit denselben Werten abgeglichen (scripts/prod/ensure-gotrue-sessions.sh); bis dahin
-- beendete er Sitzungen schon nach 8 h ohne Nutzung bzw. 24 h.

alter table public.installation_settings
  alter column session_inactivity_default_minutes set default 4320,
  alter column session_inactivity_max_minutes set default 4320;

update public.installation_settings
set session_inactivity_max_minutes = greatest(session_inactivity_max_minutes, 4320),
    session_inactivity_default_minutes = 4320,
    updated_at = now()
where singleton = true;

update public.tenant_settings
set session_inactivity_minutes = null
where session_inactivity_minutes is not null
  and session_inactivity_minutes < 4320;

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
      'inactivity_default_minutes', 4320,
      'inactivity_min_minutes', 15,
      'inactivity_max_minutes', 4320,
      'timebox_default_hours', 720,
      'timebox_min_hours', 4,
      'timebox_max_hours', 720
    )
  );
$$;
