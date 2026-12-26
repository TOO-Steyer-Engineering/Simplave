-- Finance ↔ Inventory product links and delivery note stock integration

-- ─────────────────────────────────────────────────────
-- Delivery note lines
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.delivery_note_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  delivery_note_id uuid NOT NULL REFERENCES finance.delivery_notes(id) ON DELETE CASCADE,
  position int NOT NULL,
  product_id uuid REFERENCES inventory.articles(id) ON DELETE SET NULL,
  warehouse_id uuid REFERENCES inventory.warehouses(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  quantity numeric NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_delivery_note_lines_position
  ON finance.delivery_note_lines (delivery_note_id, position);

CREATE INDEX IF NOT EXISTS idx_delivery_note_lines_note
  ON finance.delivery_note_lines (tenant_id, delivery_note_id);
CREATE INDEX IF NOT EXISTS idx_delivery_note_lines_product
  ON finance.delivery_note_lines (tenant_id, product_id)
  WHERE product_id IS NOT NULL;

ALTER TABLE finance.delivery_note_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS delivery_note_lines_select ON finance.delivery_note_lines;
CREATE POLICY delivery_note_lines_select ON finance.delivery_note_lines
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role());

DROP POLICY IF EXISTS delivery_note_lines_write ON finance.delivery_note_lines;
CREATE POLICY delivery_note_lines_write ON finance.delivery_note_lines
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.delivery_note_lines TO authenticated;

-- ─────────────────────────────────────────────────────
-- Offer items product link
-- ─────────────────────────────────────────────────────
ALTER TABLE finance.offer_items
  ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES inventory.articles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_offer_items_product
  ON finance.offer_items (tenant_id, product_id)
  WHERE product_id IS NOT NULL;

-- ─────────────────────────────────────────────────────
-- AP lines with product link
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.finance_accounts_payable_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  accounts_payable_id uuid NOT NULL REFERENCES public.finance_accounts_payable(id) ON DELETE CASCADE,
  position int NOT NULL,
  product_id uuid REFERENCES inventory.articles(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  quantity numeric NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit text,
  unit_price_minor bigint NOT NULL DEFAULT 0,
  total_net_minor bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_ap_lines_position
  ON public.finance_accounts_payable_lines (accounts_payable_id, position);

CREATE INDEX IF NOT EXISTS idx_finance_ap_lines_ap
  ON public.finance_accounts_payable_lines (tenant_id, accounts_payable_id);
CREATE INDEX IF NOT EXISTS idx_finance_ap_lines_product
  ON public.finance_accounts_payable_lines (tenant_id, product_id)
  WHERE product_id IS NOT NULL;

ALTER TABLE public.finance_accounts_payable_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_accounts_payable_lines_select ON public.finance_accounts_payable_lines;
CREATE POLICY finance_accounts_payable_lines_select ON public.finance_accounts_payable_lines
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

DROP POLICY IF EXISTS finance_accounts_payable_lines_write ON public.finance_accounts_payable_lines;
CREATE POLICY finance_accounts_payable_lines_write ON public.finance_accounts_payable_lines
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.finance_core_can_manage());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_accounts_payable_lines TO authenticated;

-- ─────────────────────────────────────────────────────
-- Delivery note finalized → stock movements
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION finance.trg_delivery_note_finalize_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = finance, inventory, public
AS $$
DECLARE
  v_line record;
  v_warehouse_id uuid;
BEGIN
  IF NEW.status = 'finalized' AND (OLD.status IS DISTINCT FROM 'finalized') THEN
    FOR v_line IN
      SELECT l.id, l.product_id, l.warehouse_id, l.quantity
      FROM finance.delivery_note_lines l
      WHERE l.delivery_note_id = NEW.id
        AND l.product_id IS NOT NULL
    LOOP
      v_warehouse_id := v_line.warehouse_id;
      IF v_warehouse_id IS NULL THEN
        SELECT w.id INTO v_warehouse_id
        FROM inventory.warehouses w
        WHERE w.tenant_id = NEW.tenant_id AND w.is_default = true
        ORDER BY w.created_at
        LIMIT 1;
      END IF;

      IF v_warehouse_id IS NOT NULL THEN
        PERFORM inventory.apply_movement(
          v_line.product_id,
          v_warehouse_id,
          -v_line.quantity,
          'delivery_note',
          'delivery_note_line',
          v_line.id,
          'Delivery note ' || NEW.delivery_note_number,
          NEW.created_by
        );
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_delivery_note_finalize_stock ON finance.delivery_notes;
CREATE TRIGGER trg_delivery_note_finalize_stock
  AFTER UPDATE OF status ON finance.delivery_notes
  FOR EACH ROW
  EXECUTE FUNCTION finance.trg_delivery_note_finalize_stock();
