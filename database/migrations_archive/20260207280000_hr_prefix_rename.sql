-- =====================================================
-- HR PREFIX RENAME MIGRATION
-- HR-Core tables → hr_core_*
-- HR+ tables     → hr_plus_*  (was hrplus_*)
-- =====================================================

-- =====================================================
-- PART 1: RENAME HR-CORE TABLES
-- =====================================================

-- Employee Core
ALTER TABLE IF EXISTS public.employees               RENAME TO hr_core_employees;
ALTER TABLE IF EXISTS public.employee_profiles        RENAME TO hr_core_employee_profiles;
ALTER TABLE IF EXISTS public.employee_employments     RENAME TO hr_core_employee_employments;
ALTER TABLE IF EXISTS public.employee_documents       RENAME TO hr_core_employee_documents;
ALTER TABLE IF EXISTS public.employee_change_log      RENAME TO hr_core_employee_change_log;
ALTER TABLE IF EXISTS public.employee_allowances      RENAME TO hr_core_employee_allowances;
ALTER TABLE IF EXISTS public.employee_work_schedules  RENAME TO hr_core_employee_work_schedules;

-- Legal Entities
ALTER TABLE IF EXISTS public.legal_entities           RENAME TO hr_core_legal_entities;

-- Leave & Time
ALTER TABLE IF EXISTS public.leave_types              RENAME TO hr_core_leave_types;
ALTER TABLE IF EXISTS public.leave_requests           RENAME TO hr_core_leave_requests;
ALTER TABLE IF EXISTS public.leave_balances           RENAME TO hr_core_leave_balances;
ALTER TABLE IF EXISTS public.time_entries             RENAME TO hr_core_time_entries;
ALTER TABLE IF EXISTS public.timesheet_uploads        RENAME TO hr_core_timesheet_uploads;
ALTER TABLE IF EXISTS public.overtime_balances        RENAME TO hr_core_overtime_balances;
ALTER TABLE IF EXISTS public.flextime_requests        RENAME TO hr_core_flextime_requests;

-- Contract & Employment
ALTER TABLE IF EXISTS public.contract_types           RENAME TO hr_core_contract_types;
ALTER TABLE IF EXISTS public.minijob_tracking         RENAME TO hr_core_minijob_tracking;

-- Payroll Core
ALTER TABLE IF EXISTS public.pay_grades               RENAME TO hr_core_pay_grades;
ALTER TABLE IF EXISTS public.salary_records           RENAME TO hr_core_salary_records;
ALTER TABLE IF EXISTS public.salary_adjustments       RENAME TO hr_core_salary_adjustments;

-- Assets
ALTER TABLE IF EXISTS public.asset_categories         RENAME TO hr_core_asset_categories;
ALTER TABLE IF EXISTS public.assets                   RENAME TO hr_core_assets;
ALTER TABLE IF EXISTS public.asset_assignments        RENAME TO hr_core_asset_assignments;

-- Payroll Light (new tables from previous migration)
ALTER TABLE IF EXISTS public.payroll_profiles            RENAME TO hr_core_payroll_profiles;
ALTER TABLE IF EXISTS public.payroll_profile_de          RENAME TO hr_core_payroll_profile_de;
ALTER TABLE IF EXISTS public.pay_periods                 RENAME TO hr_core_pay_periods;
ALTER TABLE IF EXISTS public.payroll_inputs              RENAME TO hr_core_payroll_inputs;
ALTER TABLE IF EXISTS public.payroll_input_lines         RENAME TO hr_core_payroll_input_lines;
ALTER TABLE IF EXISTS public.payroll_approvals           RENAME TO hr_core_payroll_approvals;
ALTER TABLE IF EXISTS public.payroll_input_codes         RENAME TO hr_core_payroll_input_codes;
ALTER TABLE IF EXISTS public.time_aggregates_monthly     RENAME TO hr_core_time_aggregates_monthly;
ALTER TABLE IF EXISTS public.absence_aggregates_monthly  RENAME TO hr_core_absence_aggregates_monthly;
ALTER TABLE IF EXISTS public.validation_rules            RENAME TO hr_core_validation_rules;
ALTER TABLE IF EXISTS public.payroll_validation_results  RENAME TO hr_core_payroll_validation_results;
ALTER TABLE IF EXISTS public.datev_targets               RENAME TO hr_core_datev_targets;
ALTER TABLE IF EXISTS public.datev_code_mappings         RENAME TO hr_core_datev_code_mappings;
ALTER TABLE IF EXISTS public.integration_endpoints       RENAME TO hr_core_integration_endpoints;
ALTER TABLE IF EXISTS public.export_runs                 RENAME TO hr_core_export_runs;
ALTER TABLE IF EXISTS public.export_files                RENAME TO hr_core_export_files;
ALTER TABLE IF EXISTS public.export_errors               RENAME TO hr_core_export_errors;

