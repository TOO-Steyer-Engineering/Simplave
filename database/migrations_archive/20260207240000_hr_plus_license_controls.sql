-- =====================================================
-- PART 1: HR+ License Check Function
-- =====================================================

-- Function to check if current tenant has HR+ enabled
CREATE OR REPLACE FUNCTION public.has_module(p_module_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
  v_enabled boolean;
BEGIN
  v_tenant_id := public.current_tenant_id();
  
  IF v_tenant_id IS NULL THEN
    RETURN false;
  END IF;
  
  SELECT is_enabled INTO v_enabled
  FROM public.entitlements
  WHERE tenant_id = v_tenant_id
    AND module_key = p_module_key
    AND is_enabled = true
    AND valid_from <= now()
    AND (valid_until IS NULL OR valid_until >= now());
    
  RETURN COALESCE(v_enabled, false);
END;
$$;

-- Convenience function for HR+
CREATE OR REPLACE FUNCTION public.has_hr_plus()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT public.has_module('hr_plus');
$$;

GRANT EXECUTE ON FUNCTION public.has_module(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_hr_plus() TO authenticated;

-- =====================================================
-- PART 2: Extended Employee Qualifications
-- =====================================================

-- Add fields for controls/checks
ALTER TABLE public.employee_qualifications 
  ADD COLUMN IF NOT EXISTS control_type text CHECK (control_type IN ('INITIAL', 'RENEWAL', 'ANNUAL_CHECK', 'INSTRUCTION'));

ALTER TABLE public.employee_qualifications 
  ADD COLUMN IF NOT EXISTS conducted_by_employee_id uuid REFERENCES public.employees(id);

ALTER TABLE public.employee_qualifications 
  ADD COLUMN IF NOT EXISTS conducted_by_name text; -- For external conductors

ALTER TABLE public.employee_qualifications 
  ADD COLUMN IF NOT EXISTS conducted_at timestamptz;

ALTER TABLE public.employee_qualifications 
  ADD COLUMN IF NOT EXISTS next_due_date date; -- Next scheduled check/renewal

ALTER TABLE public.employee_qualifications 
  ADD COLUMN IF NOT EXISTS is_safety_relevant boolean DEFAULT false;

-- =====================================================
-- PART 3: Default Qualification Categories (Seed)
-- =====================================================

-- Standard qualifications for German HR context
-- These will be inserted if they don't exist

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
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'FUEHRERSCHEIN', 'Führerscheinkontrolle', 'LICENSE_CHECK', 12, 2, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'FUEHRERSCHEIN'
  );
  
  -- Erste-Hilfe-Kurs
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'ERSTE_HILFE', 'Erste-Hilfe-Kurs (Ersthelfer)', 'CERTIFICATE', 24, 3, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'ERSTE_HILFE'
  );
  
  -- Jährliche Sicherheitsunterweisung
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'SICHERHEIT_ALLG', 'Jährliche Sicherheitsunterweisung', 'INSTRUCTION', 12, 2, true, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'SICHERHEIT_ALLG'
  );
  
  -- Brandschutzunterweisung
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'BRANDSCHUTZ', 'Brandschutzunterweisung', 'INSTRUCTION', 12, 2, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'BRANDSCHUTZ'
  );
  
  -- Datenschutz-Unterweisung
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'DATENSCHUTZ', 'Datenschutz-Unterweisung (DSGVO)', 'INSTRUCTION', 12, 2, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'DATENSCHUTZ'
  );
  
  -- Arbeitsschutzbelehrung
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'ARBEITSSCHUTZ', 'Arbeitsschutzbelehrung', 'INSTRUCTION', 12, 2, true, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'ARBEITSSCHUTZ'
  );
  
  -- Gabelstapler-Führerschein
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'STAPLER', 'Gabelstapler-Führerschein', 'CERTIFICATE', 36, 3, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'STAPLER'
  );
  
  -- Kranführerschein
  INSERT INTO public.qualification_catalog (
    tenant_id, code, name, category, validity_months, reminder_months, 
    is_mandatory, is_active
  )
  SELECT v_tenant_id, 'KRAN', 'Kranführerschein', 'CERTIFICATE', 36, 3, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.qualification_catalog 
    WHERE tenant_id = v_tenant_id AND code = 'KRAN'
  );
  
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_default_qualifications() TO authenticated;

-- =====================================================
-- PART 4: Function to get expiring qualifications for current user
-- =====================================================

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
  FROM public.employee_qualifications eq
  JOIN public.qualification_catalog qc ON qc.id = eq.qualification_id
  WHERE eq.employee_id = v_employee_id
    AND eq.expires_at IS NOT NULL
    AND eq.expires_at <= (CURRENT_DATE + p_days_ahead)
    AND eq.expires_at >= CURRENT_DATE
    AND eq.status IN ('VALID', 'EXPIRING')
  ORDER BY eq.expires_at ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_expiring_qualifications(int) TO authenticated;

-- =====================================================
-- PART 5: Update RLS for employee_qualifications
-- Employees can view their own, HR+ can edit all
-- =====================================================

-- Drop existing policies
DROP POLICY IF EXISTS employee_qualifications_tenant_read ON public.employee_qualifications;
DROP POLICY IF EXISTS employee_qualifications_tenant_write ON public.employee_qualifications;

-- New policies
-- Everyone in tenant can read all qualifications
CREATE POLICY employee_qualifications_tenant_read 
  ON public.employee_qualifications FOR SELECT 
  USING (tenant_id = public.current_tenant_id());

-- Only users with hr role can write
CREATE POLICY employee_qualifications_hr_write 
  ON public.employee_qualifications FOR INSERT 
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'hr')
    )
  );

CREATE POLICY employee_qualifications_hr_update 
  ON public.employee_qualifications FOR UPDATE 
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'hr')
    )
  );

CREATE POLICY employee_qualifications_hr_delete 
  ON public.employee_qualifications FOR DELETE 
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid()
        AND r.name IN ('admin', 'hr')
    )
  );

-- =====================================================
-- PART 6: HR+ restricted RLS for tables
-- These tables require hr_plus entitlement to access
-- =====================================================

-- Training sessions require HR+
DROP POLICY IF EXISTS training_sessions_tenant_read ON public.training_sessions;
DROP POLICY IF EXISTS training_sessions_tenant_write ON public.training_sessions;

CREATE POLICY training_sessions_hr_plus_read 
  ON public.training_sessions FOR SELECT 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );

CREATE POLICY training_sessions_hr_plus_write 
  ON public.training_sessions FOR ALL 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );

-- Training participants require HR+
DROP POLICY IF EXISTS training_participants_tenant_read ON public.training_participants;
DROP POLICY IF EXISTS training_participants_tenant_write ON public.training_participants;

CREATE POLICY training_participants_hr_plus_read 
  ON public.training_participants FOR SELECT 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );

CREATE POLICY training_participants_hr_plus_write 
  ON public.training_participants FOR ALL 
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_hr_plus() = true
  );
