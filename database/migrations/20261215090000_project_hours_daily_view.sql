-- Projektstunden je Mitarbeiter und Tag aus beiden Quellen:
--   * direkt aufs Projekt gebuchte Zeiteinträge (hr_core_time_entries.project_id)
--   * gestempelte Projektabschnitte (hr_core_work_session_segments, segment_type PROJECT)
-- Das Buchen eines gestempelten Tages schreibt nur eine Tageszeile ohne Projekt; ohne diese Sicht
-- fehlten gestempelte Stunden in Projektliste, Budget-Balken und Dashboard-Kachel.
-- Gibt es für Mitarbeiter, Tag und Projekt eine direkte Buchung, zählt nur diese.
-- security_invoker: die Zeilenrechte der Grundtabellen gelten unverändert.

create or replace view public.project_hours_daily
with (security_invoker = true) as
with direct as (
  select te.tenant_id, te.project_id, te.employee_id, te.entry_date as work_date,
         sum(te.worked_hours)::numeric as hours
  from public.hr_core_time_entries te
  where te.project_id is not null
  group by te.tenant_id, te.project_id, te.employee_id, te.entry_date
),
stamped as (
  select s.tenant_id, s.project_id, s.employee_id, w.work_date,
         round((sum(extract(epoch from (s.ended_at - s.started_at))) / 3600.0)::numeric, 2) as hours
  from public.hr_core_work_session_segments s
  join public.hr_core_work_sessions w on w.id = s.session_id
  where s.segment_type = 'PROJECT'
    and s.project_id is not null
    and s.ended_at is not null
  group by s.tenant_id, s.project_id, s.employee_id, w.work_date
)
select d.tenant_id, d.project_id, d.employee_id, d.work_date, d.hours, 'direct'::text as source
from direct d
union all
select s.tenant_id, s.project_id, s.employee_id, s.work_date, s.hours, 'stamped'::text as source
from stamped s
where not exists (
  select 1 from direct d
  where d.employee_id = s.employee_id and d.work_date = s.work_date and d.project_id = s.project_id
);

comment on view public.project_hours_daily is
  'Projektstunden je Mitarbeiter/Tag: direkte Projektbuchungen plus gestempelte Projektabschnitte.';

grant select on public.project_hours_daily to authenticated;
