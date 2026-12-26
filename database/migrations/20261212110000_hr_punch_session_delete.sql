-- Gestempelte Zeile löschen (Dezember 2026)
-- File: 20261212110000_hr_punch_session_delete.sql
--
-- Bisher ließen sich nur manuell eingetragene Zeilen löschen. Wer versehentlich gestempelt hat
-- (z. B. Testeintrag), konnte die Zeile nur bearbeiten. Jetzt darf jede Person ihre eigenen,
-- abgeschlossenen Zeilen löschen (gestempelt oder manuell); die laufende Sitzung nicht. Danach
-- wird der Tag neu gebucht, wie beim manuellen Löschen.
--
-- Idempotent.

begin;

create or replace function public.hr_punch_session_delete(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_employee_id uuid;
  v_work_date date;
  v_ended_at timestamptz;
begin
  select s.employee_id, s.work_date, s.ended_at
    into v_employee_id, v_work_date, v_ended_at
    from public.hr_core_work_sessions s
   where s.id = p_session_id;

  if v_employee_id is null then
    raise exception 'PUNCH_SESSION_NOT_FOUND';
  end if;

  -- Nur eigene Zeilen (wie hr_punch_manual_delete).
  if not exists (
    select 1 from public.hr_core_employees e
     where e.id = v_employee_id and e.user_id = auth.uid()
  ) then
    raise exception 'PUNCH_FORBIDDEN';
  end if;

  if v_ended_at is null then
    raise exception 'PUNCH_SESSION_STILL_OPEN';
  end if;

  delete from public.hr_core_work_sessions where id = p_session_id;

  begin
    perform public.hr_punch_book_day(v_employee_id, v_work_date);
  exception
    when raise_exception then
      if sqlerrm not in ('PUNCH_SESSION_STILL_OPEN', 'PUNCH_NOTHING_TO_BOOK') then
        raise;
      end if;
  end;
end;
$$;

revoke all on function public.hr_punch_session_delete(uuid) from public;
grant execute on function public.hr_punch_session_delete(uuid) to authenticated;

commit;
