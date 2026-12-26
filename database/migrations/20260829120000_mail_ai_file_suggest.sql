BEGIN;

CREATE TABLE mail.email_ai_file_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES mail.email_accounts(id) ON DELETE CASCADE,
  folder_ids uuid[] NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'done', 'cancelled', 'failed')),
  total_count int NOT NULL DEFAULT 0,
  processed_count int NOT NULL DEFAULT 0,
  auto_applied_count int NOT NULL DEFAULT 0,
  pending_review_count int NOT NULL DEFAULT 0,
  failed_count int NOT NULL DEFAULT 0,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NULL
);

CREATE TABLE mail.email_ai_file_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  run_id uuid NULL REFERENCES mail.email_ai_file_runs(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES mail.email_messages(id) ON DELETE CASCADE,
  proposed jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric(4,3) NOT NULL,
  status text NOT NULL
    CHECK (status IN ('auto_applied', 'pending', 'accepted', 'rejected')),
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, message_id)
);

CREATE INDEX idx_mail_ai_file_runs_tenant ON mail.email_ai_file_runs(tenant_id, created_at DESC);
CREATE INDEX idx_mail_ai_file_suggestions_run ON mail.email_ai_file_suggestions(run_id) WHERE run_id IS NOT NULL;
CREATE INDEX idx_mail_ai_file_suggestions_message ON mail.email_ai_file_suggestions(message_id);

ALTER TABLE mail.email_ai_file_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE mail.email_ai_file_suggestions ENABLE ROW LEVEL SECURITY;

CREATE POLICY email_ai_file_runs_tenant ON mail.email_ai_file_runs
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());
CREATE POLICY email_ai_file_suggestions_tenant ON mail.email_ai_file_suggestions
  USING (tenant_id = mail.current_tenant_id())
  WITH CHECK (tenant_id = mail.current_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON mail.email_ai_file_runs TO authenticated, service_role, mail_service;
GRANT SELECT, INSERT, UPDATE, DELETE ON mail.email_ai_file_suggestions TO authenticated, service_role, mail_service;

-- Worker-Callback laeuft als service_role ohne JWT-Tenant.
-- SET LOCAL gilt nur in derselben Funktion; deshalb Tenant als Argument.
CREATE OR REPLACE FUNCTION mail.search_link_targets_as(
  p_tenant_id uuid,
  p_entity_type text,
  p_query text,
  p_limit int DEFAULT 20
)
RETURNS TABLE (entity_id uuid, label text, number_value text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = mail, public
AS $$
BEGIN
  IF p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context';
  END IF;
  PERFORM set_config('mail.tenant_id', p_tenant_id::text, true);
  RETURN QUERY SELECT * FROM mail.search_link_targets(p_entity_type, p_query, p_limit);
END;
$$;

CREATE OR REPLACE FUNCTION mail.link_message_as(
  p_tenant_id uuid,
  p_message_id uuid,
  p_entity_type text,
  p_entity_id uuid,
  p_link_role text DEFAULT 'primary',
  p_secondary_entities jsonb DEFAULT '[]'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = mail, public
AS $$
BEGIN
  IF p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context';
  END IF;
  PERFORM set_config('mail.tenant_id', p_tenant_id::text, true);
  PERFORM mail.link_message(p_message_id, p_entity_type, p_entity_id, p_link_role, p_secondary_entities);
END;
$$;

GRANT EXECUTE ON FUNCTION mail.search_link_targets_as(uuid, text, text, int) TO authenticated, service_role, mail_service;
GRANT EXECUTE ON FUNCTION mail.link_message_as(uuid, uuid, text, uuid, text, jsonb) TO authenticated, service_role, mail_service;

COMMIT;
