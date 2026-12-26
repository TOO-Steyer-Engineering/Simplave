-- =====================================================
-- PART 1: Extended Employee Payroll Data
-- =====================================================

-- Vermögenswirksame Leistungen (VWL)
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS vwl_participation boolean DEFAULT false;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS vwl_employer_amount numeric(8,2) DEFAULT 0; -- AG-Anteil
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS vwl_employee_amount numeric(8,2) DEFAULT 0; -- AN-Anteil
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS vwl_contract_number text; -- Vertragsnummer
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS vwl_bank_name text; -- Bausparkasse/Bank

-- Firmenwagen
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS company_car boolean DEFAULT false;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS company_car_type text; -- PKW-Bezeichnung
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS company_car_license_plate text; -- Kennzeichen
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS company_car_taxation_method text CHECK (company_car_taxation_method IN ('1_PERCENT', 'LOGBOOK', 'NONE')); -- 1%-Regel oder Fahrtenbuch
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS company_car_list_price numeric(12,2); -- Bruttolistenpreis
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS company_car_distance_km int; -- Entfernung Wohnung-Arbeit

-- Sozialversicherungsdaten
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS social_security_number text; -- Sozialversicherungsnummer
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS tax_id text; -- Steuer-ID
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS tax_class text; -- Steuerklasse (I-VI)
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS church_tax boolean DEFAULT false; -- Kirchensteuer
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS health_insurance_type text CHECK (health_insurance_type IN ('STATUTORY', 'PRIVATE', 'NONE')); -- GKV/PKV
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS health_insurance_name text; -- Krankenkasse
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS health_insurance_number text; -- Mitgliedsnummer
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS children_count int DEFAULT 0; -- Kinderfreibeträge

-- Bankverbindung
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS bank_iban text;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS bank_bic text;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS bank_account_holder text;

-- Zusätzliche Lohnbestandteile (monatlich)
CREATE TABLE IF NOT EXISTS public.employee_allowances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN (
    'HOUSING', 'TRANSPORT', 'MEAL', 'CHILD', 'SHIFT', 'OVERTIME_FLAT', 
    'HEALTH', 'EDUCATION', 'INTERNET', 'PHONE', 'OTHER'
  )),
  name text NOT NULL, -- z.B. "Wohnungszuschuss"
  amount numeric(10,2) NOT NULL,
  is_taxable boolean DEFAULT true,
  is_sv_relevant boolean DEFAULT true, -- SV-pflichtig
  valid_from date NOT NULL,
  valid_to date,
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_allowances_employee ON public.employee_allowances(employee_id);

-- =====================================================
-- PART 2: Employee Assets / Firmenausstattung
-- =====================================================

-- Asset Categories
CREATE TABLE IF NOT EXISTS public.asset_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  requires_serial_number boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, code)
);

-- Assets
CREATE TABLE IF NOT EXISTS public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  asset_category_id uuid NOT NULL REFERENCES public.asset_categories(id),
  asset_number text NOT NULL, -- Inventarnummer
  name text NOT NULL,
  description text,
  manufacturer text,
  model text,
  serial_number text, -- Seriennummer
  purchase_date date,
  purchase_price numeric(12,2),
  warranty_until date,
  status text DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'ASSIGNED', 'MAINTENANCE', 'DISPOSED', 'LOST')),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, asset_number)
);

CREATE INDEX IF NOT EXISTS idx_assets_tenant ON public.assets(tenant_id);
CREATE INDEX IF NOT EXISTS idx_assets_status ON public.assets(status);

