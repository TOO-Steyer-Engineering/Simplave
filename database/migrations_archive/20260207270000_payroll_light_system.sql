-- =====================================================
-- PAYROLL LIGHT SYSTEM
-- Complete payroll data preparation for DE/AT/CH
-- DATEV-compatible export, period engine, validation
-- =====================================================

-- =====================================================
-- PHASE 1: STAMMDATEN + ORG-LAYER (HR-Core)
-- =====================================================

-- 1a) Employees erweitern: birth_date, nationality
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS birth_date date;

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS nationality text; -- ISO 3166-1 alpha-2

-- 1b) Legal Entities (Arbeitgeber)
CREATE TABLE IF NOT EXISTS public.legal_entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  country text NOT NULL DEFAULT 'DE', -- ISO 3166-1 alpha-2
  registration_no text, -- Handelsregisternummer
  tax_no text, -- Steuernummer
  vat_id text, -- USt-IdNr.
  address_street text,
  address_zip text,
  address_city text,
  address_country text DEFAULT 'DE',
  bank_iban text,
  bank_bic text,
  bank_name text,
  payroll_provider text, -- z.B. "DATEV", "Steuerbüro XY"
  payroll_provider_contact text,
  is_active boolean DEFAULT true,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, name)
);

CREATE INDEX IF NOT EXISTS idx_legal_entities_tenant ON public.legal_entities(tenant_id);

ALTER TABLE public.legal_entities ENABLE ROW LEVEL SECURITY;

CREATE POLICY legal_entities_tenant_read ON public.legal_entities
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY legal_entities_tenant_write ON public.legal_entities
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.legal_entities TO authenticated;

-- Add legal_entity_id to employee_employments
ALTER TABLE public.employee_employments
  ADD COLUMN IF NOT EXISTS legal_entity_id uuid REFERENCES public.legal_entities(id);

-- 1c) Tenant Settings erweitern
ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS default_currency text DEFAULT 'EUR';

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'Europe/Berlin';

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS payroll_rounding text DEFAULT '0.01'; -- 0.01 or 0.1

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS payroll_cutoff_day int DEFAULT 25; -- Tag des Monats

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS cost_center_required boolean DEFAULT false;

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS employee_no_rule text DEFAULT 'GLOBAL'; -- GLOBAL or PER_LEGAL_ENTITY

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS tax_id_source text DEFAULT 'INTERNAL'; -- INTERNAL or DATEV (ELStAM)

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS bank_iban text;

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS bank_bic text;

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS bank_name text;

-- =====================================================
-- PHASE 2: COUNTRY PAYROLL PROFILES (HR-Core)
-- =====================================================

-- 2a) Generic payroll profiles (one per employment per country)
CREATE TABLE IF NOT EXISTS public.payroll_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employment_id uuid NOT NULL REFERENCES public.employee_employments(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  country text NOT NULL DEFAULT 'DE',
  valid_from date NOT NULL,
  valid_to date,
  profile_status text DEFAULT 'INCOMPLETE', -- OK, INCOMPLETE, BLOCKED
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(employment_id, country, valid_from)
);

CREATE INDEX IF NOT EXISTS idx_payroll_profiles_employee ON public.payroll_profiles(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_profiles_employment ON public.payroll_profiles(employment_id);

ALTER TABLE public.payroll_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY payroll_profiles_tenant_read ON public.payroll_profiles
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY payroll_profiles_tenant_write ON public.payroll_profiles
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_profiles TO authenticated;

-- 2a) DE-specific payroll profile
CREATE TABLE IF NOT EXISTS public.payroll_profile_de (
  payroll_profile_id uuid PRIMARY KEY REFERENCES public.payroll_profiles(id) ON DELETE CASCADE,
  tax_id text, -- Steuer-ID (11-stellig)
  social_security_no text,
  health_insurance_name text,
  health_insurance_no text,
  health_insurance_type text, -- STATUTORY, PRIVATE, NONE
  tax_class text, -- I-VI
  church_tax boolean DEFAULT false,
  child_allowances numeric(4,2) DEFAULT 0,
  mini_job_flag boolean DEFAULT false,
  working_student_flag boolean DEFAULT false,
  notes text
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_profile_de TO authenticated;

-- =====================================================
-- PHASE 3: PAYROLL PERIOD ENGINE (HR-Core)
-- =====================================================

-- 3a) Pay Periods
CREATE TABLE IF NOT EXISTS public.pay_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  legal_entity_id uuid REFERENCES public.legal_entities(id),
  year int NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 12),
  cutoff_date date,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REVIEW', 'APPROVED', 'EXPORTED', 'CLOSED')),
  opened_at timestamptz DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  approved_by uuid REFERENCES auth.users(id),
  exported_at timestamptz,
  closed_at timestamptz,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, legal_entity_id, year, month)
);

