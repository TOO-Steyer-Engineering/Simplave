-- Order line items (Positionen), same shape as finance.offer_items.
-- Also ensure legal_entity_id / snapshot exist on finance.orders.

ALTER TABLE finance.orders
  ADD COLUMN IF NOT EXISTS legal_entity_id uuid NULL
    REFERENCES public.hr_core_legal_entities(id) ON DELETE SET NULL;

ALTER TABLE finance.orders
  ADD COLUMN IF NOT EXISTS company_snapshot jsonb NULL;

-- Order line items (Positionen), same shape as finance.offer_items.

CREATE TABLE IF NOT EXISTS finance.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES finance.orders(id) ON DELETE CASCADE,

  position int NOT NULL,
  title text NOT NULL,
  description text,
  quantity numeric NOT NULL DEFAULT 1,
  unit text,
  unit_price_minor bigint NOT NULL DEFAULT 0,
  total_net_minor bigint NOT NULL DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_order_items_position
  ON finance.order_items(order_id, position);

ALTER TABLE finance.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS order_items_tenant_read ON finance.order_items;
CREATE POLICY order_items_tenant_read ON finance.order_items
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS order_items_finance_write ON finance.order_items;
CREATE POLICY order_items_finance_write ON finance.order_items
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.order_items TO authenticated;
