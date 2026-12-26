-- =====================================================
-- CONTRACT TYPES SYSTEM
-- Comprehensive employment type management with 
-- type-specific fields, rules, and compliance
-- =====================================================
-- HR-Core: Base contract types and employment structure
-- HR+: Advanced features (compliance engine, assignments)
-- =====================================================

-- =====================================================
-- PART 1: Contract Type Definitions (HR-Core)
-- Template für Beschäftigungsarten mit Pflichtfeldern und Regeln
-- =====================================================

CREATE TABLE IF NOT EXISTS public.contract_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  
  -- Basic Info
  code text NOT NULL, -- FULL_TIME, PART_TIME, MINIJOB, WORK_STUDENT, APPRENTICE, INTERNSHIP, TEMP_WORKER
  name text NOT NULL, -- Display name
  description text,
  
  -- Category for grouping
  category text NOT NULL DEFAULT 'STANDARD', -- STANDARD, STUDENT, TRAINEE, EXTERNAL
  
  -- Default Work Settings
  default_weekly_hours numeric(5,2),
  max_weekly_hours numeric(5,2),
  min_weekly_hours numeric(5,2),
  default_work_days int DEFAULT 5,
  
  -- Pay Settings
  pay_type text NOT NULL DEFAULT 'SALARY', -- SALARY, HOURLY, TRAINING, UNPAID
  monthly_limit numeric(10,2), -- For Minijob: 538€ limit
  
  -- Vacation Settings
  vacation_entitlement_days int, -- Default vacation days
  vacation_calculation text DEFAULT 'FULL', -- FULL, PRORATA_HOURS, PRORATA_DAYS, NONE
  
  -- Time Tracking Rules
  overtime_allowed boolean DEFAULT true,
  flextime_allowed boolean DEFAULT true,
  night_work_allowed boolean DEFAULT true,
  weekend_work_allowed boolean DEFAULT true,
  
  -- Required Documents (JSON array of document codes)
  required_documents jsonb DEFAULT '[]'::jsonb,
  
  -- Validation Rules (JSON)
  validation_rules jsonb DEFAULT '{}'::jsonb,
  
  -- Flags
  requires_student_status boolean DEFAULT false,
  requires_training_plan boolean DEFAULT false,
  requires_supervisor boolean DEFAULT false,
  is_limited_term boolean DEFAULT false, -- Befristet
  is_system boolean DEFAULT false, -- System-defined, not editable
  is_active boolean DEFAULT true,
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(tenant_id, code)
);

CREATE INDEX IF NOT EXISTS idx_contract_types_tenant ON public.contract_types(tenant_id);
CREATE INDEX IF NOT EXISTS idx_contract_types_code ON public.contract_types(code);

-- =====================================================
-- PART 2: Extended Employee Employment (HR-Core)
-- Link to contract type + type-specific fields
-- =====================================================

-- Add contract_type_id to employee_employments
ALTER TABLE public.employee_employments 
  ADD COLUMN IF NOT EXISTS contract_type_id uuid REFERENCES public.contract_types(id);

-- Add specific fields for different employment types
ALTER TABLE public.employee_employments 
  ADD COLUMN IF NOT EXISTS pay_type text; -- SALARY, HOURLY, TRAINING, UNPAID

ALTER TABLE public.employee_employments 
  ADD COLUMN IF NOT EXISTS hourly_rate numeric(10,2);

ALTER TABLE public.employee_employments 
  ADD COLUMN IF NOT EXISTS monthly_salary numeric(10,2);

ALTER TABLE public.employee_employments 
  ADD COLUMN IF NOT EXISTS is_limited_term boolean DEFAULT false;

ALTER TABLE public.employee_employments 
  ADD COLUMN IF NOT EXISTS contract_end_date date;

ALTER TABLE public.employee_employments 
  ADD COLUMN IF NOT EXISTS contract_end_reason text;

