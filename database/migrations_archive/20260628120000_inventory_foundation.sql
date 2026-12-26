-- =====================================================
-- Inventory & Warehouse foundation
-- Schema: inventory
-- =====================================================

CREATE SCHEMA IF NOT EXISTS inventory;
GRANT USAGE ON SCHEMA inventory TO authenticated;

-- ─────────────────────────────────────────────────────
-- Access helper
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.has_inventory_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.has_permission('inventory.read')
    OR public.has_permission('inventory.write')
    OR public.has_permission('inventory.manage')
    OR public.has_plus_admin();
$$;

GRANT EXECUTE ON FUNCTION public.has_inventory_role() TO authenticated;

-- ─────────────────────────────────────────────────────
-- Article categories
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.article_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE INDEX IF NOT EXISTS idx_inventory_article_categories_tenant
  ON inventory.article_categories (tenant_id, is_active);

-- ─────────────────────────────────────────────────────
-- Articles (products)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  category_id uuid REFERENCES inventory.article_categories(id) ON DELETE SET NULL,
  article_number text NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  description text,
  unit text NOT NULL DEFAULT 'Stk',
  barcode text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'disposed')),
  purchase_price_minor bigint NOT NULL DEFAULT 0,
  sales_price_minor bigint NOT NULL DEFAULT 0,
  min_stock_level numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, article_number)
);

CREATE INDEX IF NOT EXISTS idx_inventory_articles_tenant_status
  ON inventory.articles (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_inventory_articles_category
  ON inventory.articles (tenant_id, category_id);

-- ─────────────────────────────────────────────────────
-- Warehouses
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.warehouses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  location text,
  is_active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE INDEX IF NOT EXISTS idx_inventory_warehouses_tenant
  ON inventory.warehouses (tenant_id, is_active);

-- ─────────────────────────────────────────────────────
-- Stock levels (per article + warehouse)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.stock_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES inventory.articles(id) ON DELETE CASCADE,
  warehouse_id uuid NOT NULL REFERENCES inventory.warehouses(id) ON DELETE CASCADE,
  quantity_on_hand numeric NOT NULL DEFAULT 0,
  quantity_reserved numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (article_id, warehouse_id)
);

CREATE INDEX IF NOT EXISTS idx_inventory_stock_levels_tenant
  ON inventory.stock_levels (tenant_id, warehouse_id);

-- ─────────────────────────────────────────────────────
-- Stock movements (audit trail)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES inventory.articles(id) ON DELETE RESTRICT,
  warehouse_id uuid NOT NULL REFERENCES inventory.warehouses(id) ON DELETE RESTRICT,
  quantity_delta numeric NOT NULL,
  movement_type text NOT NULL
    CHECK (movement_type IN (
      'in', 'out', 'adjustment', 'transfer_in', 'transfer_out', 'count_adjustment', 'delivery_note'
    )),
  reference_type text,
  reference_id uuid,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_stock_movements_reference
  ON inventory.stock_movements (tenant_id, reference_type, reference_id, article_id, warehouse_id)
  WHERE reference_type IS NOT NULL AND reference_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inventory_stock_movements_tenant_created
  ON inventory.stock_movements (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_stock_movements_article
  ON inventory.stock_movements (tenant_id, article_id, created_at DESC);

-- ─────────────────────────────────────────────────────
-- Stock reservations
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.stock_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES inventory.articles(id) ON DELETE RESTRICT,
  warehouse_id uuid NOT NULL REFERENCES inventory.warehouses(id) ON DELETE RESTRICT,
  quantity numeric NOT NULL CHECK (quantity > 0),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'fulfilled', 'cancelled')),
  reference_type text,
  reference_id uuid,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_stock_reservations_tenant_status
  ON inventory.stock_reservations (tenant_id, status);

