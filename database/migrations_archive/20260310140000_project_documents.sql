-- P13: Project Documents table
-- Holds both system-generated and uploaded project documents in a unified register.

CREATE TABLE IF NOT EXISTS public.project_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  source TEXT NOT NULL DEFAULT 'upload' CHECK (source IN ('upload', 'system', 'external')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived', 'superseded')),
  file_path TEXT,
  storage_bucket TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT,
  version_number INTEGER NOT NULL DEFAULT 1,
  parent_document_id UUID REFERENCES public.project_documents(id),
  tags TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.project_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_project_documents"
  ON public.project_documents
  FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX idx_project_documents_project ON public.project_documents(project_id);
CREATE INDEX idx_project_documents_tenant ON public.project_documents(tenant_id);
CREATE INDEX idx_project_documents_category ON public.project_documents(category);
CREATE INDEX idx_project_documents_status ON public.project_documents(status);
