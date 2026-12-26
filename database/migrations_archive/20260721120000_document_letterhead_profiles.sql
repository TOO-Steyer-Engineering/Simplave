-- Briefpapier pro Dokumenttyp und Format (PDF / Word / HTML)
-- Fallback bleibt core.company_branding (globales Briefpapier).

CREATE TABLE IF NOT EXISTS core.document_letterhead_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  document_type_id uuid NOT NULL REFERENCES templates_core.template_document_types(id) ON DELETE CASCADE,
  source_format text NOT NULL,
  file_id uuid REFERENCES core.files(id) ON DELETE SET NULL,
  html_template text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT document_letterhead_profiles_format_chk
    CHECK (source_format IN ('pdf', 'word', 'html')),
  CONSTRAINT uq_document_letterhead_profile
    UNIQUE (tenant_id, document_type_id, source_format)
);

CREATE INDEX IF NOT EXISTS idx_document_letterhead_profiles_tenant
  ON core.document_letterhead_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_document_letterhead_profiles_doc_type
  ON core.document_letterhead_profiles(tenant_id, document_type_id);

CREATE OR REPLACE FUNCTION core.document_letterhead_profiles_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_document_letterhead_profiles_updated_at ON core.document_letterhead_profiles;
CREATE TRIGGER trg_document_letterhead_profiles_updated_at
  BEFORE UPDATE ON core.document_letterhead_profiles
  FOR EACH ROW EXECUTE FUNCTION core.document_letterhead_profiles_set_updated_at();

ALTER TABLE core.document_letterhead_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS document_letterhead_profiles_select ON core.document_letterhead_profiles;
CREATE POLICY document_letterhead_profiles_select ON core.document_letterhead_profiles
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS document_letterhead_profiles_write ON core.document_letterhead_profiles;
CREATE POLICY document_letterhead_profiles_write ON core.document_letterhead_profiles
  FOR ALL TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('plus.manage')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('plus.manage')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON core.document_letterhead_profiles TO authenticated;

-- Word-MIME für Briefpapier-Bucket ergänzen
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]
WHERE id = 'company-branding';

-- Standard-Dokumenttypen pro Mandant (idempotent)
INSERT INTO templates_core.template_document_types (
  tenant_id,
  code,
  name_i18n,
  description_i18n,
  default_language,
  available_languages,
  category_code,
  print_check_required,
  output_formats,
  is_active
)
SELECT
  t.id,
  v.code,
  v.name_i18n,
  NULL,
  'de',
  '["de","en"]'::jsonb,
  v.category_code,
  true,
  '["pdf"]'::jsonb,
  true
FROM public.tenants t
CROSS JOIN (
  VALUES
    ('invoice', '{"de":"Rechnung","en":"Invoice"}'::jsonb, 'finance'),
    ('quote', '{"de":"Angebot","en":"Quote"}'::jsonb, 'finance'),
    ('credit_note', '{"de":"Gutschrift","en":"Credit note"}'::jsonb, 'finance'),
    ('delivery_note', '{"de":"Lieferschein","en":"Delivery note"}'::jsonb, 'finance'),
    ('order', '{"de":"Bestellung","en":"Order"}'::jsonb, 'finance'),
    ('dunning', '{"de":"Mahnung","en":"Dunning"}'::jsonb, 'finance'),
    ('proforma_invoice', '{"de":"Proforma-Rechnung","en":"Pro forma invoice"}'::jsonb, 'finance'),
    ('receipt', '{"de":"Quittung","en":"Receipt"}'::jsonb, 'finance'),
    ('expense_receipt', '{"de":"Ausgabenbeleg","en":"Expense receipt"}'::jsonb, 'finance'),
    ('payment_confirmation', '{"de":"Zahlungsbestätigung","en":"Payment confirmation"}'::jsonb, 'finance'),
    ('hr_contract', '{"de":"Arbeitsvertrag","en":"Employment contract"}'::jsonb, 'hr'),
    ('hr_letter', '{"de":"HR-Schreiben","en":"HR letter"}'::jsonb, 'hr')
) AS v(code, name_i18n, category_code)
ON CONFLICT (tenant_id, code) DO NOTHING;