-- ─────────────────────────────────────────────────────
-- Stock counts (inventory counts)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.stock_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  warehouse_id uuid NOT NULL REFERENCES inventory.warehouses(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_progress', 'completed', 'cancelled')),
  count_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  completed_at timestamptz,
  completed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_stock_counts_tenant_status
  ON inventory.stock_counts (tenant_id, status);

-- ─────────────────────────────────────────────────────
-- Stock count lines
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory.stock_count_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  stock_count_id uuid NOT NULL REFERENCES inventory.stock_counts(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES inventory.articles(id) ON DELETE RESTRICT,
  expected_quantity numeric NOT NULL DEFAULT 0,
  counted_quantity numeric,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (stock_count_id, article_id)
);

CREATE INDEX IF NOT EXISTS idx_inventory_stock_count_lines_count
  ON inventory.stock_count_lines (stock_count_id);

-- ─────────────────────────────────────────────────────
-- updated_at triggers
-- ─────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS set_updated_at_inventory_article_categories ON inventory.article_categories;
CREATE TRIGGER set_updated_at_inventory_article_categories
  BEFORE UPDATE ON inventory.article_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_inventory_articles ON inventory.articles;
CREATE TRIGGER set_updated_at_inventory_articles
  BEFORE UPDATE ON inventory.articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_inventory_warehouses ON inventory.warehouses;
CREATE TRIGGER set_updated_at_inventory_warehouses
  BEFORE UPDATE ON inventory.warehouses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_inventory_stock_levels ON inventory.stock_levels;
CREATE TRIGGER set_updated_at_inventory_stock_levels
  BEFORE UPDATE ON inventory.stock_levels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_inventory_stock_reservations ON inventory.stock_reservations;
CREATE TRIGGER set_updated_at_inventory_stock_reservations
  BEFORE UPDATE ON inventory.stock_reservations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_inventory_stock_counts ON inventory.stock_counts;
CREATE TRIGGER set_updated_at_inventory_stock_counts
  BEFORE UPDATE ON inventory.stock_counts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_inventory_stock_count_lines ON inventory.stock_count_lines;
CREATE TRIGGER set_updated_at_inventory_stock_count_lines
  BEFORE UPDATE ON inventory.stock_count_lines
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────
-- Default warehouse per tenant
-- ─────────────────────────────────────────────────────
INSERT INTO inventory.warehouses (tenant_id, code, name, is_default)
SELECT t.id, 'MAIN', 'Hauptlager', true
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM inventory.warehouses w WHERE w.tenant_id = t.id
);

