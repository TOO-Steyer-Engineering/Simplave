-- =====================================================
-- Migration: Employee Photos, Qualification Docs, Enhancements
-- =====================================================

-- 1) Employee Photo URL
ALTER TABLE public.hr_core_employees
  ADD COLUMN IF NOT EXISTS photo_url text;

COMMENT ON COLUMN public.hr_core_employees.photo_url IS 'URL/path to employee photo in storage';

-- 2) Storage bucket for employee photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'employee-photos',
  'employee-photos',
  true,  -- public so images can be displayed without auth
  2097152, -- 2MB limit for photos
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for employee photos
CREATE POLICY "employee_photos_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'employee-photos');

CREATE POLICY "employee_photos_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'employee-photos'
    AND (auth.role() = 'authenticated')
  );

CREATE POLICY "employee_photos_update" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'employee-photos'
    AND (auth.role() = 'authenticated')
  );

CREATE POLICY "employee_photos_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'employee-photos'
    AND (auth.role() = 'authenticated')
  );

-- 3) Storage bucket for qualification documents (certificates)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'qualification-documents',
  'qualification-documents',
  false,
  10485760, -- 10MB
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "qual_docs_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'qualification-documents'
    AND (auth.role() = 'authenticated')
  );

CREATE POLICY "qual_docs_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'qualification-documents'
    AND (auth.role() = 'authenticated')
  );

CREATE POLICY "qual_docs_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'qualification-documents'
    AND (auth.role() = 'authenticated')
  );

-- 4) Add document_path to employee qualifications
ALTER TABLE public.hr_plus_employee_qualifications
  ADD COLUMN IF NOT EXISTS document_path text;

COMMENT ON COLUMN public.hr_plus_employee_qualifications.document_path IS 'Path to certificate/document in qualification-documents bucket';

-- 5) Add rating/score to recruiting candidates for filtering
ALTER TABLE public.hr_plus_candidates
  ADD COLUMN IF NOT EXISTS rating integer CHECK (rating >= 1 AND rating <= 5),
  ADD COLUMN IF NOT EXISTS source text,           -- e.g. WEBSITE, LINKEDIN, REFERRAL, AGENCY
  ADD COLUMN IF NOT EXISTS salary_expectation numeric(12,2),
  ADD COLUMN IF NOT EXISTS available_from date,
  ADD COLUMN IF NOT EXISTS tags text[];            -- searchable tags

-- 6) Add calendar fields to training sessions
ALTER TABLE public.hr_plus_training_sessions
  ADD COLUMN IF NOT EXISTS is_recurring boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS recurrence_pattern text,    -- WEEKLY, MONTHLY, YEARLY
  ADD COLUMN IF NOT EXISTS calendar_color text DEFAULT '#3B82F6',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
