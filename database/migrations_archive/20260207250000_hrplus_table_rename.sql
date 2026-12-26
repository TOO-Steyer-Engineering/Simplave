-- =====================================================
-- HR+ TABLE RENAME MIGRATION
-- Renames all HR+ tables to use hrplus_ prefix
-- for better identification and organization
-- =====================================================

-- =====================================================
-- PART 1: Rename Recruiting Tables (HR+)
-- =====================================================

ALTER TABLE IF EXISTS public.recruiting_pipelines 
  RENAME TO hrplus_recruiting_pipelines;

ALTER TABLE IF EXISTS public.candidates 
  RENAME TO hrplus_candidates;

ALTER TABLE IF EXISTS public.candidate_activities 
  RENAME TO hrplus_candidate_activities;

ALTER TABLE IF EXISTS public.candidate_documents 
  RENAME TO hrplus_candidate_documents;

-- =====================================================
-- PART 2: Rename Capability Tables (HR+)
-- =====================================================

ALTER TABLE IF EXISTS public.capability_definitions 
  RENAME TO hrplus_capability_definitions;

ALTER TABLE IF EXISTS public.capability_grants 
  RENAME TO hrplus_capability_grants;

-- =====================================================
-- PART 3: Rename Onboarding/Offboarding Tables (HR+)
-- =====================================================

ALTER TABLE IF EXISTS public.checklist_templates 
  RENAME TO hrplus_checklist_templates;

ALTER TABLE IF EXISTS public.checklist_template_items 
  RENAME TO hrplus_checklist_template_items;

ALTER TABLE IF EXISTS public.employee_checklists 
  RENAME TO hrplus_employee_checklists;

ALTER TABLE IF EXISTS public.employee_checklist_items 
  RENAME TO hrplus_employee_checklist_items;

-- =====================================================
-- PART 4: Rename Qualifications & Training Tables (HR+)
-- =====================================================

ALTER TABLE IF EXISTS public.qualification_catalog 
  RENAME TO hrplus_qualification_catalog;

ALTER TABLE IF EXISTS public.employee_qualifications 
  RENAME TO hrplus_employee_qualifications;

ALTER TABLE IF EXISTS public.training_sessions 
  RENAME TO hrplus_training_sessions;

ALTER TABLE IF EXISTS public.training_participants 
  RENAME TO hrplus_training_participants;

-- =====================================================
-- PART 5: Rename Tariff/Collective Agreement Tables (HR+)
-- =====================================================

ALTER TABLE IF EXISTS public.collective_agreements 
  RENAME TO hrplus_collective_agreements;

ALTER TABLE IF EXISTS public.pay_grade_definitions 
  RENAME TO hrplus_pay_grade_definitions;

ALTER TABLE IF EXISTS public.pay_grade_versions 
  RENAME TO hrplus_pay_grade_versions;

ALTER TABLE IF EXISTS public.pay_grade_values 
  RENAME TO hrplus_pay_grade_values;

ALTER TABLE IF EXISTS public.employee_pay_assignments 
  RENAME TO hrplus_employee_pay_assignments;

-- =====================================================
-- PART 6: Rename Views if they exist (HR+)
-- =====================================================

ALTER VIEW IF EXISTS public.v_employee_current_pay 
  RENAME TO hrplus_v_employee_current_pay;

-- =====================================================
-- PART 7: Update RPC Functions to use new table names
-- =====================================================

-- Update get_my_expiring_qualifications function
CREATE OR REPLACE FUNCTION public.get_my_expiring_qualifications(p_days_ahead int DEFAULT 90)
RETURNS TABLE (
  qualification_id uuid,
  qualification_name text,
  category text,
  expires_at date,
  days_remaining int,
  is_safety_relevant boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_employee_id uuid;
BEGIN
  -- Get employee for current user
  SELECT e.id INTO v_employee_id
  FROM public.employees e
  WHERE e.user_id = auth.uid()
  LIMIT 1;
  
  IF v_employee_id IS NULL THEN
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT 
    eq.id,
    qc.name,
    qc.category,
    eq.expires_at,
    (eq.expires_at - CURRENT_DATE)::int,
    COALESCE(eq.is_safety_relevant, false)
  FROM public.hrplus_employee_qualifications eq
  JOIN public.hrplus_qualification_catalog qc ON qc.id = eq.qualification_id
  WHERE eq.employee_id = v_employee_id
    AND eq.expires_at IS NOT NULL
    AND eq.expires_at <= (CURRENT_DATE + p_days_ahead)
    AND eq.expires_at >= CURRENT_DATE
    AND eq.status IN ('VALID', 'EXPIRING')
  ORDER BY eq.expires_at ASC;
END;
$$;

-- Update seed_default_qualifications function
CREATE OR REPLACE FUNCTION public.seed_default_qualifications()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();
  
  IF v_tenant_id IS NULL THEN
    RETURN;
  END IF;
  
  -- Führerscheinkontrolle
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'FUEHRERSCHEIN', 'Führerscheinkontrolle', 'LICENSE_CHECK', 12, 2, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'FUEHRERSCHEIN'
  );
  
  -- Erste-Hilfe-Kurs
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'ERSTE_HILFE', 'Erste-Hilfe-Kurs (Ersthelfer)', 'CERTIFICATE', 24, 3, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'ERSTE_HILFE'
  );
  
  -- Jährliche Sicherheitsunterweisung
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'SICHERHEIT_ALLG', 'Jährliche Sicherheitsunterweisung', 'INSTRUCTION', 12, 2, true, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'SICHERHEIT_ALLG'
  );
  
  -- Brandschutzunterweisung
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'BRANDSCHUTZ', 'Brandschutzunterweisung', 'INSTRUCTION', 12, 2, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'BRANDSCHUTZ'
  );
  
  -- Datenschutz-Unterweisung
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'DATENSCHUTZ', 'Datenschutz-Unterweisung (DSGVO)', 'INSTRUCTION', 12, 2, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'DATENSCHUTZ'
  );
  
  -- Arbeitsschutzbelehrung
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'ARBEITSSCHUTZ', 'Arbeitsschutzbelehrung', 'INSTRUCTION', 12, 2, true, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'ARBEITSSCHUTZ'
  );
  
  -- Gabelstapler-Führerschein
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'STAPLER', 'Gabelstapler-Führerschein', 'CERTIFICATE', 36, 3, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'STAPLER'
  );
  
  -- Kranführerschein
  INSERT INTO public.hrplus_qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'KRAN', 'Kranführerschein', 'CERTIFICATE', 36, 3, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.hrplus_qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'KRAN'
  );
  
