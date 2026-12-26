-- Storage bucket for finance document attachments (invoices, expense receipts, receipt scans, …)
-- Referenced by attachment-storage-actions.ts and 20260706150000_finance_receipt_scan.sql.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'finance-documents',
  'finance-documents',
  false,
  15728640,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]::text[]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS finance_documents_storage_select ON storage.objects;
CREATE POLICY finance_documents_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'finance-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_documents_storage_insert ON storage.objects;
CREATE POLICY finance_documents_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'finance-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS finance_documents_storage_update ON storage.objects;
CREATE POLICY finance_documents_storage_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'finance-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_finance_role()
  )
  WITH CHECK (
    bucket_id = 'finance-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS finance_documents_storage_delete ON storage.objects;
CREATE POLICY finance_documents_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'finance-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_finance_role()
  );
