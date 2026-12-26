-- P2.5: Legal Runtime Scheduled Execution – Erweiterung legal_runtime_reminder_runs
-- Spec: P2.5 Scheduled Execution für Legal Runtime

-- Neue Spalten für Run-Status, Trigger-Typ, Fehler und Outcome-Metadaten
ALTER TABLE legal.legal_runtime_reminder_runs
  ADD COLUMN IF NOT EXISTS run_status text,
  ADD COLUMN IF NOT EXISTS run_trigger text,
  ADD COLUMN IF NOT EXISTS error_message text,
  ADD COLUMN IF NOT EXISTS outcome_metadata jsonb;

-- Bestehende Einträge: Defaults für Rückwärtskompatibilität
UPDATE legal.legal_runtime_reminder_runs
SET
  run_status = COALESCE(run_status, 'completed'),
  run_trigger = COALESCE(run_trigger, 'manual')
WHERE run_status IS NULL OR run_trigger IS NULL;

-- Constraint für run_status (optional, dokumentiert erlaubte Werte)
COMMENT ON COLUMN legal.legal_runtime_reminder_runs.run_status IS 'started | completed | failed | skipped';
COMMENT ON COLUMN legal.legal_runtime_reminder_runs.run_trigger IS 'manual | scheduled';