-- =====================================================
-- PART 3: Work Schedule Extended (HR-Core)
-- More detailed work time configuration
-- =====================================================

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS schedule_type text DEFAULT 'FIXED'; -- FIXED, FLEXIBLE, SHIFT

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS monday_hours numeric(4,2) DEFAULT 8;

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS tuesday_hours numeric(4,2) DEFAULT 8;

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS wednesday_hours numeric(4,2) DEFAULT 8;

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS thursday_hours numeric(4,2) DEFAULT 8;

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS friday_hours numeric(4,2) DEFAULT 8;

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS saturday_hours numeric(4,2) DEFAULT 0;

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS sunday_hours numeric(4,2) DEFAULT 0;

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS core_time_start time; -- Kernarbeitszeit Beginn

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS core_time_end time; -- Kernarbeitszeit Ende

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS flex_start time; -- Früheste Arbeitszeit

ALTER TABLE public.employee_work_schedules 
  ADD COLUMN IF NOT EXISTS flex_end time; -- Späteste Arbeitszeit

-- =====================================================
-- PART 4: Apprentice/Trainee Data (HR+)
-- Azubi-spezifische Daten
-- =====================================================

CREATE TABLE IF NOT EXISTS public.hrplus_apprentice_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  employment_id uuid REFERENCES public.employee_employments(id) ON DELETE CASCADE,
  
  -- Ausbildungsberuf
  occupation_code text, -- z.B. IHK-Berufsnummer
  occupation_name text NOT NULL, -- z.B. "Industriekaufmann/-frau"
  training_company_chamber text, -- IHK, HWK, etc.
  
  -- Ausbildungszeitraum
  training_start_date date NOT NULL,
  training_end_date date, -- Geplantes Ende
  current_training_year int DEFAULT 1,
  
  -- Berufsschule
  vocational_school_name text,
  vocational_school_address text,
  school_days_per_week int, -- z.B. 2 Tage pro Woche
  school_schedule text, -- z.B. "Montag, Mittwoch" oder "Blockunterricht"
  
  -- Prüfungen
  intermediate_exam_date date, -- Zwischenprüfung
  intermediate_exam_passed boolean,
  final_exam_date date, -- Abschlussprüfung
  final_exam_passed boolean,
  final_grade text,
  
  -- Ausbildungsrahmenplan
  training_plan_path text, -- Pfad zum Dokument
  
  -- Status
  status text DEFAULT 'ACTIVE', -- ACTIVE, COMPLETED, TERMINATED, EXTENDED
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(employee_id, employment_id)
);

CREATE INDEX IF NOT EXISTS idx_hrplus_apprentice_employee ON public.hrplus_apprentice_data(employee_id);

-- =====================================================
-- PART 5: Internship Data (HR+)
-- Praktikums-spezifische Daten
-- =====================================================

CREATE TABLE IF NOT EXISTS public.hrplus_internship_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  employment_id uuid REFERENCES public.employee_employments(id) ON DELETE CASCADE,
  
  -- Art des Praktikums
  internship_type text NOT NULL, -- MANDATORY, VOLUNTARY, ORIENTATION
  
  -- Institution
  institution_name text, -- Hochschule/Schule
  institution_type text, -- UNIVERSITY, SCHOOL, TRAINING
  study_program text, -- Studiengang
  semester int, -- Aktuelles Semester
  
  -- Zeitraum
  start_date date NOT NULL,
  end_date date NOT NULL,
  
  -- Betreuung
  supervisor_id uuid REFERENCES public.employees(id), -- Interner Betreuer
  supervisor_name text, -- Falls externer Betreuer
  
  -- Vergütung
  is_paid boolean DEFAULT false,
  monthly_compensation numeric(10,2),
  
  -- Dokumente
  mandatory_internship_proof_path text, -- Pflichtpraktikumsnachweis
  
  -- Zeugnis
  certificate_issued boolean DEFAULT false,
  certificate_issued_date date,
  certificate_path text,
  
  -- Status
  status text DEFAULT 'ACTIVE', -- ACTIVE, COMPLETED, TERMINATED
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(employee_id, employment_id)
);

CREATE INDEX IF NOT EXISTS idx_hrplus_internship_employee ON public.hrplus_internship_data(employee_id);

-- =====================================================
-- PART 6: Work Student Data (HR+)
-- Werkstudenten-spezifische Daten
-- =====================================================

