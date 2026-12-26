-- Sidebar / app icon (separate from document logo)
ALTER TABLE core.company_branding
  ADD COLUMN IF NOT EXISTS favicon_file_id uuid REFERENCES core.files(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_company_branding_favicon_file
  ON core.company_branding(favicon_file_id);

COMMENT ON COLUMN core.company_branding.favicon_file_id IS 'Square app icon for sidebar header (separate from logo_file_id)';
