-- Bautagebuch: Anwesenheit / Teilnehmer pro Eintrag

CREATE TABLE IF NOT EXISTS public.project_site_log_entry_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  entry_id uuid NOT NULL REFERENCES public.project_site_log_entries(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_site_log_entry_attendees_user
  ON public.project_site_log_entry_attendees(entry_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_site_log_entry_attendees_entry
  ON public.project_site_log_entry_attendees(entry_id);

ALTER TABLE public.project_site_log_entry_attendees ENABLE ROW LEVEL SECURITY;

CREATE POLICY site_log_entry_attendees_select ON public.project_site_log_entry_attendees FOR SELECT
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.project_site_log_entries e
      WHERE e.id = entry_id
        AND public.can_access_project_capability(e.project_id, 'sitelog.read')
    )
  );

CREATE POLICY site_log_entry_attendees_write ON public.project_site_log_entry_attendees FOR ALL
  USING (
    tenant_id = public.current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.project_site_log_entries e
      WHERE e.id = entry_id
        AND public.can_access_project_capability(e.project_id, 'sitelog.write')
    )
  );
