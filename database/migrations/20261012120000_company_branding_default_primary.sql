-- Neue Mandanten bekommen die Simplave-Markenfarbe (#5980a6, DEFAULT_APP_THEME_PRIMARY)
-- statt Tailwind-Sky (#0ea5e9). Bestehende Zeilen bleiben unverändert (bewusste Kundenwahl).

BEGIN;

ALTER TABLE core.company_branding
  ALTER COLUMN primary_color SET DEFAULT '#5980a6';

COMMIT;
