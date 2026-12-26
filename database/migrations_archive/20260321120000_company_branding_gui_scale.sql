-- Add gui_scale to core.company_branding for controlled UI size (compact/standard/large)
ALTER TABLE core.company_branding
ADD COLUMN IF NOT EXISTS gui_scale text NOT NULL DEFAULT 'standard'
  CHECK (gui_scale IN ('compact', 'standard', 'large'));

COMMENT ON COLUMN core.company_branding.gui_scale IS 'UI size profile: compact (dense), standard (default), large (readable).';