CREATE INDEX IF NOT EXISTS idx_pay_periods_tenant ON public.pay_periods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_pay_periods_status ON public.pay_periods(status);

ALTER TABLE public.pay_periods ENABLE ROW LEVEL SECURITY;

CREATE POLICY pay_periods_tenant_read ON public.pay_periods
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY pay_periods_tenant_write ON public.pay_periods
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pay_periods TO authenticated;

-- 3a) Payroll Inputs (per employee per period)
CREATE TABLE IF NOT EXISTS public.payroll_inputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  pay_period_id uuid NOT NULL REFERENCES public.pay_periods(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  employment_id uuid REFERENCES public.employee_employments(id),
  state text NOT NULL DEFAULT 'DRAFT' CHECK (state IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'LOCKED')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(pay_period_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_payroll_inputs_period ON public.payroll_inputs(pay_period_id);
CREATE INDEX IF NOT EXISTS idx_payroll_inputs_employee ON public.payroll_inputs(employee_id);

ALTER TABLE public.payroll_inputs ENABLE ROW LEVEL SECURITY;

CREATE POLICY payroll_inputs_tenant_read ON public.payroll_inputs
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY payroll_inputs_tenant_write ON public.payroll_inputs
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_inputs TO authenticated;

-- 3a) Payroll Input Lines (generic code/value)
CREATE TABLE IF NOT EXISTS public.payroll_input_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_input_id uuid NOT NULL REFERENCES public.payroll_inputs(id) ON DELETE CASCADE,
  line_type text NOT NULL CHECK (line_type IN ('time', 'allowance', 'deduction', 'one_off', 'benefit', 'absence', 'memo')),
  code text NOT NULL,
  quantity numeric(12,2),
  unit text CHECK (unit IN ('hours', 'days', 'amount', 'percent', 'pieces', 'none')),
  amount numeric(12,2),
  currency text DEFAULT 'EUR',
  date_from date,
  date_to date,
  cost_center_id uuid REFERENCES public.cost_centers(id),
  project_id uuid REFERENCES public.projects(id),
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payroll_input_lines_input ON public.payroll_input_lines(payroll_input_id);
CREATE INDEX IF NOT EXISTS idx_payroll_input_lines_code ON public.payroll_input_lines(code);

ALTER TABLE public.payroll_input_lines ENABLE ROW LEVEL SECURITY;

-- RLS via parent payroll_inputs
CREATE POLICY payroll_input_lines_read ON public.payroll_input_lines
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY payroll_input_lines_write ON public.payroll_input_lines
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_input_lines TO authenticated;

-- 3a) Payroll Approvals
CREATE TABLE IF NOT EXISTS public.payroll_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_input_id uuid NOT NULL REFERENCES public.payroll_inputs(id) ON DELETE CASCADE,
  step text NOT NULL CHECK (step IN ('employee', 'manager', 'hr', 'payroll')),
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz DEFAULT now(),
  notes text
);

ALTER TABLE public.payroll_approvals ENABLE ROW LEVEL SECURITY;

CREATE POLICY payroll_approvals_read ON public.payroll_approvals
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY payroll_approvals_write ON public.payroll_approvals
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.payroll_inputs pi
      WHERE pi.id = payroll_input_id AND pi.tenant_id = public.current_tenant_id()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_approvals TO authenticated;

-- 3b) Internal Code System
CREATE TABLE IF NOT EXISTS public.payroll_input_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE, -- NULL = system-global
  line_type text NOT NULL CHECK (line_type IN ('time', 'allowance', 'deduction', 'one_off', 'benefit', 'absence', 'memo')),
  code text NOT NULL,
  default_unit text DEFAULT 'none' CHECK (default_unit IN ('hours', 'days', 'amount', 'percent', 'pieces', 'none')),
  description text NOT NULL,
  is_active boolean DEFAULT true,
  is_system boolean DEFAULT true,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payroll_input_codes_tenant_type_code
  ON public.payroll_input_codes (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), line_type, code);

ALTER TABLE public.payroll_input_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY payroll_input_codes_read ON public.payroll_input_codes
  FOR SELECT USING (tenant_id IS NULL OR tenant_id = public.current_tenant_id());

