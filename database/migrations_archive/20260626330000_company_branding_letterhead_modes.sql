-- Briefpapier: PDF, Word oder HTML-Vorlage (Branding-Seite)
ALTER TABLE core.company_branding
  ADD COLUMN IF NOT EXISTS letterhead_mode text NOT NULL DEFAULT 'pdf',
  ADD COLUMN IF NOT EXISTS letterhead_word_file_id uuid REFERENCES core.files(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS letterhead_html_template text;

ALTER TABLE core.company_branding
  DROP CONSTRAINT IF EXISTS company_branding_letterhead_mode_chk;

ALTER TABLE core.company_branding
  ADD CONSTRAINT company_branding_letterhead_mode_chk
  CHECK (letterhead_mode IN ('pdf', 'word', 'html'));

CREATE INDEX IF NOT EXISTS idx_company_branding_letterhead_word_file
  ON core.company_branding(letterhead_word_file_id);

COMMENT ON COLUMN core.company_branding.letterhead_mode IS 'Active letterhead source: pdf | word | html';
COMMENT ON COLUMN core.company_branding.letterhead_word_file_id IS 'DOC/DOCX letterhead template file';
COMMENT ON COLUMN core.company_branding.letterhead_html_template IS 'HTML letterhead template (A4), with {{variable}} placeholders';