-- =====================================================
-- PART 2: RENAME HR+ TABLES (hrplus_ → hr_plus_)
-- =====================================================

ALTER TABLE IF EXISTS public.hrplus_recruiting_pipelines           RENAME TO hr_plus_recruiting_pipelines;
ALTER TABLE IF EXISTS public.hrplus_candidates                     RENAME TO hr_plus_candidates;
ALTER TABLE IF EXISTS public.hrplus_candidate_activities           RENAME TO hr_plus_candidate_activities;
ALTER TABLE IF EXISTS public.hrplus_candidate_documents            RENAME TO hr_plus_candidate_documents;
ALTER TABLE IF EXISTS public.hrplus_capability_definitions         RENAME TO hr_plus_capability_definitions;
ALTER TABLE IF EXISTS public.hrplus_capability_grants              RENAME TO hr_plus_capability_grants;
ALTER TABLE IF EXISTS public.hrplus_checklist_templates            RENAME TO hr_plus_checklist_templates;
ALTER TABLE IF EXISTS public.hrplus_checklist_template_items       RENAME TO hr_plus_checklist_template_items;
ALTER TABLE IF EXISTS public.hrplus_employee_checklists            RENAME TO hr_plus_employee_checklists;
ALTER TABLE IF EXISTS public.hrplus_employee_checklist_items       RENAME TO hr_plus_employee_checklist_items;
ALTER TABLE IF EXISTS public.hrplus_qualification_catalog          RENAME TO hr_plus_qualification_catalog;
ALTER TABLE IF EXISTS public.hrplus_employee_qualifications        RENAME TO hr_plus_employee_qualifications;
ALTER TABLE IF EXISTS public.hrplus_training_sessions              RENAME TO hr_plus_training_sessions;
ALTER TABLE IF EXISTS public.hrplus_training_participants          RENAME TO hr_plus_training_participants;
ALTER TABLE IF EXISTS public.hrplus_collective_agreements          RENAME TO hr_plus_collective_agreements;
ALTER TABLE IF EXISTS public.hrplus_pay_grade_definitions          RENAME TO hr_plus_pay_grade_definitions;
ALTER TABLE IF EXISTS public.hrplus_pay_grade_versions             RENAME TO hr_plus_pay_grade_versions;
ALTER TABLE IF EXISTS public.hrplus_pay_grade_values               RENAME TO hr_plus_pay_grade_values;
ALTER TABLE IF EXISTS public.hrplus_employee_pay_assignments       RENAME TO hr_plus_employee_pay_assignments;
ALTER TABLE IF EXISTS public.hrplus_apprentice_data                RENAME TO hr_plus_apprentice_data;
ALTER TABLE IF EXISTS public.hrplus_internship_data                RENAME TO hr_plus_internship_data;
ALTER TABLE IF EXISTS public.hrplus_work_student_data              RENAME TO hr_plus_work_student_data;
ALTER TABLE IF EXISTS public.hrplus_temp_worker_data               RENAME TO hr_plus_temp_worker_data;
ALTER TABLE IF EXISTS public.hrplus_employee_assignments           RENAME TO hr_plus_employee_assignments;
ALTER TABLE IF EXISTS public.hrplus_contract_document_requirements RENAME TO hr_plus_contract_document_requirements;
ALTER TABLE IF EXISTS public.hrplus_employee_document_compliance   RENAME TO hr_plus_employee_document_compliance;

