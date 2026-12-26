-- PLCA1 P6: Expliziter Stundensatz für Forecast-Monetarisierung (PCAR1-Erweiterung).
-- Keine Ableitung aus rate_per_day_minor; NULL = keine Stunden-Monetarisierungsbasis für die Zeile.
--
-- SMRF-PCAR1: Kein ALTER TABLE hier — public.project_cost_forecast_assignment_rate_mappings wird erst in
-- 20260430150000_pcar1_project_cost_forecast_assignment_rate_mappings.sql angelegt (lexikalisch nach dieser Datei).
-- P6-Spalte + Constraint werden in 20260504140000_plca1_p6_p8_pcaf_assignment_rate_deferred_after_pcar1_create.sql nachgezogen.

DO $$
BEGIN
  NULL;
END $$;
