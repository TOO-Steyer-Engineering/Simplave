# PLCA1 P1 Closeout — Validierung & Übergabe P3

## Finale Validierung (Kalender)

- **Pflicht-Kostenstelle:** Wenn für einen System-Typ kein effektives Projekt gesetzt ist, muss eine **Kostenstelle** gesetzt sein.
- **Server Actions:** `upsertPlanningEntrySystem` und `upsertPlanningEntrySystemBulk` liefern bei fehlender Kostenstelle ein **strukturiertes Ergebnis** `{ ok: false, validation: { code: "COST_CENTER_REQUIRED", field: "cost_center_id" } }` statt nur einer generischen Exception (kein stilles Scheitern für diesen Fall).
- **Eintrags-Dialog:** Fehlende Kostenstelle zeigt eine **lokalisierte** Meldung am Feld (`calendar.entryDialog.costCenterFieldError`), roter Rahmen am Kostenstellen-Select, `role="alert"`. Der Dialog **bleibt offen**; Typ, Notiz, geplante Stunden und übrige Eingaben bleiben erhalten.
- **Bulk-Fill (nicht-projektfähige Typen):** Bei fehlender Kostenstelle erscheint dieselbe **lokalisierte** Meldung als **Toast**; kein stiller Abbruch.

## Technische Anker

- `src/lib/planning/planning-action-validation.ts` — Codes, Issue-Typ, `costCenterRequiredValidationIssue`.
- `src/app/(main)/dashboard/planning/calendar/actions.ts` — Rückgabetypen `PlanningUpsertSystemResult`, `PlanningUpsertSystemBulkResult`.
- `src/app/(main)/dashboard/planning/calendar/EntryDialog.tsx` — Feldfehler-UX.
- `src/app/(main)/dashboard/planning/calendar/CalendarBodyClient.tsx` — Auswertung für Dialog-, Bulk- und Resize-Pfad.
- Tests: `src/lib/planning/__tests__/planning-action-validation.test.ts` (P1C-TEST-01–03).

## Repo-weiter Build / Typecheck (außerhalb dieses Closeouts)

- Ein vollständiger `tsc --noEmit`-Lauf kann weiterhin **bestehende** Fehler in anderen Bereichen melden (nicht Gegenstand dieses Closeouts). Ziel dieses Pakets war die beschriebene Planungs-Validierung und die zugehörigen Checks für geänderte Dateien.

## Übergabe P3

- **Nächster Block:** `P3-AP-FEPR-PROJECT-ID-COMPLETION` — operative Vervollständigung der **project_id**-Nutzung in **AP**- und **FEPR**-Flüssen (vor späterem stundenbasiertem Forecast-Redesign P4).
- **Begründung (Produkt):** Projekt-Wahrheit auf der operativen Finanzseite stärken, bevor Forecast/Reporting ausgebaut werden; Kalender-Stunden (P4) nicht mit offener Finanz-Projektzuordnung vermischen.
