BEGIN;

ALTER TABLE inventory.articles
  ADD COLUMN IF NOT EXISTS manufacturer text,
  ADD COLUMN IF NOT EXISTS serial_number text,
  ADD COLUMN IF NOT EXISTS supplier_name text;

COMMENT ON COLUMN inventory.articles.manufacturer IS 'Optional manufacturer on the article master.';
COMMENT ON COLUMN inventory.articles.serial_number IS 'Optional serial number on the article master.';
COMMENT ON COLUMN inventory.articles.supplier_name IS 'Optional supplier / seller name on the article master.';

ALTER TABLE core.number_sequences DROP CONSTRAINT IF EXISTS number_sequences_type_check;
ALTER TABLE core.number_sequences ADD CONSTRAINT number_sequences_type_check CHECK (
  type IN (
    'offer',
    'order',
    'invoice',
    'dunning',
    'credit_note',
    'delivery_note',
    'proforma_invoice',
    'receipt',
    'expense_receipt',
    'payment_confirmation',
    'employee',
    'project',
    'customer',
    'vendor',
    'contact',
    'article'
  )
);

CREATE OR REPLACE FUNCTION core.seed_inventory_number_sequences_for_tenant(p_tenant uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, inventory, public
AS $$
BEGIN
  IF p_tenant IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO core.number_sequences (
    tenant_id, site_id, type, name, description,
    format_prefix, format_infix, padding, reset_policy, next_value, year, is_active
  )
  SELECT
    p_tenant,
    NULL,
    'article',
    'Artikel',
    'Artikelnummern (ART-00001, …)',
    'ART-',
    '',
    5,
    'never',
    COALESCE((
      SELECT count(*) + 1 FROM inventory.articles a WHERE a.tenant_id = p_tenant
    ), 1),
    NULL,
    true
  WHERE NOT EXISTS (
    SELECT 1 FROM core.number_sequences ns
    WHERE ns.tenant_id = p_tenant
      AND ns.type = 'article'
      AND ns.site_id IS NULL
      AND ns.reset_policy = 'never'
  );
END;
$$;

REVOKE ALL ON FUNCTION core.seed_inventory_number_sequences_for_tenant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION core.seed_inventory_number_sequences_for_tenant(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.seed_default_number_sequences_for_tenant(p_tenant uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  v_tenant := COALESCE(p_tenant, public.current_tenant_id());
  IF v_tenant IS NULL THEN
    RETURN;
  END IF;
  PERFORM core.seed_default_number_sequences_for_tenant(v_tenant);
  PERFORM core.seed_inventory_number_sequences_for_tenant(v_tenant);
END;
$$;

REVOKE ALL ON FUNCTION public.seed_default_number_sequences_for_tenant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seed_default_number_sequences_for_tenant(uuid) TO authenticated;

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM public.tenants LOOP
    PERFORM core.seed_inventory_number_sequences_for_tenant(r.id);
  END LOOP;
END;
$$;

COMMIT;