CREATE POLICY payroll_input_codes_write ON public.payroll_input_codes
  FOR ALL USING (tenant_id = public.current_tenant_id() AND NOT is_system);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_input_codes TO authenticated;

-- Seed 50 standard codes
INSERT INTO public.payroll_input_codes (tenant_id, line_type, code, default_unit, description, sort_order) VALUES
-- A) Zeit (10)
(NULL, 'time', 'WORK', 'hours', 'Arbeitszeit normal', 1),
(NULL, 'time', 'OT_50', 'hours', 'Überstunden 50%', 2),
(NULL, 'time', 'OT_100', 'hours', 'Überstunden 100%', 3),
(NULL, 'time', 'NIGHT', 'hours', 'Nachtarbeit', 4),
(NULL, 'time', 'SUNDAY', 'hours', 'Sonntagsarbeit', 5),
(NULL, 'time', 'HOLIDAY', 'hours', 'Feiertagsarbeit', 6),
(NULL, 'time', 'ONCALL_PASSIVE', 'hours', 'Rufbereitschaft (passiv)', 7),
(NULL, 'time', 'ONCALL_ACTIVE', 'hours', 'Rufbereitschaft (aktiv)', 8),
(NULL, 'time', 'TRAVEL_TIME', 'hours', 'Reisezeit', 9),
(NULL, 'time', 'TRAINING_TIME', 'hours', 'Schulungszeit', 10),
-- B) Abwesenheit (12)
(NULL, 'absence', 'VACATION', 'days', 'Urlaub', 11),
(NULL, 'absence', 'VACATION_CARRY', 'days', 'Urlaub Übertrag (Info)', 12),
(NULL, 'absence', 'SICK', 'days', 'Krankheit (AU)', 13),
(NULL, 'absence', 'SICK_CHILD', 'days', 'Kind krank', 14),
(NULL, 'absence', 'UNPAID_LEAVE', 'days', 'Unbezahlter Urlaub', 15),
(NULL, 'absence', 'PARENTAL_LEAVE', 'days', 'Elternzeit', 16),
(NULL, 'absence', 'MATERNITY', 'days', 'Mutterschutz', 17),
(NULL, 'absence', 'PATERNITY', 'days', 'Vaterschaft/Partnerzeit', 18),
(NULL, 'absence', 'CARE_LEAVE', 'days', 'Pflegezeit', 19),
(NULL, 'absence', 'COMP_TIME', 'hours', 'Freizeitausgleich (Stunden)', 20),
(NULL, 'absence', 'PUBLIC_HOLIDAY', 'days', 'Gesetzlicher Feiertag (Info)', 21),
(NULL, 'absence', 'OTHER_ABSENCE', 'days', 'Sonstige Abwesenheit', 22),
-- C) Zulagen/Zuschläge (10)
(NULL, 'allowance', 'NIGHT_ALLOW', 'amount', 'Nachtzuschlag Betrag', 23),
(NULL, 'allowance', 'SUNDAY_ALLOW', 'amount', 'Sonntagszuschlag Betrag', 24),
(NULL, 'allowance', 'HOLIDAY_ALLOW', 'amount', 'Feiertagszuschlag Betrag', 25),
(NULL, 'allowance', 'ONCALL_ALLOW', 'amount', 'Rufbereitschaftspauschale', 26),
(NULL, 'allowance', 'SHIFT_ALLOW', 'amount', 'Schichtzulage', 27),
(NULL, 'allowance', 'HAZARD_ALLOW', 'amount', 'Erschwerniszulage', 28),
(NULL, 'allowance', 'TRAVEL_ALLOW', 'amount', 'Reise-/Auslösepauschale', 29),
(NULL, 'allowance', 'MEAL_ALLOW', 'amount', 'Essenszuschuss (bar)', 30),
(NULL, 'allowance', 'HOME_OFFICE_ALLOW', 'amount', 'Homeoffice-Pauschale', 31),
(NULL, 'allowance', 'OTHER_ALLOW', 'amount', 'Sonstige Zulage', 32),
-- D) Einmalzahlungen (6)
(NULL, 'one_off', 'BONUS', 'amount', 'Bonus/Prämie', 33),
(NULL, 'one_off', 'COMMISSION', 'amount', 'Provision', 34),
(NULL, 'one_off', 'CHRISTMAS_BONUS', 'amount', 'Weihnachtsgeld', 35),
(NULL, 'one_off', 'VACATION_PAY', 'amount', 'Urlaubsgeld', 36),
(NULL, 'one_off', 'SIGN_ON', 'amount', 'Einstellungsprämie', 37),
(NULL, 'one_off', 'BACKPAY', 'amount', 'Nachzahlung (Vormonate)', 38),
-- E) Abzüge (5)
(NULL, 'deduction', 'ADVANCE_REPAY', 'amount', 'Vorschuss-Rückzahlung', 39),
(NULL, 'deduction', 'OVERPAY_REPAY', 'amount', 'Überzahlung Rückforderung', 40),
(NULL, 'deduction', 'GARNISHMENT', 'amount', 'Pfändung', 41),
(NULL, 'deduction', 'UNION_DUES', 'amount', 'Gewerkschaftsbeitrag', 42),
(NULL, 'deduction', 'OTHER_DEDUCT', 'amount', 'Sonstiger Abzug', 43),
-- F) Benefits/Sachbezüge (5)
(NULL, 'benefit', 'COMPANY_CAR_PRIVATE', 'amount', 'Firmenwagen Privatanteil', 44),
(NULL, 'benefit', 'MEAL_BENEFIT', 'amount', 'Sachbezug Mahlzeit', 45),
(NULL, 'benefit', 'VOUCHER', 'amount', 'Gutschein/Sachbezug', 46),
(NULL, 'benefit', 'PHONE_PRIVATE', 'amount', 'Telefon privat', 47),
(NULL, 'benefit', 'OTHER_BENEFIT', 'amount', 'Sonstiger Sachbezug', 48),
-- G) Meta/Notizen (2)
(NULL, 'memo', 'COMMENT', 'none', 'Freitext Kommentar', 49),
(NULL, 'memo', 'ADJUSTMENT_NOTE', 'none', 'Korrekturhinweis', 50)
ON CONFLICT DO NOTHING;

