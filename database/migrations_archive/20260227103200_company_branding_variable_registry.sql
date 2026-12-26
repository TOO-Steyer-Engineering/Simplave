-- Seed templates_core.variable_registry with company.branding variables

INSERT INTO templates_core.variable_registry (
  tenant_id,
  document_type_id,
  group_path,
  key,
  source,
  type,
  required,
  label_i18n,
  description_i18n
)
SELECT
  t.id,
  NULL,
  'company.branding',
  v.key,
  'company_branding',
  v.type,
  false,
  v.label_i18n,
  NULL
FROM public.tenants t
CROSS JOIN (
  VALUES
    ('company.branding.display_name', 'text', '{"de": "Anzeigename", "en": "Display name"}'::jsonb),
    ('company.branding.primary_color', 'text', '{"de": "Primärfarbe", "en": "Primary color"}'::jsonb),
    ('company.branding.logo_url', 'url', '{"de": "Logo-URL", "en": "Logo URL"}'::jsonb),
    ('company.branding.letterhead_pdf_url', 'url', '{"de": "Briefpapier-PDF-URL", "en": "Letterhead PDF URL"}'::jsonb),
    ('company.branding.use_letterhead_pdf', 'boolean', '{"de": "Briefpapier-PDF verwenden", "en": "Use letterhead PDF"}'::jsonb)
) AS v(key, type, label_i18n)
ON CONFLICT (tenant_id, document_type_id, key) DO NOTHING;
