ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS project_folder_template jsonb NOT NULL DEFAULT '[
    {"key":"Mail","system":true},
    {"key":"Lieferanten","system":false},
    {"key":"Verträge","system":false},
    {"key":"Pläne","system":false},
    {"key":"Fotos","system":false},
    {"key":"Protokolle","system":false},
    {"key":"Aufmaß","system":false},
    {"key":"Abnahme","system":false},
    {"key":"Nachträge","system":false}
  ]'::jsonb;

COMMENT ON COLUMN public.tenant_settings.project_folder_template IS
  'Flat oCIS folder keys under Projekte/{name}; Mail is system (mail attachment copies)';