-- 3c) Monthly aggregates
CREATE TABLE IF NOT EXISTS public.time_aggregates_monthly (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  employment_id uuid REFERENCES public.employee_employments(id),
  year int NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 12),
  code text NOT NULL, -- WORK, NIGHT, SUNDAY, etc.
  quantity numeric(10,2) NOT NULL DEFAULT 0,
  unit text DEFAULT 'hours',
  created_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, year, month, code)
);

ALTER TABLE public.time_aggregates_monthly ENABLE ROW LEVEL SECURITY;

CREATE POLICY time_agg_tenant_read ON public.time_aggregates_monthly
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY time_agg_tenant_write ON public.time_aggregates_monthly
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_aggregates_monthly TO authenticated;

CREATE TABLE IF NOT EXISTS public.absence_aggregates_monthly (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  employment_id uuid REFERENCES public.employee_employments(id),
  year int NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 12),
  code text NOT NULL, -- VACATION, SICK, etc.
  quantity numeric(10,2) NOT NULL DEFAULT 0,
  unit text DEFAULT 'days',
  created_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, year, month, code)
);

ALTER TABLE public.absence_aggregates_monthly ENABLE ROW LEVEL SECURITY;

CREATE POLICY absence_agg_tenant_read ON public.absence_aggregates_monthly
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY absence_agg_tenant_write ON public.absence_aggregates_monthly
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.absence_aggregates_monthly TO authenticated;

-- =====================================================
-- PHASE 4: VALIDATION ENGINE (HR-Core)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.validation_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE, -- NULL = system default
  country text NOT NULL DEFAULT 'DE',
  contract_type_code text, -- NULL = all types
  field_path text NOT NULL, -- e.g. 'person.birth_date', 'employment.weekly_hours'
  severity text NOT NULL DEFAULT 'WARNING' CHECK (severity IN ('BLOCKER', 'WARNING')),
  message_de text NOT NULL,
  message_en text,
  is_active boolean DEFAULT true,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_validation_rules_tenant_country_contract_field
  ON public.validation_rules (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), country, COALESCE(contract_type_code, '__ALL__'), field_path);

ALTER TABLE public.validation_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY validation_rules_read ON public.validation_rules
  FOR SELECT USING (tenant_id IS NULL OR tenant_id = public.current_tenant_id());

CREATE POLICY validation_rules_write ON public.validation_rules
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.validation_rules TO authenticated;

