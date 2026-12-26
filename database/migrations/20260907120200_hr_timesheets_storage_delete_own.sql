-- Own-employee DELETE on hr-timesheets objects (storage rollback).
-- Replaces the tautological tenant-wide OR from 20260907120100.

BEGIN;

DROP POLICY IF EXISTS hr_timesheets_storage_delete ON storage.objects;
CREATE POLICY hr_timesheets_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'hr-timesheets'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND split_part(name, '/', 2) IN (
      SELECT e.id::text
      FROM public.hr_core_employees e
      WHERE e.user_id = auth.uid()
    )
  );

COMMIT;
