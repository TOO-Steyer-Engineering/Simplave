-- =====================================================
-- CORE 0005: Audit Logs (Finance-specific)
-- Schema: core
-- Comprehensive audit trail for finance operations
-- =====================================================

CREATE TABLE IF NOT EXISTS core.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  entity_type text NOT NULL,           -- e.g. 'customer', 'offer', 'invoice'
  entity_id uuid NOT NULL,
  action text NOT NULL,                -- e.g. 'INSERT', 'UPDATE', 'DELETE', 'STATUS_CHANGE'

  old_value jsonb,
  new_value jsonb,

  actor_user_id uuid NOT NULL,         -- references auth user
  source text NOT NULL DEFAULT 'ui'
    CHECK (source IN ('ui', 'api', 'system')),
  correlation_id uuid,                 -- group related changes

  performed_at timestamptz NOT NULL DEFAULT now()
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_entity
  ON core.audit_logs(tenant_id, entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_performed
  ON core.audit_logs(tenant_id, performed_at DESC);

ALTER TABLE core.audit_logs ENABLE ROW LEVEL SECURITY;

-- Read: finance roles only (audit is sensitive)
DROP POLICY IF EXISTS audit_logs_finance_read ON core.audit_logs;
CREATE POLICY audit_logs_finance_read ON core.audit_logs
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

-- Insert: system/finance roles (for automatic logging)
DROP POLICY IF EXISTS audit_logs_finance_insert ON core.audit_logs;
CREATE POLICY audit_logs_finance_insert ON core.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT ON core.audit_logs TO authenticated;

-- ─────────────────────────────────────────────────────
-- Generic audit trigger function for finance tables
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION core.trg_audit_finance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO core.audit_logs (
      tenant_id, entity_type, entity_id, action,
      new_value, actor_user_id, source
    ) VALUES (
      NEW.tenant_id,
      TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
      NEW.id,
      'INSERT',
      to_jsonb(NEW),
      COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid),
      'ui'
    );
    RETURN NEW;

  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO core.audit_logs (
      tenant_id, entity_type, entity_id, action,
      old_value, new_value, actor_user_id, source
    ) VALUES (
      NEW.tenant_id,
      TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
      NEW.id,
      'UPDATE',
      to_jsonb(OLD),
      to_jsonb(NEW),
      COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid),
      'ui'
    );
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO core.audit_logs (
      tenant_id, entity_type, entity_id, action,
      old_value, actor_user_id, source
    ) VALUES (
      OLD.tenant_id,
      TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME,
      OLD.id,
      'DELETE',
      to_jsonb(OLD),
      COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid),
      'ui'
    );
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;