CREATE TABLE IF NOT EXISTS public.hrplus_work_student_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  employment_id uuid REFERENCES public.employee_employments(id) ON DELETE CASCADE,
  
  -- Studium
  university_name text NOT NULL,
  study_program text NOT NULL,
  current_semester int,
  expected_graduation date,
  
  -- Immatrikulation
  enrollment_proof_path text,
  enrollment_valid_until date, -- Nachweis gültig bis
  
  -- Arbeitszeitregelung
  max_hours_lecture_period numeric(4,2) DEFAULT 20, -- Max. Stunden während Vorlesungszeit
  max_hours_semester_break numeric(4,2) DEFAULT 40, -- Max. Stunden in Semesterferien
  
  -- Aktuelle Periode
  current_period_type text DEFAULT 'LECTURE', -- LECTURE, BREAK
  
  -- Warnungen
  hours_warning_threshold numeric(4,2) DEFAULT 18, -- Warnung ab X Stunden
  
  -- Status
  status text DEFAULT 'ACTIVE', -- ACTIVE, GRADUATED, TERMINATED
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(employee_id, employment_id)
);

CREATE INDEX IF NOT EXISTS idx_hrplus_work_student_employee ON public.hrplus_work_student_data(employee_id);

-- =====================================================
-- PART 7: Temp Worker / Leiharbeit Data (HR+)
-- Zeitarbeit/Leiharbeit-spezifische Daten
-- =====================================================

CREATE TABLE IF NOT EXISTS public.hrplus_temp_worker_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  employment_id uuid REFERENCES public.employee_employments(id) ON DELETE CASCADE,
  
  -- Verleiher (Zeitarbeitsfirma)
  staffing_agency_name text NOT NULL,
  staffing_agency_contact text,
  staffing_agency_contract_number text,
  
  -- Überlassungsvertrag
  assignment_contract_start date NOT NULL,
  assignment_contract_end date,
  max_assignment_months int DEFAULT 18, -- Gesetzliche Höchstüberlassungsdauer
  
  -- Equal Pay
  equal_pay_date date, -- Ab wann Equal Pay gilt
  equal_pay_active boolean DEFAULT false,
  
  -- Branchenzuschläge
  industry_surcharge_percent numeric(5,2),
  
  -- Status
  status text DEFAULT 'ACTIVE', -- ACTIVE, ENDED, TAKEN_OVER (übernommen)
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(employee_id, employment_id)
);

CREATE INDEX IF NOT EXISTS idx_hrplus_temp_worker_employee ON public.hrplus_temp_worker_data(employee_id);

-- =====================================================
-- PART 8: Assignment / Einsatz (HR+)
-- Zeitliche Zuordnung zu Standort/Kostenstelle/Vorgesetztem
-- =====================================================

CREATE TABLE IF NOT EXISTS public.hrplus_employee_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  
  -- Zeitraum
  valid_from date NOT NULL,
  valid_to date,
  
  -- Zuordnung
  department_id uuid REFERENCES public.departments(id),
  location_id uuid REFERENCES public.locations(id),
  cost_center_id uuid REFERENCES public.cost_centers(id),
  supervisor_id uuid REFERENCES public.employees(id), -- Fachlicher Vorgesetzter
  
  -- Einsatz-Details (für Leiharbeit)
  assignment_type text DEFAULT 'INTERNAL', -- INTERNAL, EXTERNAL, CLIENT_SITE
  client_company_name text, -- Bei Einsatz beim Kunden
  client_location text,
  client_contact text,
  
  -- Tätigkeit
  job_role text, -- Konkrete Tätigkeit
  project_id uuid REFERENCES public.projects(id), -- Optional: Projekt-Zuordnung
  
  -- Qualifikationen für diesen Einsatz
  required_qualifications jsonb DEFAULT '[]'::jsonb,
  
  -- Status
  status text DEFAULT 'ACTIVE', -- ACTIVE, COMPLETED, CANCELLED
  
  -- Notizen
  notes text,
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hrplus_assignments_employee ON public.hrplus_employee_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_hrplus_assignments_dates ON public.hrplus_employee_assignments(valid_from, valid_to);

-- =====================================================
-- PART 9: Minijob Tracking (HR-Core)
-- Grenzwertüberwachung für Minijobs
-- =====================================================

