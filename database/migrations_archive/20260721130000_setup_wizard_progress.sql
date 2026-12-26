-- Setup-Wizard: Fortschritt und Abschluss (Guided Sidebar v1)
ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS setup_wizard_progress jsonb NOT NULL
    DEFAULT '{"completedTaskIds":[],"skippedTaskIds":[]}'::jsonb,
  ADD COLUMN IF NOT EXISTS setup_wizard_completed_at timestamptz NULL;

COMMENT ON COLUMN public.tenant_settings.setup_wizard_progress IS
  'Guided setup wizard: manuell abgeschlossene/übersprungene Task-IDs';
COMMENT ON COLUMN public.tenant_settings.setup_wizard_completed_at IS
  'Zeitpunkt, an dem alle Pflicht-Tasks des Setup-Wizards abgeschlossen wurden';
