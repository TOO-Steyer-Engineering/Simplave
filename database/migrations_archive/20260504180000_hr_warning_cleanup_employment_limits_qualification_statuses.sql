-- SDHWC: db-lint Warning-Bereinigung (HR klein)
-- check_employment_limits(uuid, text): v_weekly_hours wurde selektiert, nie gelesen (20260207260000).
-- update_qualification_statuses(): ungenutzte DECLARE rec (20260207290000).

begin;

-- Overload mit (uuid, text) — unveränderte Signatur und Logik, nur ungenutzte Variable entfernt.
create or replace function public.check_employment_limits(
  p_employee_id uuid,
  p_year_month text default to_char(current_date, 'YYYY-MM')
)
returns table (
  warning_type text,
  warning_message text,
  current_value numeric,
  limit_value numeric,
  severity text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contract_code text;
  v_monthly_limit numeric;
  v_actual_hours numeric;
  v_actual_earnings numeric;
begin
  select ct.code, ct.monthly_limit
  into v_contract_code, v_monthly_limit
  from public.hr_core_employee_employments ee
  left join public.hr_core_contract_types ct on ct.id = ee.contract_type_id
  where ee.employee_id = p_employee_id
    and ee.valid_from <= current_date
    and (ee.valid_to is null or ee.valid_to >= current_date)
  order by ee.valid_from desc
  limit 1;

  if v_contract_code = 'MINIJOB' then
    select coalesce(actual_earnings, 0), coalesce(actual_hours, 0)
    into v_actual_earnings, v_actual_hours
    from public.hr_core_minijob_tracking
    where employee_id = p_employee_id and year_month = p_year_month;

    if v_actual_earnings >= v_monthly_limit * 0.9 then
      return query select
        'MINIJOB_LIMIT'::text,
        'Minijob-Entgeltgrenze fast erreicht'::text,
        v_actual_earnings,
        v_monthly_limit,
        case when v_actual_earnings >= v_monthly_limit then 'ERROR' else 'WARNING' end;
    end if;
  end if;

  if v_contract_code = 'WORK_STUDENT' then
    select sum(worked_hours)
    into v_actual_hours
    from public.hr_core_time_entries
    where employee_id = p_employee_id
      and to_char(entry_date, 'YYYY-MM') = p_year_month;

    if v_actual_hours / 4 > 20 then
      return query select
        'WORK_STUDENT_HOURS'::text,
        'Werkstudent: Durchschnittliche Wochenstunden überschritten'::text,
        v_actual_hours / 4,
        20::numeric,
        'WARNING'::text;
    end if;
  end if;

  return;
end;
$$;

grant execute on function public.check_employment_limits(uuid, text) to authenticated;

create or replace function public.update_qualification_statuses()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_count integer := 0;
  tmp_count integer := 0;
begin
  update public.hr_plus_employee_qualifications
  set status = 'EXPIRING',
      updated_at = now()
  where status = 'VALID'
    and expires_at is not null
    and expires_at <= current_date + interval '90 days'
    and expires_at > current_date;
  get diagnostics updated_count = row_count;

  update public.hr_plus_employee_qualifications
  set status = 'EXPIRED',
      updated_at = now()
  where status in ('VALID', 'EXPIRING')
    and expires_at is not null
    and expires_at < current_date;
  get diagnostics tmp_count = row_count;
  updated_count := updated_count + tmp_count;

  return updated_count;
end;
$$;

grant execute on function public.update_qualification_statuses() to authenticated;

commit;
