-- Freie Kontakte im Partner-Kontaktbuch (ohne Kunden-/Lieferanten-FK)

CREATE TABLE IF NOT EXISTS finance.free_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT public.current_tenant_id()
    REFERENCES public.tenants(id) ON DELETE CASCADE,

  name text NOT NULL,
  email text,
  phone text,
  role text,
  /** Freitext, z. B. ehemalige Firma — keine Stammdaten-Verknüpfung */
  organization text,
  notes text,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_free_contacts_tenant_name
  ON finance.free_contacts(tenant_id, name);

ALTER TABLE finance.free_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS free_contacts_tenant_read ON finance.free_contacts;
CREATE POLICY free_contacts_tenant_read ON finance.free_contacts
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

DROP POLICY IF EXISTS free_contacts_finance_write ON finance.free_contacts;
CREATE POLICY free_contacts_finance_write ON finance.free_contacts
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_finance_role()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.free_contacts TO authenticated;