CREATE TABLE IF NOT EXISTS public.minijob_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  
  -- Monat
  year_month text NOT NULL, -- Format: YYYY-MM
  
  -- Stunden & Verdienst
  planned_hours numeric(6,2) DEFAULT 0,
  actual_hours numeric(6,2) DEFAULT 0,
  planned_earnings numeric(10,2) DEFAULT 0,
  actual_earnings numeric(10,2) DEFAULT 0,
  
  -- Grenzwerte
  monthly_limit numeric(10,2) DEFAULT 538, -- Aktueller Minijob-Grenzwert
  yearly_limit numeric(10,2) DEFAULT 6456, -- 538 * 12
  
  -- Warnung/Überschreitung
  is_over_limit boolean GENERATED ALWAYS AS (actual_earnings > monthly_limit) STORED,
  overage_amount numeric(10,2) GENERATED ALWAYS AS (GREATEST(0, actual_earnings - monthly_limit)) STORED,
  
  -- Jahres-Kumulation
  ytd_earnings numeric(10,2) DEFAULT 0, -- Year-to-date
  
  -- Status
  status text DEFAULT 'OK', -- OK, WARNING, EXCEEDED
  
  -- Calculated at
  calculated_at timestamptz DEFAULT now(),
  
  UNIQUE(employee_id, year_month)
);

CREATE INDEX IF NOT EXISTS idx_minijob_tracking_employee ON public.minijob_tracking(employee_id);

-- =====================================================
-- PART 10: Compliance Document Requirements (HR+)
-- Pflichtdokumente je Vertragstyp mit Ablaufdaten
-- =====================================================

CREATE TABLE IF NOT EXISTS public.hrplus_contract_document_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  contract_type_id uuid NOT NULL REFERENCES public.contract_types(id) ON DELETE CASCADE,
  
  -- Dokument-Definition
  document_code text NOT NULL, -- z.B. IMMATRIKULATION, AUSBILDUNGSVERTRAG
  document_name text NOT NULL,
  category text, -- PROOF, CONTRACT, CERTIFICATE, OTHER
  
  -- Pflicht
  is_mandatory boolean DEFAULT true,
  is_blocking boolean DEFAULT false, -- Blockiert Einsatz/Abrechnung wenn fehlend
  
  -- Gültigkeit
  has_expiry boolean DEFAULT false,
  default_validity_months int, -- Standard-Gültigkeitsdauer
  reminder_days_before int DEFAULT 30, -- Erinnerung X Tage vorher
  
  -- Beschreibung
  description text,
  
  -- Aktiv
  is_active boolean DEFAULT true,
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  
  UNIQUE(contract_type_id, document_code)
);

CREATE INDEX IF NOT EXISTS idx_hrplus_doc_requirements_contract ON public.hrplus_contract_document_requirements(contract_type_id);

-- =====================================================
-- PART 11: Employee Document Compliance Status (HR+)
-- Tracks fulfillment of required documents per employee
-- =====================================================

CREATE TABLE IF NOT EXISTS public.hrplus_employee_document_compliance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  requirement_id uuid NOT NULL REFERENCES public.hrplus_contract_document_requirements(id) ON DELETE CASCADE,
  
  -- Verknüpfung zum hochgeladenen Dokument
  document_id uuid REFERENCES public.employee_documents(id) ON DELETE SET NULL,
  
  -- Status
  status text DEFAULT 'MISSING', -- MISSING, PENDING_REVIEW, VALID, EXPIRED, REJECTED
  
  -- Gültigkeit
  valid_from date,
  valid_until date,
  
  -- Review
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  review_notes text,
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(employee_id, requirement_id)
);

CREATE INDEX IF NOT EXISTS idx_hrplus_doc_compliance_employee ON public.hrplus_employee_document_compliance(employee_id);
CREATE INDEX IF NOT EXISTS idx_hrplus_doc_compliance_status ON public.hrplus_employee_document_compliance(status);

-- =====================================================
-- PART 12: Seed Default Contract Types
-- =====================================================

