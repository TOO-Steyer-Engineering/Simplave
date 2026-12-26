-- SDHCP: HR+/Capability/Payroll RPCs an Tabellen-/Spaltennamen nach HR-Prefix-Rename und Basistabellen
-- (Beleg: 20260207280000_hr_prefix_rename.sql, 20260207210000_collective_agreements.sql, 20260207260000_contract_types_system.sql).

begin;

-- ---------------------------------------------------------------------------
-- 1) Capability: Tabellen heißen hr_plus_* (20260207250000 / 20260207280000),
--    Funktionen in 20260207120000 zeigten noch auf public.capability_*.
-- ---------------------------------------------------------------------------
create or replace function public.employee_has_capability(
  p_employee_id uuid,
  p_capability_code text,
  p_context_type text default null,
  p_context_id uuid default null
)
returns boolean
language plpgsql
security definer
stable
as $$
declare
  v_has_cap boolean;
begin
  select exists(
    select 1
    from public.hr_plus_capability_grants g
    join public.hr_plus_capability_definitions d on d.id = g.capability_id
    where g.employee_id = p_employee_id
      and d.code = p_capability_code
      and g.status = 'ACTIVE'
      and g.valid_from <= now()
      and (g.valid_until is null or g.valid_until > now())
      and (p_context_type is null or g.context_type is null or g.context_type = p_context_type)
      and (p_context_id is null or g.context_id is null or g.context_id = p_context_id)
  )
  into v_has_cap;

  return v_has_cap;
end;
$$;

create or replace function public.expire_capability_grants()
returns integer
language plpgsql
security definer
as $$
declare
  v_expired_count integer;
begin
  with expired as (
    update public.hr_plus_capability_grants
    set status = 'EXPIRED', updated_at = now()
    where status = 'ACTIVE'
      and valid_until is not null
      and valid_until < now()
    returning id, tenant_id
  )
  insert into public.hr_plus_capability_grant_log (tenant_id, grant_id, action, notes)
  select tenant_id, id, 'EXPIRED', 'Auto-expired by system'
  from expired;

  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$$;

grant execute on function public.employee_has_capability(uuid, text, text, uuid) to authenticated;
grant execute on function public.expire_capability_grants() to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Qualifikationen: hr_plus_employee_qualifications nutzt expires_at (20260207140000),
--    nicht qualification_name / expiry_date aus älteren Entwürfen.
-- ---------------------------------------------------------------------------
drop function if exists public.get_my_expiring_qualifications(int);

create or replace function public.get_my_expiring_qualifications(p_days_ahead int default 90)
returns table (
  qualification_id uuid,
  qualification_name text,
  expiry_date date,
  days_remaining int,
  employee_id uuid,
  employee_name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_employee_id uuid;
begin
  select e.id into v_employee_id
  from public.hr_core_employees e
  where e.user_id = auth.uid()
  limit 1;

  if v_employee_id is null then
    return;
  end if;

  return query
  select
    eq.id,
    qc.name,
    eq.expires_at,
    (eq.expires_at - current_date)::int,
    eq.employee_id,
    (e.first_name || ' ' || e.last_name)
  from public.hr_plus_employee_qualifications eq
  left join public.hr_plus_qualification_catalog qc on qc.id = eq.qualification_id
  join public.hr_core_employees e on e.id = eq.employee_id
  where eq.employee_id = v_employee_id
    and eq.expires_at is not null
    and eq.expires_at <= (current_date + (p_days_ahead || ' days')::interval)
    and eq.expires_at >= current_date - interval '30 days'
  order by eq.expires_at asc;
end;
$$;

grant execute on function public.get_my_expiring_qualifications(int) to authenticated;

-- Katalog: keine Spalte is_safety_relevant (siehe qualification_catalog 20260207140000); is_mandatory vorhanden.
create or replace function public.seed_default_qualifications()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
begin
  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    return;
  end if;

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Führerschein Klasse B', 'Führerscheine', 'Standard-PKW-Führerschein', null, false
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Führerschein Klasse B'
  );

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Führerschein Klasse C/CE', 'Führerscheine', 'LKW-Führerschein', 60, false
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Führerschein Klasse C/CE'
  );

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Staplerführerschein', 'Führerscheine', 'Flurförderzeuge', 12, false
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Staplerführerschein'
  );

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Erste-Hilfe-Kurs', 'Sicherheit', 'Ersthelfer-Ausbildung', 24, true
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Erste-Hilfe-Kurs'
  );

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Betriebliche Sicherheitsunterweisung', 'Sicherheit', 'Jährliche Unterweisung nach ArbSchG', 12, true
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Betriebliche Sicherheitsunterweisung'
  );

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Brandschutzhelfer', 'Sicherheit', 'Brandschutzunterweisung', 24, true
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Brandschutzhelfer'
  );

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Datenschutz-Schulung', 'Compliance', 'DSGVO-Unterweisung', 12, false
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Datenschutz-Schulung'
  );

  insert into public.hr_plus_qualification_catalog (
    tenant_id, name, category, description, validity_months, is_mandatory
  )
  select v_tenant_id, 'Arbeitssicherheit Grundkurs', 'Sicherheit', 'Grundlagen Arbeitssicherheit', 12, true
  where not exists (
    select 1 from public.hr_plus_qualification_catalog q
    where q.tenant_id = v_tenant_id and q.name = 'Arbeitssicherheit Grundkurs'
  );
