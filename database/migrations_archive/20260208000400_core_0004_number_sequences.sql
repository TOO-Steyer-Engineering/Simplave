-- =====================================================
-- CORE 0004: Number Sequences (customer-configurable)
-- Schema: core
-- Supports tenant-global or per-site modes
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) Number Sequence Scopes (tenant-level configuration)
--    Determines: one numbering per tenant OR per site
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.number_sequence_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'tenant_global'
    CHECK (mode IN ('tenant_global', 'per_site')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One scope row per tenant
CREATE UNIQUE INDEX IF NOT EXISTS uq_number_sequence_scopes_tenant
  ON core.number_sequence_scopes(tenant_id);

ALTER TABLE core.number_sequence_scopes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS nss_tenant_read ON core.number_sequence_scopes;
CREATE POLICY nss_tenant_read ON core.number_sequence_scopes
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS nss_finance_write ON core.number_sequence_scopes;
CREATE POLICY nss_finance_write ON core.number_sequence_scopes
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.number_sequence_scopes TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Number Sequences
--    Customer-configurable prefix, infix, padding, reset policy
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.number_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  site_id uuid REFERENCES core.sites(id) ON DELETE SET NULL,   -- NULL for tenant_global

  type text NOT NULL CHECK (type IN ('offer', 'order', 'invoice')),
  name text NOT NULL,                    -- e.g. "Angebote Standard"
  description text,

  format_prefix text DEFAULT '',         -- e.g. "ANG-", "OFF-"
  format_infix text DEFAULT '',          -- e.g. "{YY}-"
  padding int NOT NULL DEFAULT 5,        -- 5 → 00001

  reset_policy text NOT NULL DEFAULT 'never'
    CHECK (reset_policy IN ('never', 'yearly')),
  next_value int NOT NULL DEFAULT 1,
  year int,                              -- only for reset_policy=yearly

  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Uniqueness constraints (logically):
-- reset_policy='yearly': unique (tenant_id, site_id, type, year)
-- reset_policy='never':  unique (tenant_id, site_id, type) where year IS NULL
CREATE UNIQUE INDEX IF NOT EXISTS uq_number_seq_yearly
  ON core.number_sequences(tenant_id, COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid), type, year)
  WHERE reset_policy = 'yearly' AND year IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_number_seq_never
  ON core.number_sequences(tenant_id, COALESCE(site_id, '00000000-0000-0000-0000-000000000000'::uuid), type)
  WHERE reset_policy = 'never';

ALTER TABLE core.number_sequences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ns_tenant_read ON core.number_sequences;
CREATE POLICY ns_tenant_read ON core.number_sequences
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS ns_finance_write ON core.number_sequences;
CREATE POLICY ns_finance_write ON core.number_sequences
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.number_sequences TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) next_number() – atomic number generation function
--    Returns the formatted number string and increments next_value
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION core.next_number(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_seq core.number_sequences%ROWTYPE;
  v_year int := EXTRACT(YEAR FROM CURRENT_DATE)::int;
  v_num int;
  v_result text;
  v_infix text;
BEGIN
  -- Find active sequence
  IF p_site_id IS NOT NULL THEN
    SELECT * INTO v_seq
    FROM core.number_sequences
    WHERE tenant_id = p_tenant_id
      AND type = p_type
      AND site_id = p_site_id
      AND is_active = true
      AND (reset_policy = 'never' OR (reset_policy = 'yearly' AND year = v_year))
    LIMIT 1
    FOR UPDATE;
  ELSE
    SELECT * INTO v_seq
    FROM core.number_sequences
    WHERE tenant_id = p_tenant_id
      AND type = p_type
      AND site_id IS NULL
      AND is_active = true
      AND (reset_policy = 'never' OR (reset_policy = 'yearly' AND year = v_year))
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF v_seq.id IS NULL THEN
    RAISE EXCEPTION 'No active number sequence found for tenant=%, type=%, site=%',
      p_tenant_id, p_type, p_site_id;
  END IF;

  -- Auto-reset for yearly sequences
  IF v_seq.reset_policy = 'yearly' AND (v_seq.year IS NULL OR v_seq.year < v_year) THEN
    UPDATE core.number_sequences
    SET next_value = 1, year = v_year
    WHERE id = v_seq.id;
    v_seq.next_value := 1;
    v_seq.year := v_year;
  END IF;

  v_num := v_seq.next_value;

  -- Increment
  UPDATE core.number_sequences
  SET next_value = next_value + 1
  WHERE id = v_seq.id;

  -- Build formatted number
  v_infix := COALESCE(v_seq.format_infix, '');
  -- Replace {YY} and {YYYY} placeholders in infix
  v_infix := REPLACE(v_infix, '{YY}', LPAD(MOD(v_year, 100)::text, 2, '0'));
  v_infix := REPLACE(v_infix, '{YYYY}', v_year::text);

  v_result := COALESCE(v_seq.format_prefix, '')
           || v_infix
           || LPAD(v_num::text, v_seq.padding, '0');

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION core.next_number(uuid, text, uuid) TO authenticated;