CREATE OR REPLACE FUNCTION public.seed_default_contract_types()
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

  -- Vollzeit
  INSERT INTO public.contract_types (
    tenant_id, code, name, category, 
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_entitlement_days, vacation_calculation,
    is_system
  ) SELECT v_tenant_id, 'FULL_TIME', 'Vollzeit', 'STANDARD',
    40, 48, 5, 'SALARY', 30, 'FULL', true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.contract_types 
    WHERE tenant_id = v_tenant_id AND code = 'FULL_TIME'
  );

  -- Teilzeit
  INSERT INTO public.contract_types (
    tenant_id, code, name, category, 
    default_weekly_hours, max_weekly_hours, min_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    is_system
  ) SELECT v_tenant_id, 'PART_TIME', 'Teilzeit', 'STANDARD',
    20, 39, 1, 5, 'SALARY', 'PRORATA_HOURS', true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.contract_types 
    WHERE tenant_id = v_tenant_id AND code = 'PART_TIME'
  );

  -- Minijob
  INSERT INTO public.contract_types (
    tenant_id, code, name, category, 
    max_weekly_hours, default_work_days,
    pay_type, monthly_limit, vacation_calculation,
    overtime_allowed, flextime_allowed,
    is_system
  ) SELECT v_tenant_id, 'MINIJOB', 'Minijob', 'STANDARD',
    10, 5, 'HOURLY', 538, 'PRORATA_HOURS',
    false, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.contract_types 
    WHERE tenant_id = v_tenant_id AND code = 'MINIJOB'
  );

  -- Werkstudent
  INSERT INTO public.contract_types (
    tenant_id, code, name, category, 
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    requires_student_status, overtime_allowed,
    is_system
  ) SELECT v_tenant_id, 'WORK_STUDENT', 'Werkstudent', 'STUDENT',
    15, 20, 5, 'HOURLY', 'PRORATA_HOURS',
    true, false, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.contract_types 
    WHERE tenant_id = v_tenant_id AND code = 'WORK_STUDENT'
  );

  -- Azubi
  INSERT INTO public.contract_types (
    tenant_id, code, name, category, 
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_entitlement_days, vacation_calculation,
    requires_training_plan, overtime_allowed, night_work_allowed,
    is_limited_term, is_system
  ) SELECT v_tenant_id, 'APPRENTICE', 'Auszubildende/r', 'TRAINEE',
    40, 40, 5, 'TRAINING', 25, 'FULL',
    true, false, false,
    true, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.contract_types 
    WHERE tenant_id = v_tenant_id AND code = 'APPRENTICE'
  );

  -- Praktikum
  INSERT INTO public.contract_types (
    tenant_id, code, name, category, 
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    requires_supervisor, is_limited_term,
    is_system
  ) SELECT v_tenant_id, 'INTERNSHIP', 'Praktikum', 'TRAINEE',
    40, 40, 5, 'SALARY', 'PRORATA_DAYS',
    true, true, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.contract_types 
    WHERE tenant_id = v_tenant_id AND code = 'INTERNSHIP'
  );

  -- Leiharbeit
  INSERT INTO public.contract_types (
    tenant_id, code, name, category, 
    default_weekly_hours, max_weekly_hours, default_work_days,
    pay_type, vacation_calculation,
    is_limited_term, is_system
  ) SELECT v_tenant_id, 'TEMP_WORKER', 'Leiharbeit/Zeitarbeit', 'EXTERNAL',
    40, 48, 5, 'HOURLY', 'FULL',
    true, true
  WHERE NOT EXISTS (
    SELECT 1 FROM public.contract_types 
    WHERE tenant_id = v_tenant_id AND code = 'TEMP_WORKER'
  );

END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_default_contract_types() TO authenticated;

-- =====================================================
-- PART 13: Function to check limit warnings
-- =====================================================

