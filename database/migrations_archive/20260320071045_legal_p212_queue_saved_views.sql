-- P2.12 – Queue Paging, Advanced Filtering & Saved Views

CREATE TABLE IF NOT EXISTS legal.legal_queue_saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  created_by uuid NOT NULL,
  name text NOT NULL,
  visibility text NOT NULL CHECK (visibility IN ('personal', 'tenant')),
  config_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_queue_saved_views_tenant_updated
  ON legal.legal_queue_saved_views (tenant_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_legal_queue_saved_views_tenant_created_by
  ON legal.legal_queue_saved_views (tenant_id, created_by);

CREATE UNIQUE INDEX IF NOT EXISTS uq_legal_queue_saved_views_owner_name
  ON legal.legal_queue_saved_views (tenant_id, created_by, lower(name));