-- Also rename the capability_grant_log if it exists
ALTER TABLE IF EXISTS public.capability_grant_log RENAME TO hr_plus_capability_grant_log;

-- =====================================================
-- PART 3: RENAME VIEWS
-- =====================================================

DROP VIEW IF EXISTS public.v_payroll_export;
DROP VIEW IF EXISTS public.hrplus_v_employee_current_pay;

-- =====================================================
-- PART 4: RECREATE FUNCTIONS WITH NEW TABLE NAMES
-- =====================================================

-- 4a) aggregate_period_data
DROP FUNCTION IF EXISTS public.aggregate_period_data(uuid);
CREATE OR REPLACE FUNCTION public.aggregate_period_data(p_pay_period_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
  v_year int;
  v_month int;
  v_month_start date;
  v_month_end date;
BEGIN
  SELECT tenant_id, year, month INTO v_tenant_id, v_year, v_month
  FROM public.hr_core_pay_periods WHERE id = p_pay_period_id;

  IF v_tenant_id IS NULL THEN RETURN; END IF;

  v_month_start := make_date(v_year, v_month, 1);
  v_month_end := (v_month_start + interval '1 month' - interval '1 day')::date;

  -- Aggregate time entries
  INSERT INTO public.hr_core_time_aggregates_monthly (tenant_id, employee_id, year, month, code, quantity, unit)
  SELECT
    v_tenant_id,
    te.employee_id,
    v_year,
    v_month,
    COALESCE(te.entry_type, 'WORK'),
    SUM(te.worked_hours),
    'hours'
  FROM public.hr_core_time_entries te
  WHERE te.tenant_id = v_tenant_id
    AND te.entry_date BETWEEN v_month_start AND v_month_end
  GROUP BY te.employee_id, te.entry_type
  ON CONFLICT (employee_id, year, month, code) DO UPDATE
    SET quantity = EXCLUDED.quantity;

  -- Aggregate absence entries
  INSERT INTO public.hr_core_absence_aggregates_monthly (tenant_id, employee_id, year, month, code, quantity, unit)
  SELECT
    v_tenant_id,
    lr.employee_id,
    v_year,
    v_month,
    COALESCE(lt.code, 'OTHER_ABSENCE'),
    SUM(lr.days_count),
    'days'
  FROM public.hr_core_leave_requests lr
  JOIN public.hr_core_leave_types lt ON lt.id = lr.leave_type_id
  WHERE lr.tenant_id = v_tenant_id
    AND lr.status = 'APPROVED'
    AND lr.start_date <= v_month_end
    AND lr.end_date >= v_month_start
  GROUP BY lr.employee_id, lt.code
  ON CONFLICT (employee_id, year, month, code) DO UPDATE
    SET quantity = EXCLUDED.quantity;
END;
$$;
GRANT EXECUTE ON FUNCTION public.aggregate_period_data(uuid) TO authenticated;

-- 4b) get_my_expiring_qualifications
DROP FUNCTION IF EXISTS public.get_my_expiring_qualifications(int);
CREATE OR REPLACE FUNCTION public.get_my_expiring_qualifications(p_days_ahead int DEFAULT 90)
RETURNS TABLE (
  qualification_id uuid,
  qualification_name text,
  expiry_date date,
  days_remaining int,
  employee_id uuid,
  employee_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_employee_id uuid;
BEGIN
  SELECT e.id INTO v_employee_id
  FROM public.hr_core_employees e
  WHERE e.user_id = auth.uid()
  LIMIT 1;

  IF v_employee_id IS NULL THEN RETURN; END IF;

  RETURN QUERY
  SELECT
    eq.id,
    COALESCE(qc.name, eq.qualification_name),
    eq.expiry_date,
    (eq.expiry_date - CURRENT_DATE)::int,
    eq.employee_id,
    (e.first_name || ' ' || e.last_name)
  FROM public.hr_plus_employee_qualifications eq
  LEFT JOIN public.hr_plus_qualification_catalog qc ON qc.id = eq.qualification_id
  JOIN public.hr_core_employees e ON e.id = eq.employee_id
  WHERE eq.employee_id = v_employee_id
    AND eq.expiry_date IS NOT NULL
    AND eq.expiry_date <= (CURRENT_DATE + (p_days_ahead || ' days')::interval)
    AND eq.expiry_date >= CURRENT_DATE - interval '30 days'
  ORDER BY eq.expiry_date ASC;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_my_expiring_qualifications(int) TO authenticated;

-- 4c) seed_default_qualifications
DROP FUNCTION IF EXISTS public.seed_default_qualifications();
CREATE OR REPLACE FUNCTION public.seed_default_qualifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RETURN; END IF;

  INSERT INTO public.hr_plus_qualification_catalog (tenant_id, name, category, description, validity_months, is_safety_relevant)
  VALUES
    (v_tenant_id, 'Führerschein Klasse B', 'Führerscheine', 'Standard-PKW-Führerschein', NULL, true),
    (v_tenant_id, 'Führerschein Klasse C/CE', 'Führerscheine', 'LKW-Führerschein', 60, true),
    (v_tenant_id, 'Staplerführerschein', 'Führerscheine', 'Flurförderzeuge', 12, true),
    (v_tenant_id, 'Erste-Hilfe-Kurs', 'Sicherheit', 'Ersthelfer-Ausbildung', 24, true),
    (v_tenant_id, 'Betriebliche Sicherheitsunterweisung', 'Sicherheit', 'Jährliche Unterweisung nach ArbSchG', 12, true),
    (v_tenant_id, 'Brandschutzhelfer', 'Sicherheit', 'Brandschutzunterweisung', 24, true),
    (v_tenant_id, 'Datenschutz-Schulung', 'Compliance', 'DSGVO-Unterweisung', 12, false),
    (v_tenant_id, 'Arbeitssicherheit Grundkurs', 'Sicherheit', 'Grundlagen Arbeitssicherheit', 12, true)
  ON CONFLICT DO NOTHING;