CREATE OR REPLACE FUNCTION public.check_employment_limits(
  p_employee_id uuid,
  p_year_month text DEFAULT to_char(CURRENT_DATE, 'YYYY-MM')
)
RETURNS TABLE (
  warning_type text,
  warning_message text,
  current_value numeric,
  limit_value numeric,
  severity text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_contract_code text;
  v_monthly_limit numeric;
  v_weekly_hours numeric;
  v_actual_hours numeric;
  v_actual_earnings numeric;
BEGIN
  -- Get current employment details
  SELECT ct.code, ct.monthly_limit, ee.weekly_hours
  INTO v_contract_code, v_monthly_limit, v_weekly_hours
  FROM public.employee_employments ee
  LEFT JOIN public.contract_types ct ON ct.id = ee.contract_type_id
  WHERE ee.employee_id = p_employee_id
    AND ee.valid_from <= CURRENT_DATE
    AND (ee.valid_to IS NULL OR ee.valid_to >= CURRENT_DATE)
  ORDER BY ee.valid_from DESC
  LIMIT 1;
  
  -- Minijob checks
  IF v_contract_code = 'MINIJOB' THEN
    SELECT COALESCE(actual_earnings, 0), COALESCE(actual_hours, 0)
    INTO v_actual_earnings, v_actual_hours
    FROM public.minijob_tracking
    WHERE employee_id = p_employee_id AND year_month = p_year_month;
    
    IF v_actual_earnings >= v_monthly_limit * 0.9 THEN
      RETURN QUERY SELECT 
        'MINIJOB_LIMIT'::text,
        'Minijob-Entgeltgrenze fast erreicht'::text,
        v_actual_earnings,
        v_monthly_limit,
        CASE WHEN v_actual_earnings >= v_monthly_limit THEN 'ERROR' ELSE 'WARNING' END;
    END IF;
  END IF;
  
  -- Work student checks
  IF v_contract_code = 'WORK_STUDENT' THEN
    SELECT SUM(worked_hours)
    INTO v_actual_hours
    FROM public.time_entries
    WHERE employee_id = p_employee_id
      AND to_char(entry_date, 'YYYY-MM') = p_year_month;
    
    -- Average per week
    IF v_actual_hours / 4 > 20 THEN
      RETURN QUERY SELECT 
        'WORK_STUDENT_HOURS'::text,
        'Werkstudent: Durchschnittliche Wochenstunden überschritten'::text,
        v_actual_hours / 4,
        20::numeric,
        'WARNING'::text;
    END IF;
  END IF;
  
  RETURN;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_employment_limits(uuid, text) TO authenticated;

-- =====================================================
-- PART 14: RLS Policies
-- =====================================================

ALTER TABLE public.contract_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrplus_apprentice_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrplus_internship_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrplus_work_student_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrplus_temp_worker_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrplus_employee_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.minijob_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrplus_contract_document_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrplus_employee_document_compliance ENABLE ROW LEVEL SECURITY;

-- Contract types - everyone can read, HR can write
CREATE POLICY contract_types_tenant_read ON public.contract_types 
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY contract_types_hr_write ON public.contract_types 
  FOR ALL USING (
    tenant_id = public.current_tenant_id() 
    AND NOT is_system
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.roles r ON r.id = ur.role_id
      WHERE ur.user_id = auth.uid() AND r.name IN ('admin', 'hr')
    )
  );

-- HR+ Tables with HR+ check
CREATE POLICY hrplus_apprentice_data_read ON public.hrplus_apprentice_data 
  FOR SELECT USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_apprentice_data_write ON public.hrplus_apprentice_data 
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_internship_data_read ON public.hrplus_internship_data 
  FOR SELECT USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_internship_data_write ON public.hrplus_internship_data 
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_work_student_data_read ON public.hrplus_work_student_data 
  FOR SELECT USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_work_student_data_write ON public.hrplus_work_student_data 
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_temp_worker_data_read ON public.hrplus_temp_worker_data 
  FOR SELECT USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_temp_worker_data_write ON public.hrplus_temp_worker_data 
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_assignments_read ON public.hrplus_employee_assignments 
  FOR SELECT USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_assignments_write ON public.hrplus_employee_assignments 
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

-- Minijob tracking - HR Core
CREATE POLICY minijob_tracking_tenant_read ON public.minijob_tracking 
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY minijob_tracking_hr_write ON public.minijob_tracking 
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Document requirements & compliance - HR+
CREATE POLICY hrplus_doc_requirements_read ON public.hrplus_contract_document_requirements 
  FOR SELECT USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_doc_requirements_write ON public.hrplus_contract_document_requirements 
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_doc_compliance_read ON public.hrplus_employee_document_compliance 
  FOR SELECT USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

CREATE POLICY hrplus_doc_compliance_write ON public.hrplus_employee_document_compliance 
  FOR ALL USING (tenant_id = public.current_tenant_id() AND public.has_hr_plus());

-- =====================================================
-- PART 15: Grants
-- =====================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contract_types TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hrplus_apprentice_data TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hrplus_internship_data TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hrplus_work_student_data TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hrplus_temp_worker_data TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hrplus_employee_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.minijob_tracking TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hrplus_contract_document_requirements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hrplus_employee_document_compliance TO authenticated;
