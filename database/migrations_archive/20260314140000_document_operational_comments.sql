-- P42s: Internal collaboration comments for documents and work items

CREATE TABLE IF NOT EXISTS finance.document_operational_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  work_item_key TEXT,
  parent_comment_id UUID REFERENCES finance.document_operational_comments(id),
  body_text TEXT NOT NULL,
  body_kind TEXT NOT NULL DEFAULT 'plain_text' CHECK (body_kind IN ('plain_text', 'structured')),
  author_id UUID REFERENCES auth.users(id),
  author_label TEXT,
  mentioned_actor_refs JSONB DEFAULT '[]',
  visibility_scope TEXT NOT NULL DEFAULT 'internal' CHECK (visibility_scope IN ('internal', 'team', 'private')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'edited', 'archived', 'deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE finance.document_operational_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_doc_op_comments" ON finance.document_operational_comments;
CREATE POLICY "tenant_isolation_doc_op_comments"
  ON finance.document_operational_comments FOR ALL
  USING (tenant_id = (SELECT current_setting('app.tenant_id', true))::UUID);

CREATE INDEX IF NOT EXISTS idx_doc_op_comments_tenant_doc
  ON finance.document_operational_comments(tenant_id, document_type, document_id);

CREATE INDEX IF NOT EXISTS idx_doc_op_comments_parent
  ON finance.document_operational_comments(parent_comment_id);

CREATE INDEX IF NOT EXISTS idx_doc_op_comments_created
  ON finance.document_operational_comments(tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_doc_op_comments_work_item
  ON finance.document_operational_comments(tenant_id, document_type, document_id, work_item_key);
