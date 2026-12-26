-- Projekt ↔ Finance-Angebot/Auftrag (bidirektional wie finance_invoices.project_id)

ALTER TABLE finance.offers
  ADD COLUMN IF NOT EXISTS project_id uuid;

ALTER TABLE finance.orders
  ADD COLUMN IF NOT EXISTS project_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'finance_offers_project_id_fkey'
  ) THEN
    ALTER TABLE finance.offers
      ADD CONSTRAINT finance_offers_project_id_fkey
      FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'finance_orders_project_id_fkey'
  ) THEN
    ALTER TABLE finance.orders
      ADD CONSTRAINT finance_orders_project_id_fkey
      FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_finance_offers_tenant_project
  ON finance.offers(tenant_id, project_id)
  WHERE project_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_finance_orders_tenant_project
  ON finance.orders(tenant_id, project_id)
  WHERE project_id IS NOT NULL;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS finance_customer_id uuid;

CREATE OR REPLACE FUNCTION public.finance_offers_enforce_project_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.project_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = NEW.project_id AND p.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'finance.offers: project_id tenant mismatch or unknown project';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.finance_orders_enforce_project_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.project_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = NEW.project_id AND p.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'finance.orders: project_id tenant mismatch or unknown project';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_finance_offers_enforce_project_tenant ON finance.offers;
CREATE TRIGGER trg_finance_offers_enforce_project_tenant
  BEFORE INSERT OR UPDATE OF project_id, tenant_id ON finance.offers
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_offers_enforce_project_tenant();

DROP TRIGGER IF EXISTS trg_finance_orders_enforce_project_tenant ON finance.orders;
CREATE TRIGGER trg_finance_orders_enforce_project_tenant
  BEFORE INSERT OR UPDATE OF project_id, tenant_id ON finance.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.finance_orders_enforce_project_tenant();

CREATE OR REPLACE FUNCTION public.projects_set_finance_document_links(
  p_project_id uuid,
  p_offer_id uuid DEFAULT NULL,
  p_order_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, finance
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := public.current_tenant_id();
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'tenant_not_set';
  END IF;
  IF NOT public.has_permission('projects.manage') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id AND p.tenant_id = v_tenant
  ) THEN
    RAISE EXCEPTION 'unknown_project';
  END IF;

  IF p_offer_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM finance.offers o
      WHERE o.id = p_offer_id AND o.tenant_id = v_tenant
    ) THEN
      RAISE EXCEPTION 'unknown_offer';
    END IF;
    UPDATE finance.offers
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id AND id IS DISTINCT FROM p_offer_id;
    UPDATE finance.offers
      SET project_id = p_project_id
      WHERE id = p_offer_id AND tenant_id = v_tenant;
  ELSE
    UPDATE finance.offers
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id;
  END IF;

  IF p_order_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM finance.orders o
      WHERE o.id = p_order_id AND o.tenant_id = v_tenant
    ) THEN
      RAISE EXCEPTION 'unknown_order';
    END IF;
    UPDATE finance.orders
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id AND id IS DISTINCT FROM p_order_id;
    UPDATE finance.orders
      SET project_id = p_project_id
      WHERE id = p_order_id AND tenant_id = v_tenant;
  ELSE
    UPDATE finance.orders
      SET project_id = NULL
      WHERE tenant_id = v_tenant AND project_id = p_project_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.projects_set_finance_document_links(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.projects_set_finance_document_links(uuid, uuid, uuid) TO authenticated;