-- Asset Assignments (Ausgabe/Rückgabe)
CREATE TABLE IF NOT EXISTS public.asset_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  assigned_by uuid REFERENCES auth.users(id),
  condition_at_assignment text, -- Zustand bei Ausgabe
  notes_at_assignment text,
  returned_at timestamptz,
  returned_by uuid REFERENCES auth.users(id),
  condition_at_return text, -- Zustand bei Rückgabe
  notes_at_return text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_asset_assignments_asset ON public.asset_assignments(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_assignments_employee ON public.asset_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_asset_assignments_current ON public.asset_assignments(employee_id) WHERE returned_at IS NULL;

-- =====================================================
-- PART 3: Payroll Calculation View
-- Alle relevanten Daten für Lohnabrechnung
-- =====================================================

CREATE OR REPLACE VIEW public.v_payroll_export AS
SELECT 
  e.id AS employee_id,
  e.employee_number,
  e.first_name,
  e.last_name,
  e.email,
  e.job_title,
  
  -- Bankverbindung
  e.bank_iban,
  e.bank_bic,
  e.bank_name,
  e.bank_account_holder,
  
  -- Sozialversicherung
  e.social_security_number,
  e.tax_id,
  e.tax_class,
  e.church_tax,
  e.health_insurance_type,
  e.health_insurance_name,
  e.health_insurance_number,
  e.children_count,
  
  -- Entgeltgruppe
  pgd.code AS pay_grade_code,
  pgd.name AS pay_grade_name,
  epa.experience_level,
  
  -- Gehalt (aus aktueller Tarifversion)
  pgv.base_salary_monthly,
  pgv.weekly_hours,
  pgv.vacation_days_base,
  
  -- VWL
  e.vwl_participation,
  e.vwl_employer_amount,
  e.vwl_employee_amount,
  e.vwl_contract_number,
  e.vwl_bank_name,
  
  -- bAV
  e.pension_participation,
  e.pension_employee_contribution,
  
  -- Firmenwagen
  e.company_car,
  e.company_car_type,
  e.company_car_license_plate,
  e.company_car_taxation_method,
  e.company_car_list_price,
  e.company_car_distance_km,
  
  -- Abteilung/Standort
  d.name AS department_name,
  l.name AS location_name,
  cc.code AS cost_center_code,
  cc.name AS cost_center_name,
  
  e.tenant_id
FROM public.employees e
LEFT JOIN public.departments d ON d.id = e.department_id
LEFT JOIN public.locations l ON l.id = e.location_id
LEFT JOIN public.cost_centers cc ON cc.id = e.cost_center_id
LEFT JOIN public.employee_pay_assignments epa ON epa.employee_id = e.id
  AND epa.valid_from <= CURRENT_DATE
  AND (epa.valid_to IS NULL OR epa.valid_to >= CURRENT_DATE)
LEFT JOIN public.pay_grade_definitions pgd ON pgd.id = epa.pay_grade_definition_id
LEFT JOIN public.pay_grade_versions pver ON pver.collective_agreement_id = pgd.collective_agreement_id
  AND pver.effective_from <= CURRENT_DATE
  AND (pver.effective_to IS NULL OR pver.effective_to >= CURRENT_DATE)
  AND pver.is_draft = false
LEFT JOIN public.pay_grade_values pgv ON pgv.pay_grade_version_id = pver.id
  AND pgv.pay_grade_definition_id = pgd.id
  AND pgv.experience_level = epa.experience_level
WHERE e.is_active = true;

-- =====================================================
-- PART 4: RLS Policies
-- =====================================================

ALTER TABLE public.employee_allowances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_assignments ENABLE ROW LEVEL SECURITY;

-- Employee Allowances
CREATE POLICY employee_allowances_tenant ON public.employee_allowances
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Asset Categories
CREATE POLICY asset_categories_tenant ON public.asset_categories
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Assets
CREATE POLICY assets_tenant ON public.assets
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Asset Assignments (employees can view own)
CREATE POLICY asset_assignments_own_or_tenant ON public.asset_assignments
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY asset_assignments_tenant_write ON public.asset_assignments
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- =====================================================
-- PART 5: Grants
-- =====================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_allowances TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.asset_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.asset_assignments TO authenticated;
GRANT SELECT ON public.v_payroll_export TO authenticated;

-- =====================================================
-- PART 6: Seed default asset categories
-- =====================================================

-- This will be done at runtime if no categories exist
