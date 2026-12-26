-- projects.photo_url
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS photo_url text;
COMMENT ON COLUMN public.projects.photo_url IS 'Public URL to project photo in project-photos storage';

-- Storage bucket (2MB, jpeg/png/webp)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-photos',
  'project-photos',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS project_photos_read ON storage.objects;
CREATE POLICY project_photos_read ON storage.objects
  FOR SELECT USING (bucket_id = 'project-photos');

DROP POLICY IF EXISTS project_photos_insert ON storage.objects;
CREATE POLICY project_photos_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'project-photos'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS project_photos_update ON storage.objects;
CREATE POLICY project_photos_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'project-photos'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  )
  WITH CHECK (
    bucket_id = 'project-photos'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS project_photos_delete ON storage.objects;
CREATE POLICY project_photos_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'project-photos'
    AND split_part(name, '/', 1) = public.current_tenant_id()::text
  );

-- Workspace list collapse prefs (mirrors sidebar_nav_favorites)
CREATE TABLE IF NOT EXISTS public.projects_workspace_user_prefs (
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  list_collapsed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);

DROP TRIGGER IF EXISTS set_updated_at_projects_workspace_user_prefs
  ON public.projects_workspace_user_prefs;
CREATE TRIGGER set_updated_at_projects_workspace_user_prefs
  BEFORE UPDATE ON public.projects_workspace_user_prefs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects_workspace_user_prefs TO authenticated;
ALTER TABLE public.projects_workspace_user_prefs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS projects_workspace_user_prefs_select ON public.projects_workspace_user_prefs;
CREATE POLICY projects_workspace_user_prefs_select ON public.projects_workspace_user_prefs
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS projects_workspace_user_prefs_insert ON public.projects_workspace_user_prefs;
CREATE POLICY projects_workspace_user_prefs_insert ON public.projects_workspace_user_prefs
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS projects_workspace_user_prefs_update ON public.projects_workspace_user_prefs;
CREATE POLICY projects_workspace_user_prefs_update ON public.projects_workspace_user_prefs
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid())
  WITH CHECK (tenant_id = public.current_tenant_id() AND user_id = auth.uid());

DROP POLICY IF EXISTS projects_workspace_user_prefs_delete ON public.projects_workspace_user_prefs;
CREATE POLICY projects_workspace_user_prefs_delete ON public.projects_workspace_user_prefs
  FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND user_id = auth.uid());
