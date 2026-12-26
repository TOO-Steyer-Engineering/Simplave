-- P6-02: plus_export_job_items – per-file progress and integrity for export jobs

CREATE TABLE IF NOT EXISTS public.plus_export_job_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  export_job_id uuid NOT NULL REFERENCES public.plus_export_jobs(id) ON DELETE CASCADE,
  module text NOT NULL,
  module_version text NOT NULL,
  path text NOT NULL,
  content_type text NOT NULL,
  sha256 text NOT NULL,
  rows_count int NULL,
  bytes_count bigint NOT NULL DEFAULT 0,
  pii_level text NOT NULL DEFAULT 'none',
  status text NOT NULL DEFAULT 'queued',
  error_code text NULL,
  error_message text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_plus_export_job_items_status CHECK (status IN ('queued', 'running', 'done', 'error')),
  CONSTRAINT uq_plus_export_job_items_tenant_job_path UNIQUE (tenant_id, export_job_id, path)
);

CREATE INDEX IF NOT EXISTS idx_plus_export_job_items_tenant_job_status
  ON public.plus_export_job_items(tenant_id, export_job_id, status);

CREATE TRIGGER plus_export_job_items_updated_at
  BEFORE UPDATE ON public.plus_export_job_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_export_job_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY plus_export_job_items_tenant_admin ON public.plus_export_job_items
  FOR ALL
  USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());

GRANT SELECT, INSERT, UPDATE ON public.plus_export_job_items TO authenticated;