-- Seed DE validation rules (Pflichtfeldmatrix)
INSERT INTO public.validation_rules (tenant_id, country, contract_type_code, field_path, severity, message_de, sort_order) VALUES
-- A) Person/Stammdaten - all types
(NULL, 'DE', NULL, 'person.first_name', 'BLOCKER', 'Vorname fehlt', 1),
(NULL, 'DE', NULL, 'person.last_name', 'BLOCKER', 'Nachname fehlt', 2),
(NULL, 'DE', NULL, 'person.birth_date', 'BLOCKER', 'Geburtsdatum fehlt', 3),
(NULL, 'DE', NULL, 'person.nationality', 'WARNING', 'Staatsangehörigkeit fehlt', 4),
(NULL, 'DE', NULL, 'person.address_street', 'BLOCKER', 'Adresse: Straße fehlt', 5),
(NULL, 'DE', NULL, 'person.address_zip', 'BLOCKER', 'Adresse: PLZ fehlt', 6),
(NULL, 'DE', NULL, 'person.address_city', 'BLOCKER', 'Adresse: Ort fehlt', 7),
(NULL, 'DE', NULL, 'person.address_country', 'BLOCKER', 'Adresse: Land fehlt', 8),
(NULL, 'DE', NULL, 'person.email', 'WARNING', 'E-Mail fehlt', 9),
(NULL, 'DE', NULL, 'person.phone', 'WARNING', 'Telefon fehlt', 10),
(NULL, 'DE', NULL, 'person.bank_iban', 'BLOCKER', 'Bank: IBAN fehlt (Auszahlung)', 11),
(NULL, 'DE', NULL, 'person.bank_bic', 'WARNING', 'Bank: BIC fehlt', 12),
(NULL, 'DE', NULL, 'person.tax_id', 'BLOCKER', 'Steuer-ID fehlt', 13),
(NULL, 'DE', NULL, 'person.social_security_no', 'WARNING', 'Sozialversicherungsnummer fehlt', 14),
-- B) Employment - all types
(NULL, 'DE', NULL, 'employment.legal_entity_id', 'BLOCKER', 'Arbeitgeber (Legal Entity) fehlt', 20),
(NULL, 'DE', NULL, 'employment.employee_no', 'BLOCKER', 'Personalnummer fehlt', 21),
(NULL, 'DE', NULL, 'employment.start_date', 'BLOCKER', 'Eintrittsdatum fehlt', 22),
(NULL, 'DE', NULL, 'employment.employment_kind', 'BLOCKER', 'Beschäftigungsart fehlt', 23),
(NULL, 'DE', NULL, 'employment.site', 'BLOCKER', 'Standort/Betriebsstätte fehlt', 24),
(NULL, 'DE', NULL, 'employment.weekly_hours', 'BLOCKER', 'Wochenstunden fehlt', 25),
(NULL, 'DE', NULL, 'employment.pay_type', 'BLOCKER', 'Vergütungsart fehlt', 26),
(NULL, 'DE', NULL, 'employment.currency', 'BLOCKER', 'Währung fehlt', 27),
(NULL, 'DE', NULL, 'employment.cost_center', 'WARNING', 'Kostenstelle fehlt', 28),
(NULL, 'DE', NULL, 'employment.job_title', 'WARNING', 'Tätigkeit/Jobtitel fehlt', 29),
(NULL, 'DE', NULL, 'employment.department', 'WARNING', 'Abteilung fehlt', 30),
(NULL, 'DE', NULL, 'employment.exit_date', 'WARNING', 'Austrittsdatum fehlt (bei Status beendet)', 31),
-- C) Typ-spezifische Regeln
(NULL, 'DE', 'MINIJOB', 'type.mini_job_flag', 'BLOCKER', 'Minijob-Flag nicht gesetzt', 40),
(NULL, 'DE', 'MINIJOB', 'type.entgelt_monitoring', 'WARNING', 'Minijob: Entgeltgrenze-Monitoring nicht aktiv', 41),
(NULL, 'DE', 'WORK_STUDENT', 'type.working_student_flag', 'BLOCKER', 'Werkstudent-Flag nicht gesetzt', 42),
(NULL, 'DE', 'WORK_STUDENT', 'type.enrollment_status', 'BLOCKER', 'Werkstudent: Immatrikulationsstatus fehlt', 43),
(NULL, 'DE', 'WORK_STUDENT', 'type.enrollment_valid_until', 'BLOCKER', 'Werkstudent: Nachweis gültig bis fehlt', 44),
(NULL, 'DE', 'APPRENTICE', 'type.apprentice_flag', 'BLOCKER', 'Azubi-Flag nicht gesetzt', 45),
(NULL, 'DE', 'APPRENTICE', 'type.occupation_name', 'BLOCKER', 'Azubi: Ausbildungsberuf fehlt', 46),
(NULL, 'DE', 'APPRENTICE', 'type.training_start', 'BLOCKER', 'Azubi: Ausbildungsstart fehlt', 47),
(NULL, 'DE', 'APPRENTICE', 'type.training_end', 'WARNING', 'Azubi: Ausbildungsende geplant fehlt', 48),
(NULL, 'DE', 'INTERNSHIP', 'type.internship_type', 'BLOCKER', 'Praktikum: Pflicht/Freiwillig fehlt', 49),
(NULL, 'DE', 'INTERNSHIP', 'type.institution', 'WARNING', 'Praktikum: Bildungsträger fehlt', 50),
(NULL, 'DE', 'INTERNSHIP', 'type.supervisor', 'WARNING', 'Praktikum: Betreuer fehlt', 51),
(NULL, 'DE', 'TEMP_WORKER', 'type.temp_worker_flag', 'BLOCKER', 'Leiharbeit-Flag nicht gesetzt', 52),
(NULL, 'DE', 'TEMP_WORKER', 'type.staffing_agency', 'BLOCKER', 'Leiharbeit: Verleiher (Firma) fehlt', 53),
(NULL, 'DE', 'TEMP_WORKER', 'type.client_company', 'BLOCKER', 'Leiharbeit: Einsatzbetrieb/Entleiher fehlt', 54),
(NULL, 'DE', 'TEMP_WORKER', 'type.assignment_period', 'BLOCKER', 'Leiharbeit: Einsatzzeitraum fehlt', 55),
-- D) Salary
(NULL, 'DE', 'FULL_TIME', 'salary.monthly_amount', 'BLOCKER', 'Monatsgehalt fehlt (Vollzeit)', 60),
(NULL, 'DE', 'PART_TIME', 'salary.monthly_amount', 'BLOCKER', 'Monatsgehalt fehlt (Teilzeit)', 61),
(NULL, 'DE', 'MINIJOB', 'salary.hourly_rate', 'BLOCKER', 'Stundenlohn fehlt (Minijob)', 62),
(NULL, 'DE', 'WORK_STUDENT', 'salary.hourly_rate', 'BLOCKER', 'Stundenlohn fehlt (Werkstudent)', 63),
(NULL, 'DE', 'TEMP_WORKER', 'salary.hourly_rate', 'BLOCKER', 'Stundenlohn fehlt (Leiharbeit)', 64)
ON CONFLICT DO NOTHING;

