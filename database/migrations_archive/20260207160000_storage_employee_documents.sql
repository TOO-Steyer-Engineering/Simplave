-- Storage bucket for employee documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'employee-documents',
  'employee-documents',
  false,
  10485760, -- 10MB limit
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for the bucket
CREATE POLICY "Authenticated users can upload employee documents"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'employee-documents');

CREATE POLICY "Authenticated users can view employee documents"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'employee-documents');

CREATE POLICY "Authenticated users can update employee documents"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'employee-documents');

CREATE POLICY "Authenticated users can delete employee documents"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'employee-documents');

-- Add file_path column to employee_documents if not exists
ALTER TABLE public.employee_documents ADD COLUMN IF NOT EXISTS file_path TEXT;