end;
$$;

grant execute on function public.seed_default_qualifications() to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Pay grade: hr_plus_pay_grade_values Spalten aus 20260207210000 (pay_grade_values);
--    overtime_rate_* / night_shift_allowance / bav_* existieren dort nicht — Zuordnung auf reale Zuschlagsspalten.
-- ---------------------------------------------------------------------------
drop function if exists public.get_effective_pay_grade_values(uuid, date);

create or replace function public.get_effective_pay_grade_values(
  p_employee_id uuid,
  p_reference_date date default current_date
)
returns table (
  agreement_code text,
  agreement_name text,
  grade_code text,
  grade_name text,
  experience_level int,
  base_salary_monthly numeric,
  weekly_hours numeric,
  overtime_rate_50 numeric,
  overtime_rate_100 numeric,
  night_shift_allowance numeric,
  vacation_days_base int,
  bav_employer_contribution numeric,
  effective_from date
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  select
    ca.code,
    ca.name,
    pgd.code,
    pgd.name,
    epa.experience_level,
    pgv.base_salary_monthly,
    pgv.weekly_hours,
    pgv.overtime_surcharge_percent,
    pgv.overtime_surcharge_night_percent,
    pgv.night_surcharge_percent,
    pgv.vacation_days_base,
    pgv.pension_contribution_percent,
    pgver.effective_from
  from public.hr_plus_employee_pay_assignments epa
  join public.hr_plus_pay_grade_definitions pgd on pgd.id = epa.pay_grade_definition_id
  join public.hr_plus_collective_agreements ca on ca.id = pgd.collective_agreement_id
  join public.hr_plus_pay_grade_versions pgver on pgver.collective_agreement_id = ca.id
    and pgver.effective_from <= p_reference_date
    and (pgver.effective_to is null or pgver.effective_to >= p_reference_date)
    and pgver.is_draft = false
  join public.hr_plus_pay_grade_values pgv on pgv.pay_grade_version_id = pgver.id
    and pgv.pay_grade_definition_id = pgd.id
    and pgv.experience_level = epa.experience_level
  where epa.employee_id = p_employee_id
    and epa.valid_from <= p_reference_date
    and (epa.valid_to is null or epa.valid_to >= p_reference_date)
  order by pgver.effective_from desc
  limit 1;
end;
$$;

grant execute on function public.get_effective_pay_grade_values(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 4) Vertragstypen: hr_core_contract_types entspricht contract_types in 20260207260000
--    (keine Spalten employment_kind, min_vacation_days, rules_json — siehe dortige seed_default_contract_types).
-- ---------------------------------------------------------------------------
drop function if exists public.seed_default_contract_types();

create or replace function public.seed_default_contract_types()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
begin
  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    return;
  end if;

  insert into public.hr_core_contract_types (
    tenant_id, code, name, category,
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_entitlement_days, vacation_calculation,
    is_system
  )
  select v_tenant_id, 'FULL_TIME', 'Vollzeit', 'STANDARD',
    40, 48, 5, 'SALARY', 30, 'FULL', true
  where not exists (
    select 1 from public.hr_core_contract_types c
    where c.tenant_id = v_tenant_id and c.code = 'FULL_TIME'
  );

  insert into public.hr_core_contract_types (
    tenant_id, code, name, category,
    default_weekly_hours, max_weekly_hours, min_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    is_system
  )
  select v_tenant_id, 'PART_TIME', 'Teilzeit', 'STANDARD',
    20, 39, 1, 5, 'SALARY', 'PRORATA_HOURS', true
  where not exists (
    select 1 from public.hr_core_contract_types c
    where c.tenant_id = v_tenant_id and c.code = 'PART_TIME'
  );

  insert into public.hr_core_contract_types (
    tenant_id, code, name, category,
    max_weekly_hours, default_work_days,
    pay_type, monthly_limit, vacation_calculation,
    overtime_allowed, flextime_allowed,
    is_system
  )
  select v_tenant_id, 'MINIJOB', 'Minijob', 'STANDARD',
    10, 5, 'HOURLY', 538, 'PRORATA_HOURS',
    false, false, true
  where not exists (
    select 1 from public.hr_core_contract_types c
    where c.tenant_id = v_tenant_id and c.code = 'MINIJOB'
  );

  insert into public.hr_core_contract_types (
    tenant_id, code, name, category,
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    requires_student_status, overtime_allowed,
    is_system
  )
  select v_tenant_id, 'WORK_STUDENT', 'Werkstudent', 'STUDENT',
    15, 20, 5, 'HOURLY', 'PRORATA_HOURS',
    true, false, true
  where not exists (
    select 1 from public.hr_core_contract_types c
    where c.tenant_id = v_tenant_id and c.code = 'WORK_STUDENT'
  );

  insert into public.hr_core_contract_types (
    tenant_id, code, name, category,
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_entitlement_days, vacation_calculation,
    requires_training_plan, overtime_allowed, night_work_allowed,
    is_limited_term, is_system
  )
  select v_tenant_id, 'APPRENTICE', 'Auszubildende/r', 'TRAINEE',
    40, 40, 5, 'TRAINING', 25, 'FULL',
    true, false, false,
    true, true
  where not exists (
    select 1 from public.hr_core_contract_types c
    where c.tenant_id = v_tenant_id and c.code = 'APPRENTICE'
  );

  insert into public.hr_core_contract_types (
    tenant_id, code, name, category,
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    requires_supervisor, is_limited_term,
    is_system
  )
  select v_tenant_id, 'INTERNSHIP', 'Praktikum', 'TRAINEE',
    40, 40, 5, 'SALARY', 'PRORATA_DAYS',
    true, true, true
  where not exists (
    select 1 from public.hr_core_contract_types c
    where c.tenant_id = v_tenant_id and c.code = 'INTERNSHIP'
  );

  insert into public.hr_core_contract_types (
    tenant_id, code, name, category,
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    is_limited_term, is_system
  )
  select v_tenant_id, 'TEMP_WORKER', 'Leiharbeit/Zeitarbeit', 'EXTERNAL',
    40, 48, 5, 'HOURLY', 'FULL',
    true, true
  where not exists (
    select 1 from public.hr_core_contract_types c
    where c.tenant_id = v_tenant_id and c.code = 'TEMP_WORKER'
  );
end;
$$;

grant execute on function public.seed_default_contract_types() to authenticated;

-- hr_core_contract_types: employment_kind gibt es nicht; Abgleich Minijob über ct.code (20260207260000).
drop function if exists public.check_employment_limits(uuid);

create or replace function public.check_employment_limits(p_employee_id uuid)
returns table (
  warning_type text,
  message text,
  severity text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_employment record;
  v_minijob record;
begin
  for v_employment in
    select ee.*, ct.code as ct_code
    from public.hr_core_employee_employments ee
    left join public.hr_core_contract_types ct on ct.id = ee.contract_type_id
    where ee.employee_id = p_employee_id
      and ee.valid_from <= current_date
      and (ee.valid_to is null or ee.valid_to >= current_date)
  loop
    if v_employment.employment_kind = 'MINIJOB' or v_employment.ct_code = 'MINIJOB' then
      select * into v_minijob
      from public.hr_core_minijob_tracking
      where employee_id = p_employee_id
        and year_month = to_char(current_date, 'YYYY-MM');

      if v_minijob is not null and coalesce(v_minijob.actual_earnings, 0) > 520 then
        warning_type := 'MINIJOB_LIMIT';
        message := format(
          'Minijob-Grenze überschritten: %s € (max 520 €)',
          to_char(round(coalesce(v_minijob.actual_earnings, 0)::numeric, 2), 'FM999999990.00')
        );
        severity := 'ERROR';
        return next;
      elsif v_minijob is not null and coalesce(v_minijob.actual_earnings, 0) > 450 then
        warning_type := 'MINIJOB_WARNING';
        message := format(
          'Minijob nähert sich Grenze: %s €',
          to_char(round(coalesce(v_minijob.actual_earnings, 0)::numeric, 2), 'FM999999990.00')
        );
        severity := 'WARNING';
        return next;
      end if;
    end if;

    if v_employment.is_limited_term and v_employment.contract_end_date is not null then
      if v_employment.contract_end_date <= current_date + interval '30 days' then
        warning_type := 'CONTRACT_EXPIRING';
        message := format('Befristeter Vertrag endet am %s', v_employment.contract_end_date);
        severity := 'WARNING';
        return next;
      end if;
    end if;
  end loop;
end;
$$;

grant execute on function public.check_employment_limits(uuid) to authenticated;

commit;