END;
$$;
GRANT EXECUTE ON FUNCTION public.seed_default_qualifications() TO authenticated;

-- 4d) get_effective_pay_grade_values
DROP FUNCTION IF EXISTS public.get_effective_pay_grade_values(uuid, date);
CREATE OR REPLACE FUNCTION public.get_effective_pay_grade_values(
  p_employee_id uuid,
  p_reference_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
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
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    ca.code,
    ca.name,
    pgd.code,
    pgd.name,
    epa.experience_level,
    pgv.base_salary_monthly,
    pgv.weekly_hours,
    pgv.overtime_rate_50,
    pgv.overtime_rate_100,
    pgv.night_shift_allowance,
    pgv.vacation_days_base,
    pgv.bav_employer_contribution,
    pgver.effective_from
  FROM public.hr_plus_employee_pay_assignments epa
  JOIN public.hr_plus_pay_grade_definitions pgd ON pgd.id = epa.pay_grade_definition_id
  JOIN public.hr_plus_collective_agreements ca ON ca.id = pgd.collective_agreement_id
  JOIN public.hr_plus_pay_grade_versions pgver ON pgver.collective_agreement_id = ca.id
    AND pgver.effective_from <= p_reference_date
    AND (pgver.effective_to IS NULL OR pgver.effective_to >= p_reference_date)
    AND pgver.is_draft = false
  JOIN public.hr_plus_pay_grade_values pgv ON pgv.pay_grade_version_id = pgver.id
    AND pgv.pay_grade_definition_id = pgd.id
    AND pgv.experience_level = epa.experience_level
  WHERE epa.employee_id = p_employee_id
    AND epa.valid_from <= p_reference_date
    AND (epa.valid_to IS NULL OR epa.valid_to >= p_reference_date)
  ORDER BY pgver.effective_from DESC
  LIMIT 1;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_effective_pay_grade_values(uuid, date) TO authenticated;

-- 4e) seed_default_contract_types
DROP FUNCTION IF EXISTS public.seed_default_contract_types();
CREATE OR REPLACE FUNCTION public.seed_default_contract_types()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN RETURN; END IF;

  INSERT INTO public.hr_core_contract_types (tenant_id, code, name, category, employment_kind, default_weekly_hours, pay_type, min_vacation_days, rules_json)
  VALUES
    (v_tenant_id, 'VZ-STANDARD', 'Vollzeit Standard', 'STANDARD', 'FULL_TIME', 40, 'SALARY', 20, '{}'),
    (v_tenant_id, 'TZ-STANDARD', 'Teilzeit Standard', 'STANDARD', 'PART_TIME', 20, 'SALARY', 20, '{}'),
    (v_tenant_id, 'MINIJOB-520', 'Minijob (520€)', 'MINIJOB', 'MINIJOB', 10, 'HOURLY', 20, '{"max_monthly_earnings": 520}'),
    (v_tenant_id, 'WERKSTUDENT', 'Werkstudent', 'STUDENT', 'WORK_STUDENT', 20, 'HOURLY', 20, '{"max_weekly_hours_lecture": 20}'),
    (v_tenant_id, 'AZUBI-STANDARD', 'Ausbildung Standard', 'TRAINING', 'APPRENTICE', 40, 'TRAINING', 20, '{}'),
    (v_tenant_id, 'PRAKTIKUM-PFLICHT', 'Pflichtpraktikum', 'INTERNSHIP', 'INTERNSHIP', 40, 'UNPAID', 0, '{"is_mandatory": true}'),
    (v_tenant_id, 'PRAKTIKUM-FREIWILLIG', 'Freiwilliges Praktikum', 'INTERNSHIP', 'INTERNSHIP', 40, 'HOURLY', 20, '{"is_mandatory": false}'),
    (v_tenant_id, 'LEIHARBEIT', 'Leih-/Zeitarbeit', 'AGENCY', 'TEMP_WORKER', 40, 'HOURLY', 20, '{}')
  ON CONFLICT DO NOTHING;