-- Validation results (per period run)
CREATE TABLE IF NOT EXISTS public.payroll_validation_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  pay_period_id uuid NOT NULL REFERENCES public.pay_periods(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  rule_id uuid REFERENCES public.validation_rules(id),
  severity text NOT NULL,
  field_path text,
  message text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_validation_results_period ON public.payroll_validation_results(pay_period_id);
CREATE INDEX IF NOT EXISTS idx_validation_results_employee ON public.payroll_validation_results(employee_id);

ALTER TABLE public.payroll_validation_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY validation_results_tenant_read ON public.payroll_validation_results
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY validation_results_tenant_write ON public.payroll_validation_results
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payroll_validation_results TO authenticated;

-- =====================================================
-- PHASE 5: DATEV INTEGRATION LAYER (HR-Core)
-- =====================================================

-- 5a) DATEV targets
CREATE TABLE IF NOT EXISTS public.datev_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  program text NOT NULL DEFAULT 'LODAS' CHECK (program IN ('LODAS', 'LUG')),
  advisor_no text, -- Beraternummer (Kanzlei)
  client_no text, -- Mandantennummer
  default_currency text DEFAULT 'EUR',
  notes text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, name)
);

ALTER TABLE public.datev_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY datev_targets_tenant_read ON public.datev_targets
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY datev_targets_tenant_write ON public.datev_targets
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.datev_targets TO authenticated;

-- 5a) Code mappings (internal -> DATEV)
CREATE TABLE IF NOT EXISTS public.datev_code_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  datev_target_id uuid NOT NULL REFERENCES public.datev_targets(id) ON DELETE CASCADE,
  internal_line_type text NOT NULL,
  internal_code text NOT NULL,
  datev_wage_type text NOT NULL, -- DATEV Lohnart/Schlüssel
  datev_field text, -- Optional: field-level mapping
  unit_handling text DEFAULT 'hours' CHECK (unit_handling IN ('hours', 'days', 'amount', 'percent')),
  sign text DEFAULT 'plus' CHECK (sign IN ('plus', 'minus')),
  valid_from date,
  valid_to date,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_datev_code_mappings_target_type_code_from
  ON public.datev_code_mappings (datev_target_id, internal_line_type, internal_code, COALESCE(valid_from, '1900-01-01'::date));

