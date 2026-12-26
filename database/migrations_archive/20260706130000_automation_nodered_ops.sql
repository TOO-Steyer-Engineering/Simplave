-- =====================================================
-- Automation operations layer (Node-RED engine)
--
-- 1) Event outbox (`automation.events`): DB triggers write business
--    events (order created, invoice paid, stock low, CRM lead,
--    ticket closed); the EasyERP Node-RED trigger node polls them
--    via /api/automations-api/events.
-- 2) Run log (`automation.workflow_runs`): which workflows ran,
--    how long, with which payload, success/error — enables the
--    runs list, failure monitoring and retry.
-- 3) Change audit (`automation.workflow_audit`): who deployed or
--    changed which flow, when (written by the auth reverse proxy).
-- 4) Easy-mode workflows (`automation.easy_workflows`): the simple
--    editor's definitions; compiled to Node-RED flows via Admin API.
--
-- Access model: these tables are server-only (service_role via
-- PostgREST). No grants to anon/authenticated; the browser only sees
-- them through admin-gated server actions. The legacy n8n DB role
-- keeps its read-only automation views untouched.
-- =====================================================

CREATE SCHEMA IF NOT EXISTS automation;

-- ─────────────────────────────────────────────────────
-- Event outbox
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS automation.events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid,
  event_type text NOT NULL,
  entity_id uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  /** Retry-Einspeisungen verweisen auf den ursprünglichen Lauf. */
  retry_of_run_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_automation_events_type_id
  ON automation.events (event_type, id);
CREATE INDEX IF NOT EXISTS idx_automation_events_tenant
  ON automation.events (tenant_id, id);