END;
$$;
GRANT EXECUTE ON FUNCTION public.seed_default_contract_types() TO authenticated;

-- 4f) check_employment_limits
DROP FUNCTION IF EXISTS public.check_employment_limits(uuid);
CREATE OR REPLACE FUNCTION public.check_employment_limits(p_employee_id uuid)
RETURNS TABLE (
  warning_type text,
  message text,
  severity text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
  v_employment record;
  v_contract_type record;
  v_minijob record;
BEGIN
  FOR v_employment IN
    SELECT ee.*, ct.employment_kind AS ct_kind, ct.rules_json
    FROM public.hr_core_employee_employments ee
    LEFT JOIN public.hr_core_contract_types ct ON ct.id = ee.contract_type_id
    WHERE ee.employee_id = p_employee_id
      AND ee.valid_from <= CURRENT_DATE
      AND (ee.valid_to IS NULL OR ee.valid_to >= CURRENT_DATE)
  LOOP
    -- Minijob earnings check
    IF v_employment.employment_kind = 'MINIJOB' OR v_employment.ct_kind = 'MINIJOB' THEN
      SELECT * INTO v_minijob
      FROM public.hr_core_minijob_tracking
      WHERE employee_id = p_employee_id
        AND year_month = to_char(CURRENT_DATE, 'YYYY-MM');

      IF v_minijob IS NOT NULL AND v_minijob.monthly_earnings > 520 THEN
        warning_type := 'MINIJOB_LIMIT';
        message := format('Minijob-Grenze überschritten: %.2f € (max 520 €)', v_minijob.monthly_earnings);
        severity := 'ERROR';
        RETURN NEXT;
      ELSIF v_minijob IS NOT NULL AND v_minijob.monthly_earnings > 450 THEN
        warning_type := 'MINIJOB_WARNING';
        message := format('Minijob nähert sich Grenze: %.2f €', v_minijob.monthly_earnings);
        severity := 'WARNING';
        RETURN NEXT;
      END IF;
    END IF;

    -- Limited term check
    IF v_employment.is_limited_term AND v_employment.contract_end_date IS NOT NULL THEN
      IF v_employment.contract_end_date <= CURRENT_DATE + interval '30 days' THEN
        warning_type := 'CONTRACT_EXPIRING';
        message := format('Befristeter Vertrag endet am %s', v_employment.contract_end_date);
        severity := 'WARNING';
        RETURN NEXT;
      END IF;
    END IF;
  END LOOP;
END;
$$;
GRANT EXECUTE ON FUNCTION public.check_employment_limits(uuid) TO authenticated;

-- =====================================================
-- PART 5: RECREATE VIEW v_payroll_export
-- =====================================================

CREATE OR REPLACE VIEW public.hr_core_v_payroll_export AS
SELECT
  e.id AS employee_id,
  e.employee_number,
  e.first_name,
  e.last_name,
  e.email,
  e.job_title,
  e.birth_date,
  e.nationality,
  e.bank_iban,
  e.bank_bic,
  e.bank_name,
  e.bank_account_holder,
  e.social_security_number,
  e.tax_id,
  e.tax_class,
  e.church_tax,
  e.health_insurance_type,
  e.health_insurance_name,
  e.health_insurance_number,
  e.children_count,
  ee.employment_kind,
  ee.weekly_hours,
  ee.pay_type,
  ee.hourly_rate,
  ee.monthly_salary,
  ee.is_limited_term,
  ee.contract_end_date,
  le.name AS legal_entity_name,
  le.registration_no AS legal_entity_registration_no,
  pgd.code AS pay_grade_code,
  pgd.name AS pay_grade_name,
  epa.experience_level,
  pgv.base_salary_monthly,
  pgv.weekly_hours AS pay_grade_weekly_hours,
  pgv.vacation_days_base,
  e.vwl_participation,
  e.vwl_employer_amount,
  e.vwl_employee_amount,
  e.vwl_contract_number,
  e.vwl_bank_name,
  e.pension_participation,
  e.pension_employee_contribution,
  e.company_car,
  e.company_car_type,
  e.company_car_license_plate,
  e.company_car_taxation_method,
  e.company_car_list_price,
  e.company_car_distance_km,
  d.name AS department_name,
  l.name AS location_name,
  cc.code AS cost_center_code,
  cc.name AS cost_center_name,
  ep.address_line1,
  ep.postal_code,
  ep.city,
  ep.country_code,
  e.tenant_id
FROM public.hr_core_employees e
LEFT JOIN public.hr_core_employee_profiles ep ON ep.employee_id = e.id
LEFT JOIN public.hr_core_employee_employments ee ON ee.employee_id = e.id
  AND ee.valid_from <= CURRENT_DATE
  AND (ee.valid_to IS NULL OR ee.valid_to >= CURRENT_DATE)
LEFT JOIN public.hr_core_legal_entities le ON le.id = ee.legal_entity_id
LEFT JOIN public.departments d ON d.id = COALESCE(ee.department_id, e.department_id)
LEFT JOIN public.locations l ON l.id = COALESCE(ee.location_id, e.location_id)
LEFT JOIN public.cost_centers cc ON cc.id = e.cost_center_id
LEFT JOIN public.hr_plus_employee_pay_assignments epa ON epa.employee_id = e.id
  AND epa.valid_from <= CURRENT_DATE
  AND (epa.valid_to IS NULL OR epa.valid_to >= CURRENT_DATE)
LEFT JOIN public.hr_plus_pay_grade_definitions pgd ON pgd.id = epa.pay_grade_definition_id
LEFT JOIN public.hr_plus_pay_grade_versions pgver ON pgver.collective_agreement_id = pgd.collective_agreement_id
  AND pgver.effective_from <= CURRENT_DATE
  AND (pgver.effective_to IS NULL OR pgver.effective_to >= CURRENT_DATE)
  AND pgver.is_draft = false
LEFT JOIN public.hr_plus_pay_grade_values pgv ON pgv.pay_grade_version_id = pgver.id
  AND pgv.pay_grade_definition_id = pgd.id
  AND pgv.experience_level = epa.experience_level
WHERE e.is_active = true;

-- =====================================================
-- PART 6: RECREATE RLS POLICIES WITH CROSS-TABLE REFS
-- =====================================================

-- Payroll Input Lines (references hr_core_payroll_inputs)
DROP POLICY IF EXISTS payroll_input_lines_read ON public.hr_core_payroll_input_lines;
DROP POLICY IF EXISTS payroll_input_lines_write ON public.hr_core_payroll_input_lines;

CREATE POLICY payroll_input_lines_read ON public.hr_core_payroll_input_lines
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY payroll_input_lines_write ON public.hr_core_payroll_input_lines
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

-- Payroll Approvals (references hr_core_payroll_inputs)
DROP POLICY IF EXISTS payroll_approvals_read ON public.hr_core_payroll_approvals;
DROP POLICY IF EXISTS payroll_approvals_write ON public.hr_core_payroll_approvals;

CREATE POLICY payroll_approvals_read ON public.hr_core_payroll_approvals
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY payroll_approvals_write ON public.hr_core_payroll_approvals
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

-- Export Files (references hr_core_export_runs)
DROP POLICY IF EXISTS export_files_read ON public.hr_core_export_files;
DROP POLICY IF EXISTS export_files_write ON public.hr_core_export_files;

CREATE POLICY export_files_read ON public.hr_core_export_files
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY export_files_write ON public.hr_core_export_files
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

-- Export Errors (references hr_core_export_runs)
DROP POLICY IF EXISTS export_errors_read ON public.hr_core_export_errors;
DROP POLICY IF EXISTS export_errors_write ON public.hr_core_export_errors;

CREATE POLICY export_errors_read ON public.hr_core_export_errors
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY export_errors_write ON public.hr_core_export_errors
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.hr_core_export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

-- =====================================================
-- PART 7: UPDATE CUSTOM FIELD ENTITY KEY REFERENCES
-- =====================================================

UPDATE public.custom_field_values SET record_id = record_id; -- no-op, just ensure table accessible
UPDATE public.custom_fields SET entity_key = 'hr_core_employees' WHERE entity_key = 'employees';

-- =====================================================
-- PART 8: FIX ALL FUNCTIONS STILL REFERENCING public.employees
-- Dynamically finds and replaces the old table name in all
-- public functions that still reference the pre-rename name.
-- =====================================================

-- PART 8a: Fix functions referencing public.employees
DO $$
DECLARE
  r RECORD;
  func_def TEXT;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND p.prosrc LIKE '%public.employees %'
  LOOP
    func_def := pg_get_functiondef(r.oid);
    func_def := replace(func_def, 'public.employees ', 'public.hr_core_employees ');
    EXECUTE func_def;
    RAISE NOTICE 'Updated function % to use hr_core_employees', r.proname;
  END LOOP;
END $$;

-- PART 8b: Fix ALL functions referencing any old (non-prefixed) table names
DO $$
DECLARE
  r RECORD;
  func_def TEXT;
  old_names TEXT[] := ARRAY[
    'employee_allowances', 'employee_change_log', 'employee_clothing_sizes',
    'employee_documents', 'employee_employments', 'employee_profiles',
    'employee_work_schedules', 'salary_records', 'salary_adjustments',
    'pay_grades', 'contract_types', 'legal_entities', 'time_entries',
    'time_aggregates_monthly', 'leave_requests', 'leave_balances',
    'leave_types', 'absence_aggregates_monthly', 'overtime_balances',
    'flextime_requests', 'timesheet_uploads', 'asset_categories',
    'assets', 'asset_assignments', 'pay_periods', 'payroll_profiles',
    'payroll_profile_de', 'payroll_input_codes', 'payroll_inputs',
    'payroll_input_lines', 'payroll_approvals', 'payroll_validation_results',
    'minijob_tracking', 'validation_rules', 'datev_targets',
    'datev_code_mappings', 'integration_endpoints', 'export_runs',
    'export_files', 'export_errors', 'notifications', 'reminders'
  ];
  old_name TEXT;
  changed BOOLEAN;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
  LOOP
    func_def := pg_get_functiondef(r.oid);
    changed := FALSE;

    FOREACH old_name IN ARRAY old_names LOOP
      IF func_def LIKE '%public.' || old_name || '%'
        AND func_def NOT LIKE '%hr_core_' || old_name || '%'
        AND func_def NOT LIKE '%hr_plus_' || old_name || '%'
      THEN
        func_def := replace(func_def, 'public.' || old_name, 'public.hr_core_' || old_name);
        changed := TRUE;
      END IF;
    END LOOP;

    IF changed THEN
      EXECUTE func_def;
      RAISE NOTICE 'Updated function % to use hr_core_ prefixed tables', r.proname;
    END IF;
  END LOOP;
END $$;
