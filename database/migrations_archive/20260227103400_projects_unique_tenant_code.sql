-- Ensure seed upsert works: ON CONFLICT (tenant_id, code)

CREATE UNIQUE INDEX IF NOT EXISTS projects_tenant_code_uq
ON public.projects(tenant_id, code);
