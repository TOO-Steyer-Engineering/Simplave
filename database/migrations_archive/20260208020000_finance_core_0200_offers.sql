-- =====================================================
-- FINANCE CORE 0200: Offers (Angebote)
-- Schema: finance
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Offers
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL,

  offer_number text NOT NULL,
  customer_id uuid NOT NULL REFERENCES finance.customers(id) ON DELETE RESTRICT,
  customer_contact_id uuid REFERENCES finance.customer_contacts(id) ON DELETE SET NULL,

  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('request', 'draft', 'sent', 'negotiation', 'accepted', 'rejected')),

  language_code text REFERENCES core.languages(code),
  currency_code text NOT NULL DEFAULT 'EUR' REFERENCES core.currencies(code),

  -- tax_profile_id added in finance_plus migration
  valid_until date,
  responsible_user_id uuid,            -- later FK to employees/users
  revision int NOT NULL DEFAULT 1,

  locked_at timestamptz,
  locked_by uuid,
  sent_at timestamptz,

  -- Totals in minor units (e.g. cents)
  total_net_minor bigint NOT NULL DEFAULT 0,
  total_tax_minor bigint NOT NULL DEFAULT 0,
  total_gross_minor bigint NOT NULL DEFAULT 0,
  rounding_delta_minor int DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_offers_tenant_number
  ON finance.offers(tenant_id, offer_number);

ALTER TABLE finance.offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS offers_tenant_read ON finance.offers;
CREATE POLICY offers_tenant_read ON finance.offers
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS offers_finance_write ON finance.offers;
CREATE POLICY offers_finance_write ON finance.offers
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.offers TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Offer Items (Positionen)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.offer_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  offer_id uuid NOT NULL REFERENCES finance.offers(id) ON DELETE CASCADE,

  position int NOT NULL,
  title text NOT NULL,
  description text,
  quantity numeric NOT NULL DEFAULT 1,
  unit text,                           -- e.g. "Stk", "Std", "m²"
  unit_price_minor bigint NOT NULL DEFAULT 0,

  -- tax_rate_id added in finance_plus migration
  total_net_minor bigint NOT NULL DEFAULT 0,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_offer_items_position
  ON finance.offer_items(offer_id, position);

ALTER TABLE finance.offer_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS offer_items_tenant_read ON finance.offer_items;
CREATE POLICY offer_items_tenant_read ON finance.offer_items
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS offer_items_finance_write ON finance.offer_items;
CREATE POLICY offer_items_finance_write ON finance.offer_items
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.offer_items TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Offer Status History
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance.offer_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  offer_id uuid NOT NULL REFERENCES finance.offers(id) ON DELETE CASCADE,

  old_status text,
  new_status text NOT NULL,
  changed_by uuid NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_offer_status_history
  ON finance.offer_status_history(tenant_id, offer_id, changed_at DESC);

ALTER TABLE finance.offer_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS offer_status_history_read ON finance.offer_status_history;
CREATE POLICY offer_status_history_read ON finance.offer_status_history
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS offer_status_history_write ON finance.offer_status_history;
CREATE POLICY offer_status_history_write ON finance.offer_status_history
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT ON finance.offer_status_history TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Audit trigger for offers
-- ─────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_audit_offers ON finance.offers;
CREATE TRIGGER trg_audit_offers
  AFTER INSERT OR UPDATE OR DELETE ON finance.offers
  FOR EACH ROW EXECUTE FUNCTION core.trg_audit_finance();

-- ─────────────────────────────────────────────────────
-- 5) Auto status history trigger
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION finance.trg_offer_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = finance, public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO finance.offer_status_history (
      tenant_id, offer_id, old_status, new_status, changed_by
    ) VALUES (
      NEW.tenant_id, NEW.id, OLD.status, NEW.status,
      COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_offer_status_change ON finance.offers;
CREATE TRIGGER trg_offer_status_change
  AFTER UPDATE OF status ON finance.offers
  FOR EACH ROW EXECUTE FUNCTION finance.trg_offer_status_change();