-- Zentrale Emit-Funktion (SECURITY DEFINER, damit Trigger auf Tabellen
-- beliebiger Schemas schreiben dürfen, ohne dass deren Rollen Rechte auf
-- automation.events brauchen).
CREATE OR REPLACE FUNCTION automation.emit_event(
  p_event_type text,
  p_tenant_id uuid,
  p_entity_id uuid,
  p_payload jsonb
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = automation
AS $$
  INSERT INTO automation.events (tenant_id, event_type, entity_id, payload)
  VALUES (p_tenant_id, p_event_type, p_entity_id, COALESCE(p_payload, '{}'::jsonb));
$$;

-- ─────────────────────────────────────────────────────
-- Workflow run log
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS automation.workflow_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  workflow_id text NOT NULL,
  workflow_name text,
  trigger_event text,
  status text NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'success', 'error')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  error_message text,
  payload jsonb,
  retry_of uuid REFERENCES automation.workflow_runs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_automation_runs_started
  ON automation.workflow_runs (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_runs_workflow
  ON automation.workflow_runs (workflow_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_runs_status
  ON automation.workflow_runs (status, started_at DESC);

-- ─────────────────────────────────────────────────────
-- Flow change audit (deploys via the reverse proxy)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS automation.workflow_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  workflow_id text,
  actor_email text,
  actor_user_id uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_automation_audit_created
  ON automation.workflow_audit (created_at DESC);

-- ─────────────────────────────────────────────────────
-- Easy-mode workflow definitions
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS automation.easy_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  description text,
  definition jsonb NOT NULL,
  nodered_flow_id text,
  mode text NOT NULL DEFAULT 'easy' CHECK (mode IN ('easy', 'advanced')),
  enabled boolean NOT NULL DEFAULT false,
  created_by_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_automation_easy_workflows_tenant
  ON automation.easy_workflows (tenant_id, updated_at DESC);

DROP TRIGGER IF EXISTS set_updated_at_automation_easy_workflows ON automation.easy_workflows;
CREATE TRIGGER set_updated_at_automation_easy_workflows
  BEFORE UPDATE ON automation.easy_workflows
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- Outbox triggers on business tables (defensive: only where the
-- module exists, so the migration runs on partial installations)
-- ─────────────────────────────────────────────────────

-- Auftrag erstellt
DO $$
BEGIN
  IF to_regclass('finance.orders') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION automation.trg_order_created()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = automation AS $fn$
    BEGIN
      PERFORM automation.emit_event('orderCreated', NEW.tenant_id, NEW.id, jsonb_build_object(
        'orderId', NEW.id,
        'orderNumber', NEW.order_number,
        'status', NEW.status
      ));
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS automation_order_created ON finance.orders;
    CREATE TRIGGER automation_order_created
      AFTER INSERT ON finance.orders
      FOR EACH ROW EXECUTE FUNCTION automation.trg_order_created();
  END IF;
END $$;

-- Rechnung bezahlt
DO $$
BEGIN
  IF to_regclass('finance.invoices') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION automation.trg_invoice_paid()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = automation AS $fn$
    BEGIN
      IF NEW.status = 'paid' AND OLD.status IS DISTINCT FROM 'paid' THEN
        PERFORM automation.emit_event('invoicePaid', NEW.tenant_id, NEW.id, jsonb_build_object(
          'invoiceId', NEW.id,
          'invoiceNumber', NEW.invoice_number,
          'customerId', NEW.customer_id,
          'currencyCode', NEW.currency_code,
          'totalGrossMinor', NEW.total_gross_minor
        ));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS automation_invoice_paid ON finance.invoices;
    CREATE TRIGGER automation_invoice_paid
      AFTER UPDATE ON finance.invoices
      FOR EACH ROW EXECUTE FUNCTION automation.trg_invoice_paid();
  END IF;
END $$;

-- CRM Lead erstellt
DO $$
BEGIN
  IF to_regclass('crm.leads') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION automation.trg_crm_lead_created()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = automation AS $fn$
    BEGIN
      PERFORM automation.emit_event('crmLeadCreated', NEW.tenant_id, NEW.id, jsonb_build_object(
        'leadId', NEW.id,
        'company', NEW.company,
        'contactName', NEW.contact_name,
        'email', NEW.email,
        'source', NEW.source,
        'priority', NEW.priority
      ));
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS automation_crm_lead_created ON crm.leads;
    CREATE TRIGGER automation_crm_lead_created
      AFTER INSERT ON crm.leads
      FOR EACH ROW EXECUTE FUNCTION automation.trg_crm_lead_created();
  END IF;
END $$;

-- Lagerbestand unter Mindestbestand
DO $$
BEGIN
  IF to_regclass('inventory.stock_levels') IS NOT NULL
     AND to_regclass('inventory.articles') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION automation.trg_stock_low()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = automation, inventory AS $fn$
    DECLARE
      v_min numeric;
      v_article_number text;
      v_article_name text;
    BEGIN
      SELECT a.min_stock_level, a.article_number, a.name
      INTO v_min, v_article_number, v_article_name
      FROM inventory.articles a
      WHERE a.id = NEW.article_id;

      IF v_min IS NOT NULL AND v_min > 0
         AND NEW.quantity_on_hand < v_min
         AND (TG_OP = 'INSERT' OR OLD.quantity_on_hand >= v_min) THEN
        PERFORM automation.emit_event('stockLow', NEW.tenant_id, NEW.article_id, jsonb_build_object(
          'articleId', NEW.article_id,
          'articleNumber', v_article_number,
          'articleName', v_article_name,
          'warehouseId', NEW.warehouse_id,
          'quantityOnHand', NEW.quantity_on_hand,
          'minStockLevel', v_min
        ));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS automation_stock_low ON inventory.stock_levels;
    CREATE TRIGGER automation_stock_low
      AFTER INSERT OR UPDATE OF quantity_on_hand ON inventory.stock_levels
      FOR EACH ROW EXECUTE FUNCTION automation.trg_stock_low();
  END IF;
END $$;

-- Ticket/Aufgabe geschlossen
DO $$
BEGIN
  IF to_regclass('public.tenant_tasks') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION automation.trg_ticket_closed()
    RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = automation AS $fn$
    BEGIN
      IF NEW.status = 'done' AND OLD.status IS DISTINCT FROM 'done' THEN
        PERFORM automation.emit_event('ticketClosed', NEW.tenant_id, NEW.id, jsonb_build_object(
          'taskId', NEW.id,
          'title', NEW.title
        ));
      END IF;
      RETURN NEW;
    END $fn$;
    DROP TRIGGER IF EXISTS automation_ticket_closed ON public.tenant_tasks;
    CREATE TRIGGER automation_ticket_closed
      AFTER UPDATE ON public.tenant_tasks
      FOR EACH ROW EXECUTE FUNCTION automation.trg_ticket_closed();
  END IF;
END $$;

-- ─────────────────────────────────────────────────────
-- Grants: server-only via service_role (PostgREST). Kein Zugriff für
-- anon/authenticated — der Browser geht ausschließlich über
-- admin-geprüfte Server-Actions.
-- ─────────────────────────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA automation TO service_role';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA automation TO service_role';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA automation TO service_role';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA automation GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA automation GRANT USAGE, SELECT ON SEQUENCES TO service_role';
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'automation grants skipped: insufficient privilege.';
END $$;