-- ─────────────────────────────────────────────────────
-- apply_movement (idempotent via reference unique index)
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION inventory.apply_movement(
  p_article_id uuid,
  p_warehouse_id uuid,
  p_quantity_delta numeric,
  p_movement_type text,
  p_reference_type text DEFAULT NULL,
  p_reference_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_created_by uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = inventory, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_movement_id uuid;
  v_existing uuid;
BEGIN
  v_tenant_id := public.current_tenant_id();

  IF NOT public.has_inventory_role() THEN
    RAISE EXCEPTION 'inventory access denied';
  END IF;

  IF p_quantity_delta = 0 THEN
    RAISE EXCEPTION 'quantity_delta must not be zero';
  END IF;

  IF p_reference_type IS NOT NULL AND p_reference_id IS NOT NULL THEN
    SELECT id INTO v_existing
    FROM inventory.stock_movements
    WHERE tenant_id = v_tenant_id
      AND reference_type = p_reference_type
      AND reference_id = p_reference_id
      AND article_id = p_article_id
      AND warehouse_id = p_warehouse_id;

    IF v_existing IS NOT NULL THEN
      RETURN v_existing;
    END IF;
  END IF;

  INSERT INTO inventory.stock_movements (
    tenant_id, article_id, warehouse_id, quantity_delta, movement_type,
    reference_type, reference_id, notes, created_by
  )
  VALUES (
    v_tenant_id, p_article_id, p_warehouse_id, p_quantity_delta, p_movement_type,
    p_reference_type, p_reference_id, p_notes, p_created_by
  )
  RETURNING id INTO v_movement_id;

  INSERT INTO inventory.stock_levels (tenant_id, article_id, warehouse_id, quantity_on_hand)
  VALUES (v_tenant_id, p_article_id, p_warehouse_id, p_quantity_delta)
  ON CONFLICT (article_id, warehouse_id)
  DO UPDATE SET
    quantity_on_hand = inventory.stock_levels.quantity_on_hand + EXCLUDED.quantity_on_hand,
    updated_at = now();

  RETURN v_movement_id;
END;
$$;

-- ─────────────────────────────────────────────────────
-- transfer_stock
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION inventory.transfer_stock(
  p_article_id uuid,
  p_from_warehouse_id uuid,
  p_to_warehouse_id uuid,
  p_quantity numeric,
  p_reference_type text DEFAULT NULL,
  p_reference_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_created_by uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = inventory, public
AS $$
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'quantity must be positive';
  END IF;

  IF p_from_warehouse_id = p_to_warehouse_id THEN
    RAISE EXCEPTION 'source and target warehouse must differ';
  END IF;

  PERFORM inventory.apply_movement(
    p_article_id, p_from_warehouse_id, -p_quantity, 'transfer_out',
    p_reference_type, p_reference_id, p_notes, p_created_by
  );
  PERFORM inventory.apply_movement(
    p_article_id, p_to_warehouse_id, p_quantity, 'transfer_in',
    p_reference_type, p_reference_id, p_notes, p_created_by
  );
END;
$$;

-- ─────────────────────────────────────────────────────
-- complete_stock_count
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION inventory.complete_stock_count(
  p_stock_count_id uuid,
  p_completed_by uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = inventory, public
AS $$
DECLARE
  v_count inventory.stock_counts%ROWTYPE;
  v_line inventory.stock_count_lines%ROWTYPE;
  v_variance numeric;
BEGIN
  IF NOT public.has_inventory_role() THEN
    RAISE EXCEPTION 'inventory access denied';
  END IF;

  SELECT * INTO v_count
  FROM inventory.stock_counts
  WHERE id = p_stock_count_id
    AND tenant_id = public.current_tenant_id();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'stock count not found';
  END IF;

  IF v_count.status = 'completed' THEN
    RETURN;
  END IF;

  FOR v_line IN
    SELECT * FROM inventory.stock_count_lines
    WHERE stock_count_id = p_stock_count_id
  LOOP
    IF v_line.counted_quantity IS NOT NULL THEN
      v_variance := v_line.counted_quantity - v_line.expected_quantity;
      IF v_variance <> 0 THEN
        PERFORM inventory.apply_movement(
          v_line.article_id,
          v_count.warehouse_id,
          v_variance,
          'count_adjustment',
          'stock_count_line',
          v_line.id,
          NULL,
          p_completed_by
        );
      END IF;
    END IF;
  END LOOP;

  UPDATE inventory.stock_counts
  SET status = 'completed',
      completed_at = now(),
      completed_by = p_completed_by,
      updated_at = now()
  WHERE id = p_stock_count_id;
END;
$$;

-- Public RPC wrappers
CREATE OR REPLACE FUNCTION public.inventory_apply_movement(
  p_article_id uuid,
  p_warehouse_id uuid,
  p_quantity_delta numeric,
  p_movement_type text,
  p_reference_type text DEFAULT NULL,
  p_reference_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = inventory, public
AS $$
  SELECT inventory.apply_movement(
    p_article_id, p_warehouse_id, p_quantity_delta, p_movement_type,
    p_reference_type, p_reference_id, p_notes, auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.inventory_transfer_stock(
  p_article_id uuid,
  p_from_warehouse_id uuid,
  p_to_warehouse_id uuid,
  p_quantity numeric,
  p_reference_type text DEFAULT NULL,
  p_reference_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = inventory, public
AS $$
  SELECT inventory.transfer_stock(
    p_article_id, p_from_warehouse_id, p_to_warehouse_id, p_quantity,
    p_reference_type, p_reference_id, p_notes, auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.inventory_complete_stock_count(p_stock_count_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = inventory, public
AS $$
  SELECT inventory.complete_stock_count(p_stock_count_id, auth.uid());
$$;

GRANT EXECUTE ON FUNCTION inventory.apply_movement(uuid, uuid, numeric, text, text, uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION inventory.transfer_stock(uuid, uuid, uuid, numeric, text, uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION inventory.complete_stock_count(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inventory_apply_movement(uuid, uuid, numeric, text, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inventory_transfer_stock(uuid, uuid, uuid, numeric, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.inventory_complete_stock_count(uuid) TO authenticated;

-- ─────────────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────────────
ALTER TABLE inventory.article_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory.stock_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory.stock_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory.stock_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory.stock_count_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS inventory_article_categories_select ON inventory.article_categories;
CREATE POLICY inventory_article_categories_select ON inventory.article_categories
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_article_categories_write ON inventory.article_categories;
CREATE POLICY inventory_article_categories_write ON inventory.article_categories
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_articles_select ON inventory.articles;
CREATE POLICY inventory_articles_select ON inventory.articles
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_articles_write ON inventory.articles;
CREATE POLICY inventory_articles_write ON inventory.articles
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_warehouses_select ON inventory.warehouses;
CREATE POLICY inventory_warehouses_select ON inventory.warehouses
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_warehouses_write ON inventory.warehouses;
CREATE POLICY inventory_warehouses_write ON inventory.warehouses
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_levels_select ON inventory.stock_levels;
CREATE POLICY inventory_stock_levels_select ON inventory.stock_levels
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_levels_write ON inventory.stock_levels;
CREATE POLICY inventory_stock_levels_write ON inventory.stock_levels
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_movements_select ON inventory.stock_movements;
CREATE POLICY inventory_stock_movements_select ON inventory.stock_movements
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_movements_write ON inventory.stock_movements;
CREATE POLICY inventory_stock_movements_write ON inventory.stock_movements
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_reservations_select ON inventory.stock_reservations;
CREATE POLICY inventory_stock_reservations_select ON inventory.stock_reservations
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_reservations_write ON inventory.stock_reservations;
CREATE POLICY inventory_stock_reservations_write ON inventory.stock_reservations
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_counts_select ON inventory.stock_counts;
CREATE POLICY inventory_stock_counts_select ON inventory.stock_counts
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_counts_write ON inventory.stock_counts;
CREATE POLICY inventory_stock_counts_write ON inventory.stock_counts
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_count_lines_select ON inventory.stock_count_lines;
CREATE POLICY inventory_stock_count_lines_select ON inventory.stock_count_lines
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

DROP POLICY IF EXISTS inventory_stock_count_lines_write ON inventory.stock_count_lines;
CREATE POLICY inventory_stock_count_lines_write ON inventory.stock_count_lines
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_inventory_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_inventory_role());

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA inventory TO authenticated;
