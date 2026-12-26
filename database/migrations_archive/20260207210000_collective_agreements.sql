-- =====================================================
-- COLLECTIVE AGREEMENTS / TARIFVERTRÄGE
-- Comprehensive tariff management with versioning
-- =====================================================

-- =====================================================
-- PART 1: Collective Agreements (Tarifverträge)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.collective_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL, -- z.B. "TVöD", "IG Metall Bayern", "Haustarif"
  name text NOT NULL,
  description text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, code)
);

CREATE INDEX IF NOT EXISTS idx_collective_agreements_tenant ON public.collective_agreements(tenant_id);

-- =====================================================
-- PART 2: Pay Grade Definitions (Entgeltgruppen-Definitionen)
-- These define the structure (E1-E15, etc.) without values
-- =====================================================

CREATE TABLE IF NOT EXISTS public.pay_grade_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  collective_agreement_id uuid NOT NULL REFERENCES public.collective_agreements(id) ON DELETE CASCADE,
  code text NOT NULL, -- z.B. "E1", "E2", "E13"
  name text NOT NULL, -- z.B. "Entgeltgruppe 1"
  level int NOT NULL DEFAULT 1, -- Für Sortierung
  description text,
  min_qualification text, -- z.B. "Ungelernt", "Facharbeiter", "Master"
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE(collective_agreement_id, code)
);

CREATE INDEX IF NOT EXISTS idx_pay_grade_definitions_agreement ON public.pay_grade_definitions(collective_agreement_id);

-- =====================================================
-- PART 3: Pay Grade Versions (Entgeltgruppen-Versionen)
-- Each version has an effective_from date
-- =====================================================

CREATE TABLE IF NOT EXISTS public.pay_grade_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  collective_agreement_id uuid NOT NULL REFERENCES public.collective_agreements(id) ON DELETE CASCADE,
  version_name text NOT NULL, -- z.B. "2026-01", "Tariferhöhung 2026"
  effective_from date NOT NULL, -- Ab wann gilt diese Version
  effective_to date, -- NULL = aktuell gültig (wird bei neuer Version gesetzt)
  notes text, -- z.B. "Tariferhöhung um 3%"
  is_draft boolean DEFAULT true, -- Entwurf oder bereits aktiv
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  approved_by uuid REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_pay_grade_versions_agreement ON public.pay_grade_versions(collective_agreement_id);
CREATE INDEX IF NOT EXISTS idx_pay_grade_versions_effective ON public.pay_grade_versions(effective_from);

-- =====================================================
-- PART 4: Pay Grade Values (Entgeltgruppen-Werte)
-- Actual values for each grade in each version
-- =====================================================

CREATE TABLE IF NOT EXISTS public.pay_grade_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  pay_grade_version_id uuid NOT NULL REFERENCES public.pay_grade_versions(id) ON DELETE CASCADE,
  pay_grade_definition_id uuid NOT NULL REFERENCES public.pay_grade_definitions(id) ON DELETE CASCADE,
  
  -- Grundgehalt
  base_salary_monthly numeric(10,2), -- Monatsgehalt
  base_salary_hourly numeric(8,4), -- Stundenlohn (für Stundenlöhner)
  
  -- Erfahrungsstufen (optional, je nach Tarif)
  experience_level int DEFAULT 1, -- Stufe 1-6 o.ä.
  years_required int DEFAULT 0, -- Berufsjahre für diese Stufe
  
  -- Zuschläge (in Prozent oder absolut)
  overtime_surcharge_percent numeric(5,2) DEFAULT 25, -- Überstundenzuschlag %
  overtime_surcharge_night_percent numeric(5,2) DEFAULT 50, -- Überstunden nachts %
  night_surcharge_percent numeric(5,2) DEFAULT 25, -- Nachtzuschlag %
  sunday_surcharge_percent numeric(5,2) DEFAULT 50, -- Sonntagszuschlag %
  holiday_surcharge_percent numeric(5,2) DEFAULT 100, -- Feiertagszuschlag %
  
  -- Sonderzahlungen
  christmas_bonus_months numeric(4,2) DEFAULT 0, -- Weihnachtsgeld in Monatsgehältern
  vacation_bonus_months numeric(4,2) DEFAULT 0, -- Urlaubsgeld in Monatsgehältern
  annual_bonus_months numeric(4,2) DEFAULT 0, -- 13. Gehalt o.ä.
  
  -- Urlaubstage
  vacation_days_base int DEFAULT 30, -- Grundurlaubstage
  vacation_days_additional int DEFAULT 0, -- Zusatzurlaub (z.B. für Schichtarbeit)
  
  -- Arbeitszeit
  weekly_hours numeric(4,2) DEFAULT 40, -- Wochenstunden laut Tarif
  
  -- Sonstiges
  pension_contribution_percent numeric(5,2) DEFAULT 0, -- Betriebliche Altersvorsorge %
  
  created_at timestamptz DEFAULT now(),
  UNIQUE(pay_grade_version_id, pay_grade_definition_id, experience_level)
);

