-- PLDG-02: Review-Auflösungsmodell für company_bank_migration_review
-- Ergänzt Resolution-Lifecycle: resolution_note, resolved_at, resolved_by, erweiterte review_status-Werte.
-- Idempotent, bestehende Daten kompatibel (resolved, dismissed bleiben gültig).

-- Neue Spalten für Review-Lifecycle
ALTER TABLE public.company_bank_migration_review
  ADD COLUMN IF NOT EXISTS resolution_note text,
  ADD COLUMN IF NOT EXISTS resolved_at timestamptz,
  ADD COLUMN IF NOT EXISTS resolved_by uuid;

-- Erweiterte review_status-Werte (backward-kompatibel mit open, resolved, dismissed)
-- PLDG-02 Statusmodell: open | accepted_legacy_empty | accepted_keep_manual | resolved_migrated | dismissed_false_positive
-- Plus bestehende: resolved, dismissed für historische Datensätze
ALTER TABLE public.company_bank_migration_review
  DROP CONSTRAINT IF EXISTS company_bank_migration_review_review_status_chk;

ALTER TABLE public.company_bank_migration_review
  ADD CONSTRAINT company_bank_migration_review_review_status_chk
  CHECK (review_status IN (
    'open',
    'resolved',
    'dismissed',
    'accepted_legacy_empty',
    'accepted_keep_manual',
    'resolved_migrated',
    'dismissed_false_positive'
  ));

COMMENT ON COLUMN public.company_bank_migration_review.resolution_note IS
  'PLDG-02: Optionale Anmerkung zur Auflösung des Review-Falls.';
COMMENT ON COLUMN public.company_bank_migration_review.resolved_at IS
  'PLDG-02: Zeitpunkt der Auflösung/Abnahme.';
COMMENT ON COLUMN public.company_bank_migration_review.resolved_by IS
  'PLDG-02: Technische UUID-Referenz (z. B. Nutzer), die den Fall abgeschlossen hat.';
