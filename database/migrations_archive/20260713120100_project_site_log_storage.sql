-- Storage buckets for Bautagebuch (plans + entry attachments)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-plans',
  'project-plans',
  false,
  52428800,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/acad',
    'image/vnd.dwg',
    'application/vnd.dwg',
    'application/dgn',
    'application/octet-stream'
  ]::text[]
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-site-log',
  'project-site-log',
  false,
  20971520,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'text/plain'
  ]::text[]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS project_plans_storage_select ON storage.objects;
CREATE POLICY project_plans_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'project-plans'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('projects.sitelog.read')
  );

DROP POLICY IF EXISTS project_plans_storage_insert ON storage.objects;
CREATE POLICY project_plans_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'project-plans'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('projects.sitelog.manage')
  );

DROP POLICY IF EXISTS project_plans_storage_delete ON storage.objects;
CREATE POLICY project_plans_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'project-plans'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('projects.sitelog.manage')
  );

DROP POLICY IF EXISTS project_site_log_storage_select ON storage.objects;
CREATE POLICY project_site_log_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'project-site-log'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('projects.sitelog.read')
  );

DROP POLICY IF EXISTS project_site_log_storage_insert ON storage.objects;
CREATE POLICY project_site_log_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'project-site-log'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('projects.sitelog.write')
  );

DROP POLICY IF EXISTS project_site_log_storage_delete ON storage.objects;
CREATE POLICY project_site_log_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'project-site-log'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
    AND public.has_permission('projects.sitelog.write')
  );