CREATE INDEX IF NOT EXISTS idx_pay_grade_values_version ON public.pay_grade_values(pay_grade_version_id);
CREATE INDEX IF NOT EXISTS idx_pay_grade_values_definition ON public.pay_grade_values(pay_grade_definition_id);

-- =====================================================
-- PART 5: Employee Pay Grade Assignments
-- Links employees to pay grades (with history)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.employee_pay_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  pay_grade_definition_id uuid NOT NULL REFERENCES public.pay_grade_definitions(id) ON DELETE CASCADE,
  experience_level int DEFAULT 1, -- Aktuelle Erfahrungsstufe
  valid_from date NOT NULL,
  valid_to date, -- NULL = aktuell
  notes text,
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_employee_pay_assignments_employee ON public.employee_pay_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_pay_assignments_grade ON public.employee_pay_assignments(pay_grade_definition_id);

-- =====================================================
-- PART 6: Function to get effective pay grade values
-- Returns the values valid for a specific date
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_effective_pay_grade_values(
  p_employee_id uuid,
  p_reference_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE(
  pay_grade_code text,
  pay_grade_name text,
  experience_level int,
  base_salary_monthly numeric,
  base_salary_hourly numeric,
  overtime_surcharge_percent numeric,
  night_surcharge_percent numeric,
  sunday_surcharge_percent numeric,
  holiday_surcharge_percent numeric,
  christmas_bonus_months numeric,
  vacation_bonus_months numeric,
  vacation_days_base int,
  weekly_hours numeric,
  version_name text,
  effective_from date
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    pgd.code,
    pgd.name,
    epa.experience_level,
    pgv.base_salary_monthly,
    pgv.base_salary_hourly,
    pgv.overtime_surcharge_percent,
    pgv.night_surcharge_percent,
    pgv.sunday_surcharge_percent,
    pgv.holiday_surcharge_percent,
    pgv.christmas_bonus_months,
    pgv.vacation_bonus_months,
    pgv.vacation_days_base,
    pgv.weekly_hours,
    pver.version_name,
    pver.effective_from
  FROM public.employee_pay_assignments epa
  JOIN public.pay_grade_definitions pgd ON pgd.id = epa.pay_grade_definition_id
  JOIN public.pay_grade_versions pver ON pver.collective_agreement_id = pgd.collective_agreement_id
    AND pver.effective_from <= p_reference_date
    AND (pver.effective_to IS NULL OR pver.effective_to >= p_reference_date)
    AND pver.is_draft = false
  JOIN public.pay_grade_values pgv ON pgv.pay_grade_version_id = pver.id
    AND pgv.pay_grade_definition_id = pgd.id
    AND pgv.experience_level = epa.experience_level
  WHERE epa.employee_id = p_employee_id
    AND epa.valid_from <= p_reference_date
    AND (epa.valid_to IS NULL OR epa.valid_to >= p_reference_date)
  ORDER BY pver.effective_from DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- PART 7: View for current pay grade overview
-- =====================================================

CREATE OR REPLACE VIEW public.v_employee_current_pay AS
SELECT 
  e.id AS employee_id,
  e.first_name,
  e.last_name,
  e.employee_number,
  epa.experience_level,
  epa.valid_from AS assignment_from,
  pgd.code AS pay_grade_code,
  pgd.name AS pay_grade_name,
  ca.code AS agreement_code,
  ca.name AS agreement_name
FROM public.employees e
LEFT JOIN public.employee_pay_assignments epa ON epa.employee_id = e.id
  AND epa.valid_from <= CURRENT_DATE
  AND (epa.valid_to IS NULL OR epa.valid_to >= CURRENT_DATE)
LEFT JOIN public.pay_grade_definitions pgd ON pgd.id = epa.pay_grade_definition_id
LEFT JOIN public.collective_agreements ca ON ca.id = pgd.collective_agreement_id
WHERE e.is_active = true;

-- =====================================================
-- PART 8: RLS Policies
-- =====================================================

ALTER TABLE public.collective_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_grade_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_grade_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_grade_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_pay_assignments ENABLE ROW LEVEL SECURITY;

-- Collective Agreements
CREATE POLICY collective_agreements_tenant ON public.collective_agreements
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Pay Grade Definitions
CREATE POLICY pay_grade_definitions_tenant ON public.pay_grade_definitions
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Pay Grade Versions
CREATE POLICY pay_grade_versions_tenant ON public.pay_grade_versions
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Pay Grade Values
CREATE POLICY pay_grade_values_tenant ON public.pay_grade_values
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Employee Pay Assignments (workers can view own)
CREATE POLICY employee_pay_assignments_own_or_tenant ON public.employee_pay_assignments
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY employee_pay_assignments_tenant_write ON public.employee_pay_assignments
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- =====================================================
-- PART 9: Grants
-- =====================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.collective_agreements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pay_grade_definitions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pay_grade_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pay_grade_values TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_pay_assignments TO authenticated;
GRANT SELECT ON public.v_employee_current_pay TO authenticated;