CREATE INDEX IF NOT EXISTS idx_datev_mappings_target ON public.datev_code_mappings(datev_target_id);

ALTER TABLE public.datev_code_mappings ENABLE ROW LEVEL SECURITY;

CREATE POLICY datev_mappings_tenant_read ON public.datev_code_mappings
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY datev_mappings_tenant_write ON public.datev_code_mappings
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.datev_code_mappings TO authenticated;

-- 5a) Integration endpoints
CREATE TABLE IF NOT EXISTS public.integration_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'MANUAL' CHECK (type IN ('DATEV_ASCII', 'SFTP', 'MANUAL')),
  name text NOT NULL,
  config_json jsonb DEFAULT '{}'::jsonb,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, name)
);

ALTER TABLE public.integration_endpoints ENABLE ROW LEVEL SECURITY;

CREATE POLICY integration_endpoints_tenant_read ON public.integration_endpoints
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY integration_endpoints_tenant_write ON public.integration_endpoints
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.integration_endpoints TO authenticated;

-- 5b) Export runs
CREATE TABLE IF NOT EXISTS public.export_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  pay_period_id uuid NOT NULL REFERENCES public.pay_periods(id) ON DELETE CASCADE,
  integration_endpoint_id uuid REFERENCES public.integration_endpoints(id),
  datev_target_id uuid REFERENCES public.datev_targets(id),
  status text NOT NULL DEFAULT 'CREATED' CHECK (status IN ('CREATED', 'GENERATED', 'DELIVERED', 'FAILED', 'CANCELED')),
  employees_total int DEFAULT 0,
  employees_exported int DEFAULT 0,
  lines_total int DEFAULT 0,
  total_amount numeric(14,2) DEFAULT 0,
  currency text DEFAULT 'EUR',
  warnings_count int DEFAULT 0,
  errors_count int DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_export_runs_period ON public.export_runs(pay_period_id);

ALTER TABLE public.export_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY export_runs_tenant_read ON public.export_runs
  FOR SELECT USING (tenant_id = public.current_tenant_id());

CREATE POLICY export_runs_tenant_write ON public.export_runs
  FOR ALL USING (tenant_id = public.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.export_runs TO authenticated;

-- 5b) Export files
CREATE TABLE IF NOT EXISTS public.export_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  export_run_id uuid NOT NULL REFERENCES public.export_runs(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('DATEV_ASCII', 'CONTROL_REPORT', 'MANIFEST')),
  mime_type text DEFAULT 'text/plain',
  file_content text, -- Stored as text for ASCII files
  file_sha256 text,
  bytes int,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.export_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY export_files_read ON public.export_files
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY export_files_write ON public.export_files
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.export_files TO authenticated;

-- 5b) Export errors
CREATE TABLE IF NOT EXISTS public.export_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  export_run_id uuid NOT NULL REFERENCES public.export_runs(id) ON DELETE CASCADE,
  severity text NOT NULL DEFAULT 'WARNING' CHECK (severity IN ('WARNING', 'ERROR')),
  employee_id uuid REFERENCES public.employees(id),
  code text, -- e.g. MISSING_TAX_ID, MISSING_MAPPING
  message text NOT NULL,
  context_json jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.export_errors ENABLE ROW LEVEL SECURITY;

CREATE POLICY export_errors_read ON public.export_errors
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

CREATE POLICY export_errors_write ON public.export_errors
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.export_runs er
      WHERE er.id = export_run_id AND er.tenant_id = public.current_tenant_id()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.export_errors TO authenticated;

-- =====================================================
-- PHASE 2b: Recreate v_payroll_export view
-- =====================================================

