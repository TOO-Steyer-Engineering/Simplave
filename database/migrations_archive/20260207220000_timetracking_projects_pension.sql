-- =====================================================
-- PART 1: Projects for Time Tracking
-- =====================================================

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  status text DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'ON_HOLD', 'CANCELLED')),
  start_date date,
  end_date date,
  budget_hours numeric(10,2),
  is_billable boolean DEFAULT true,
  customer_name text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(tenant_id, code)
);

-- Add columns if table already exists
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS status text DEFAULT 'ACTIVE';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS budget_hours numeric(10,2);
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS is_billable boolean DEFAULT true;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS customer_name text;

CREATE INDEX IF NOT EXISTS idx_projects_tenant ON public.projects(tenant_id);
DO $$ BEGIN
  CREATE INDEX idx_projects_status ON public.projects(status);
EXCEPTION WHEN duplicate_table THEN NULL;
END $$;

-- =====================================================
-- PART 2: Extend time_entries with cost_center and project
-- =====================================================

ALTER TABLE public.time_entries ADD COLUMN IF NOT EXISTS cost_center_id uuid REFERENCES public.cost_centers(id);
ALTER TABLE public.time_entries ADD COLUMN IF NOT EXISTS description text;

-- Update project_id to reference projects table if it exists but has no FK
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'time_entries' 
    AND column_name = 'project_id'
  ) THEN
    -- Column exists, just add FK if missing
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints tc
      JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
      WHERE tc.table_name = 'time_entries' AND ccu.column_name = 'project_id' AND tc.constraint_type = 'FOREIGN KEY'
    ) THEN
      ALTER TABLE public.time_entries 
        ADD CONSTRAINT fk_time_entries_project 
        FOREIGN KEY (project_id) REFERENCES public.projects(id);
    END IF;
  END IF;
END $$;

-- =====================================================
-- PART 3: Timesheet Uploads (signed timesheets)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.timesheet_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  year_month text NOT NULL, -- Format: YYYY-MM
  file_path text NOT NULL, -- Path in Supabase Storage
  file_name text NOT NULL,
  uploaded_at timestamptz DEFAULT now(),
  uploaded_by uuid REFERENCES auth.users(id),
  status text DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  approved_at timestamptz,
  approved_by uuid REFERENCES auth.users(id),
  notes text,
  UNIQUE(employee_id, year_month)
);

CREATE INDEX IF NOT EXISTS idx_timesheet_uploads_employee ON public.timesheet_uploads(employee_id);

-- =====================================================
-- PART 4: Employee Pension (Betriebliche Altersvorsorge)
-- =====================================================

ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS pension_participation boolean DEFAULT false;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS pension_employee_contribution numeric(8,2) DEFAULT 0; -- Eigenanteil in EUR

-- =====================================================
-- PART 5: RLS Policies
-- =====================================================

-- Projects RLS
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY projects_tenant ON public.projects
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- Timesheet Uploads RLS
ALTER TABLE public.timesheet_uploads ENABLE ROW LEVEL SECURITY;

CREATE POLICY timesheet_uploads_own_or_tenant ON public.timesheet_uploads
  FOR SELECT USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY timesheet_uploads_own_insert ON public.timesheet_uploads
  FOR INSERT WITH CHECK (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR tenant_id = public.current_tenant_id()
  );

CREATE POLICY timesheet_uploads_tenant_manage ON public.timesheet_uploads
  FOR ALL USING (tenant_id = public.current_tenant_id());

-- =====================================================
-- PART 6: Grants
-- =====================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.timesheet_uploads TO authenticated;

-- =====================================================
-- PART 7: Storage bucket for timesheets
-- =====================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'timesheets',
  'timesheets',
  false,
  10485760, -- 10MB limit
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for timesheets bucket
CREATE POLICY "Authenticated users can upload timesheets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'timesheets');

CREATE POLICY "Authenticated users can view timesheets"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'timesheets');

CREATE POLICY "Authenticated users can delete timesheets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'timesheets');
