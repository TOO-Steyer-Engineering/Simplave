-- ============================================================
-- Planning: Overlap-Sperre auflösen (stunden-basierte Mehrfacheinträge)
-- Mehrere Einträge pro Mitarbeiter/Tag sind jetzt erlaubt (z. B. Baustelle
-- ganztags + 2h Schulung). Die geschätzte Tagessumme ergibt sich aus der
-- Summe der planned_hours. Range-Modell + Indizes aus
-- 20260626200000_planning_entries_date_range.sql bleiben unverändert.
-- ============================================================

alter table public.planning_entries
  drop constraint if exists planning_entries_no_overlap;
