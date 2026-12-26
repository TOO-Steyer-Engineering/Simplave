-- =====================================================
-- KI-Belegscan (Finanzen)
--
-- Ein Scan durchläuft: uploaded → extracting → needs_review → ready
-- → confirmed (Ausgabenbeleg erzeugt) | failed | discarded.
-- Die Extraktion läuft ausschließlich über das lokale Vision-Modell
-- (Ollama/vLLM, Egress-Guard) — keine Daten verlassen die Infrastruktur.
-- Bei Unsicherheit stellt der Scan Rückfragen (questions/answers als
-- jsonb); erst nach Beantwortung wird der Beleg erzeugt.
-- =====================================================

CREATE TABLE IF NOT EXISTS finance.receipt_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'uploaded'
    CHECK (status IN ('uploaded', 'extracting', 'needs_review', 'ready', 'confirmed', 'failed', 'discarded')),
  -- Datei (Original-Bild/-PDF) in core.files + finance-documents-Bucket.
  file_id uuid REFERENCES core.files(id) ON DELETE SET NULL,
  file_name text,
  mime_type text,
  -- Extraktionsergebnis des Vision-Modells: Felder mit Konfidenzen.
  extracted jsonb,
  -- Offene Rückfragen des KI-Agenten (welcher Lieferant/Kunde, Projekt,
  -- Personalzuordnung, unsichere Felder) und die gegebenen Antworten.
  questions jsonb,
  answers jsonb,
  -- Final aufgelöste Werte/Zuordnungen für die Belegerstellung.
  resolved jsonb,
  model text,
  error_message text,
  -- Erzeugter Ausgabenbeleg nach Bestätigung.
  expense_receipt_id uuid REFERENCES finance.expense_receipts(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_finance_receipt_scans_tenant
  ON finance.receipt_scans (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_finance_receipt_scans_status
  ON finance.receipt_scans (tenant_id, status);

DROP TRIGGER IF EXISTS set_updated_at_finance_receipt_scans ON finance.receipt_scans;
CREATE TRIGGER set_updated_at_finance_receipt_scans
  BEFORE UPDATE ON finance.receipt_scans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE finance.receipt_scans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS receipt_scans_select ON finance.receipt_scans;
CREATE POLICY receipt_scans_select ON finance.receipt_scans
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role());

DROP POLICY IF EXISTS receipt_scans_insert ON finance.receipt_scans;
CREATE POLICY receipt_scans_insert ON finance.receipt_scans
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

DROP POLICY IF EXISTS receipt_scans_update ON finance.receipt_scans;
CREATE POLICY receipt_scans_update ON finance.receipt_scans
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_finance_role());

DROP POLICY IF EXISTS receipt_scans_delete ON finance.receipt_scans;
CREATE POLICY receipt_scans_delete ON finance.receipt_scans
  FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_finance_role());

GRANT SELECT, INSERT, UPDATE, DELETE ON finance.receipt_scans TO authenticated, service_role;