CREATE OR REPLACE VIEW public.v_payroll_export AS
SELECT
  e.id AS employee_id,
  e.employee_number,
  e.first_name,
  e.last_name,
  e.email,
  e.job_title,
  e.birth_date,
  e.nationality,
  -- Bank
  e.bank_iban,
  e.bank_bic,
  e.bank_name,
  e.bank_account_holder,
  -- Tax & Social
  e.social_security_number,
  e.tax_id,
  e.tax_class,
  e.church_tax,
  e.health_insurance_type,
  e.health_insurance_name,
  e.health_insurance_number,
  e.children_count,
  -- Employment
  ee.employment_kind,
  ee.weekly_hours,
  ee.pay_type,
  ee.hourly_rate,
  ee.monthly_salary,
  ee.is_limited_term,
  ee.contract_end_date,
  -- Legal Entity
  le.name AS legal_entity_name,
  le.registration_no AS legal_entity_registration_no,
  -- Pay Grade (HR+)
  pgd.code AS pay_grade_code,
  pgd.name AS pay_grade_name,
  epa.experience_level,
  pgv.base_salary_monthly,
  pgv.weekly_hours AS pay_grade_weekly_hours,
  pgv.vacation_days_base,
  -- VWL
  e.vwl_participation,
  e.vwl_employer_amount,
  e.vwl_employee_amount,
  e.vwl_contract_number,
  e.vwl_bank_name,
  -- Pension
  e.pension_participation,
  e.pension_employee_contribution,
  -- Company Car
  e.company_car,
  e.company_car_type,
  e.company_car_license_plate,
  e.company_car_taxation_method,
  e.company_car_list_price,
  e.company_car_distance_km,
  -- Org
  d.name AS department_name,
  l.name AS location_name,
  cc.code AS cost_center_code,
  cc.name AS cost_center_name,
  -- Address
  ep.address_line1,
  ep.postal_code,
  ep.city,
  ep.country_code,
  -- Tenant
  e.tenant_id
FROM public.employees e
LEFT JOIN public.employee_profiles ep ON ep.employee_id = e.id
LEFT JOIN public.employee_employments ee ON ee.employee_id = e.id
  AND ee.valid_from <= CURRENT_DATE
  AND (ee.valid_to IS NULL OR ee.valid_to >= CURRENT_DATE)
LEFT JOIN public.legal_entities le ON le.id = ee.legal_entity_id
LEFT JOIN public.departments d ON d.id = COALESCE(ee.department_id, e.department_id)
LEFT JOIN public.locations l ON l.id = COALESCE(ee.location_id, e.location_id)
LEFT JOIN public.cost_centers cc ON cc.id = e.cost_center_id
LEFT JOIN public.hrplus_employee_pay_assignments epa ON epa.employee_id = e.id
  AND epa.valid_from <= CURRENT_DATE
  AND (epa.valid_to IS NULL OR epa.valid_to >= CURRENT_DATE)
LEFT JOIN public.hrplus_pay_grade_definitions pgd ON pgd.id = epa.pay_grade_definition_id
LEFT JOIN public.hrplus_pay_grade_versions pgver ON pgver.collective_agreement_id = pgd.collective_agreement_id
  AND pgver.effective_from <= CURRENT_DATE
  AND (pgver.effective_to IS NULL OR pgver.effective_to >= CURRENT_DATE)
  AND pgver.is_draft = false
LEFT JOIN public.hrplus_pay_grade_values pgv ON pgv.pay_grade_version_id = pgver.id
  AND pgv.pay_grade_definition_id = pgd.id
  AND pgv.experience_level = epa.experience_level
WHERE e.is_active = true;

-- =====================================================
-- Aggregate function: fill period data from time/absence
-- =====================================================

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
  FROM public.pay_periods WHERE id = p_pay_period_id;

  IF v_tenant_id IS NULL THEN RETURN; END IF;

  v_month_start := make_date(v_year, v_month, 1);
  v_month_end := (v_month_start + interval '1 month' - interval '1 day')::date;

  -- Aggregate time entries
  INSERT INTO public.time_aggregates_monthly (tenant_id, employee_id, year, month, code, quantity, unit)
  SELECT
    v_tenant_id,
    te.employee_id,
    v_year,
    v_month,
    COALESCE(te.entry_type, 'WORK'),
    SUM(te.worked_hours),
    'hours'
  FROM public.time_entries te
  WHERE te.tenant_id = v_tenant_id
    AND te.entry_date BETWEEN v_month_start AND v_month_end
  GROUP BY te.employee_id, te.entry_type
  ON CONFLICT (employee_id, year, month, code) DO UPDATE
    SET quantity = EXCLUDED.quantity;

  -- Aggregate absence entries
  INSERT INTO public.absence_aggregates_monthly (tenant_id, employee_id, year, month, code, quantity, unit)
  SELECT
    v_tenant_id,
    lr.employee_id,
    v_year,
    v_month,
    COALESCE(lt.code, 'OTHER_ABSENCE'),
    SUM(lr.days_count),
    'days'
  FROM public.leave_requests lr
  JOIN public.leave_types lt ON lt.id = lr.leave_type_id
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
