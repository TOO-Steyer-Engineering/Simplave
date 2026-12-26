-- =====================================================
-- FINANCE PLUS 1200: Email Templates & Outbound Messages
-- Schema: finance_plus
-- Multi-language templates, send tracking, attachments
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Email Templates (per type, language, tenant)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_plus.email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,

  type text NOT NULL CHECK (type IN ('offer', 'invoice')),
  language_code text NOT NULL REFERENCES core.languages(code),

  subject_template text NOT NULL,
  body_template_html text,
  body_template_text text,

  is_default boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT now()
);

-- Ensure max one default per tenant/type/language
CREATE UNIQUE INDEX IF NOT EXISTS uq_email_templates_default
  ON finance_plus.email_templates(tenant_id, type, language_code)
  WHERE is_default = true;

ALTER TABLE finance_plus.email_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_templates_read ON finance_plus.email_templates;
CREATE POLICY email_templates_read ON finance_plus.email_templates
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

DROP POLICY IF EXISTS email_templates_write ON finance_plus.email_templates;
CREATE POLICY email_templates_write ON finance_plus.email_templates
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plus.email_templates TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Outbound Messages (send tracking)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_plus.outbound_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,

  entity_type text NOT NULL CHECK (entity_type IN ('offer', 'invoice')),
  entity_id uuid NOT NULL,

  channel text NOT NULL DEFAULT 'email'
    CHECK (channel IN ('email')),

  to_recipients jsonb NOT NULL,        -- array of email strings
  cc_recipients jsonb,
  bcc_recipients jsonb,

  subject text NOT NULL,
  body text NOT NULL,

  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'queued', 'sent', 'failed')),

  sent_at timestamptz,
  sent_by uuid,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_outbound_messages_entity
  ON finance_plus.outbound_messages(tenant_id, entity_type, entity_id);

ALTER TABLE finance_plus.outbound_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS outbound_messages_read ON finance_plus.outbound_messages;
CREATE POLICY outbound_messages_read ON finance_plus.outbound_messages
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

DROP POLICY IF EXISTS outbound_messages_write ON finance_plus.outbound_messages;
CREATE POLICY outbound_messages_write ON finance_plus.outbound_messages
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plus.outbound_messages TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Outbound Message Attachments
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_plus.outbound_message_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  outbound_message_id uuid NOT NULL
    REFERENCES finance_plus.outbound_messages(id) ON DELETE CASCADE,
  file_id uuid NOT NULL
    REFERENCES core.files(id) ON DELETE CASCADE,

  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE finance_plus.outbound_message_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS outbound_attachments_read ON finance_plus.outbound_message_attachments;
CREATE POLICY outbound_attachments_read ON finance_plus.outbound_message_attachments
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

DROP POLICY IF EXISTS outbound_attachments_write ON finance_plus.outbound_message_attachments;
CREATE POLICY outbound_attachments_write ON finance_plus.outbound_message_attachments
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
    AND public.has_finance_plus()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plus.outbound_message_attachments TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Phase-5 Stub: Projects (order-linked)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES finance.orders(id) ON DELETE SET NULL,

  name text NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'completed', 'cancelled')),
  start_date date,
  end_date date,

  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE finance.projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS projects_tenant_read ON finance.projects;
CREATE POLICY projects_tenant_read ON finance.projects
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS projects_finance_write ON finance.projects;
CREATE POLICY projects_finance_write ON finance.projects
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.projects TO authenticated;
