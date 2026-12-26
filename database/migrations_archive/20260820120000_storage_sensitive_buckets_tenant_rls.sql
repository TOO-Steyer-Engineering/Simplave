-- Härtet Storage-RLS für sensible Buckets.
-- employee-documents / qualification-documents: Mandanten-Prefix + HR-Rolle
--   (analog finance-documents). Legacy-Qualifikationspfade ohne tenant_id bleiben
--   über JOIN auf hr_plus_employee_qualifications lesbar.
-- mail-attachments: kein authenticated SELECT mehr — Zugriff nur über die
--   API mit service_role nach Tabellen-RLS.

-- ── employee-documents ────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Authenticated users can upload employee documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view employee documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update employee documents" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete employee documents" ON storage.objects;

DROP POLICY IF EXISTS employee_documents_storage_select ON storage.objects;
CREATE POLICY employee_documents_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'employee-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.hr_core_can_manage()
  );

DROP POLICY IF EXISTS employee_documents_storage_insert ON storage.objects;
CREATE POLICY employee_documents_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'employee-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.hr_core_can_manage()
  );

DROP POLICY IF EXISTS employee_documents_storage_update ON storage.objects;
CREATE POLICY employee_documents_storage_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'employee-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.hr_core_can_manage()
  )
  WITH CHECK (
    bucket_id = 'employee-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS employee_documents_storage_delete ON storage.objects;
CREATE POLICY employee_documents_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'employee-documents'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.hr_core_can_manage()
  );

-- ── qualification-documents ───────────────────────────────────────────────
DROP POLICY IF EXISTS qual_docs_read ON storage.objects;
DROP POLICY IF EXISTS qual_docs_insert ON storage.objects;
DROP POLICY IF EXISTS qual_docs_delete ON storage.objects;

DROP POLICY IF EXISTS qualification_documents_storage_select ON storage.objects;
CREATE POLICY qualification_documents_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'qualification-documents'
    AND public.hr_core_can_manage()
    AND public.has_hr_plus()
    AND (
      split_part(name, '/', 1) = public.current_tenant_id()::text
      OR EXISTS (
        SELECT 1
        FROM public.hr_plus_employee_qualifications q
        WHERE q.tenant_id = public.current_tenant_id()
          AND q.document_path = name
      )
    )
  );

DROP POLICY IF EXISTS qualification_documents_storage_insert ON storage.objects;
CREATE POLICY qualification_documents_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'qualification-documents'
    AND public.hr_core_can_manage()
    AND public.has_hr_plus()
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS qualification_documents_storage_delete ON storage.objects;
CREATE POLICY qualification_documents_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'qualification-documents'
    AND public.hr_core_can_manage()
    AND public.has_hr_plus()
    AND (
      split_part(name, '/', 1) = public.current_tenant_id()::text
      OR EXISTS (
        SELECT 1
        FROM public.hr_plus_employee_qualifications q
        WHERE q.tenant_id = public.current_tenant_id()
          AND q.document_path = name
      )
    )
  );

-- ── mail-attachments: kein direkter Client-Zugriff ────────────────────────
DROP POLICY IF EXISTS "mail attachments read" ON storage.objects;