END;
$$;

-- Update get_effective_pay_grade_values function if it exists
DROP FUNCTION IF EXISTS public.get_effective_pay_grade_values(uuid, date);
CREATE OR REPLACE FUNCTION public.get_effective_pay_grade_values(
  p_employee_id uuid,
  p_reference_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  base_salary_monthly numeric,
  base_salary_hourly numeric,
  overtime_surcharge_25 numeric,
  overtime_surcharge_50 numeric,
  overtime_surcharge_100 numeric,
  night_surcharge numeric,
  sunday_surcharge numeric,
  holiday_surcharge numeric,
  vacation_days int,
  christmas_bonus_months numeric,
  vacation_bonus numeric,
  other_annual_bonus numeric,
  pension_contribution_percent numeric,
  version_name text,
  effective_from date
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    pgv.base_salary_monthly,
    pgv.base_salary_hourly,
    pgv.overtime_surcharge_25,
    pgv.overtime_surcharge_50,
    pgv.overtime_surcharge_100,
    pgv.night_surcharge,
    pgv.sunday_surcharge,
    pgv.holiday_surcharge,
    pgv.vacation_days,
    pgv.christmas_bonus_months,
    pgv.vacation_bonus,
    pgv.other_annual_bonus,
    pgv.pension_contribution_percent,
    pv.version_name,
    pv.effective_from
  FROM public.hrplus_employee_pay_assignments epa
  JOIN public.hrplus_pay_grade_definitions pgd ON pgd.id = epa.pay_grade_definition_id
  JOIN public.hrplus_pay_grade_versions pv ON pv.collective_agreement_id = pgd.collective_agreement_id
  JOIN public.hrplus_pay_grade_values pgv ON pgv.pay_grade_version_id = pv.id 
    AND pgv.pay_grade_definition_id = pgd.id
  WHERE epa.employee_id = p_employee_id
    AND epa.valid_from <= p_reference_date
    AND (epa.valid_to IS NULL OR epa.valid_to >= p_reference_date)
    AND pv.is_draft = false
    AND pv.effective_from <= p_reference_date
    AND (pv.effective_to IS NULL OR pv.effective_to >= p_reference_date)
  ORDER BY pv.effective_from DESC
  LIMIT 1;
END;
$$;

-- =====================================================
-- PART 8: Re-create RLS policies with new table names
-- =====================================================

-- Qualifications policies
DROP POLICY IF EXISTS employee_qualifications_tenant_read ON public.hrplus_employee_qualifications;
DROP POLICY IF EXISTS employee_qualifications_hr_write ON public.hrplus_employee_qualifications;
DROP POLICY IF EXISTS employee_qualifications_hr_update ON public.hrplus_employee_qualifications;
DROP POLICY IF EXISTS employee_qualifications_hr_delete ON public.hrplus_employee_qualifications;

CREATE POLICY hrplus_employee_qualifications_tenant_read 
  ON public.hrplus_employee_qualifications FOR SELECT 
  USING (tenant_id = public.current_tenant_id());

CREATE POLICY hrplus_employee_qualifications_hr_write 
  ON public.hrplus_employee_qualifications FOR INSERT 
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'hr')
    )
  );

CREATE POLICY hrplus_employee_qualifications_hr_update 
  ON public.hrplus_employee_qualifications FOR UPDATE 
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'hr')
    )
  );

CREATE POLICY hrplus_employee_qualifications_hr_delete 
  ON public.hrplus_employee_qualifications FOR DELETE 
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'hr')
    )
  );

-- Training policies
DROP POLICY IF EXISTS training_sessions_hr_plus_read ON public.hrplus_training_sessions;
DROP POLICY IF EXISTS training_sessions_hr_plus_write ON public.hrplus_training_sessions;

CREATE POLICY hrplus_training_sessions_read 
  ON public.hrplus_training_sessions FOR SELECT 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );

CREATE POLICY hrplus_training_sessions_write 
  ON public.hrplus_training_sessions FOR ALL 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );

DROP POLICY IF EXISTS training_participants_hr_plus_read ON public.hrplus_training_participants;
DROP POLICY IF EXISTS training_participants_hr_plus_write ON public.hrplus_training_participants;

CREATE POLICY hrplus_training_participants_read 
  ON public.hrplus_training_participants FOR SELECT 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );

CREATE POLICY hrplus_training_participants_write 
  ON public.hrplus_training_participants FOR ALL 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );

-- =====================================================
-- PART 9: Update v_payroll_export view
-- Note: The v_payroll_export view will be updated separately
-- after all columns are verified to exist
-- =====================================================

-- Drop old view to recreate with new table names
DROP VIEW IF EXISTS public.v_payroll_export;
