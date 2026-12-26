# Finance + Projects — Closure 07: Commercials IA / Klarstellung (Zusammenfassung)

**Quelle:** `finance_projects_closure_07_of_13_commercials_ia_clarification_execution.json` (Deliverable CIA-07-03).  
**Modus:** `execute_now` / `allowed_productive_changes: true`.

---

## 1. Was wurde konkret im Repo umgesetzt

- **Commercials-Seite:** Callout mit Zweistrahl-Logik (Closure 06), **Deep-Links** zu Finance Budget-vs-Actual (mit `projectId`) und zu **Projekt Budget/Forecast**; darunter **vier semantische Abschnitte** (Strang B, Planbasis, Strang A, unterstützende Review-/Grenzen) über die neue Layout-Komponente `ProjectCommercialsStrandSection`.
- **Strang-A/B-Karten:** Sichtbare **Badges + Kurz-Zeile** auf `ProjectBudgetVsActualCard` und `ProjectHoursForecastCommercialsCard`.
- **ProjectFinanceTrackingOverview:** **Lesereihenfolge** geändert (Rechnungs-KPIs + Panel-Kopf **vor** Tabelle **vor** Stunden-Monetär-Block); **Layout-Hinweis** unter der Einleitung; **Strang-B-Badge** vor dem Stunden-Monetär-Abschnitt; klarer **FPTRM1-Panel-Titel** für den Rechnungsblock.

---

## 2. Welche Dateien wurden geändert/neu angelegt

### `changed_files`

- `src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectBudgetVsActualCard.tsx`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx`
- `src/i18n/messages/de.ts`
- `src/i18n/messages/en.ts`
- `src/i18n/messages/es.ts`
- `src/i18n/messages/fr.ts`
- `src/i18n/messages/it.ts`
- `src/i18n/messages/nl.ts`
- `src/i18n/messages/pl.ts`
- `src/i18n/messages/ru.ts`

### `new_files`

- `src/components/projects/ProjectCommercialsStrandSection.tsx`
- `src/components/projects/__tests__/ProjectCommercialsStrandSection.test.tsx`
- `docs/finance/FINANCE_PROJECTS_COMMERCIALS_IA_CLOSURE_07_SUMMARY.md`

---

## 3. Wie ist die neue Commercials-Klarstellung aufgebaut

1. **Kopf** (Titel/Untertitel unverändert).  
2. **Blauer Callout:** benennt Strang A vs. B vs. operative Rechnungssicht; **zwei CTAs**.  
3. **Abschnitt Strang B** (Emerald-Rahmen der Section): Stunden-/Forecast-Karte.  
4. **Abschnitt Planbasis:** FPBF-Karte mit erklärender Kopfzeile.  
5. **Abschnitt Strang A:** BvA-Karte mit erklärender Kopfzeile.  
6. **Abschnitt unterstützend:** Finance-Review-Links + Rechnungsgrenzen-Karte.  
7. **Project finance (read-only):** zuerst Rechnungs-/KPI-Panel, dann Tabelle, dann **Strang-B-Monetär** mit Badge — gemäß JSON ohne Zahlen-Fusion.

---

## 4. Was ist jetzt fachlich/visuell sauberer geschlossen

- Nutzer sehen **explizit zwei kanonische Stränge** plus **operative Rechnungssicht**; keine stillschweigende **Single-KPI**-Story mehr auf der Commercials-Oberfläche.  
- **ProjectFinanceTrackingOverview:** keine **Monetär-Spiegel**-Sektion mehr **vor** den Rechnungs-KPIs; semantische Trennung und Texte gemäß Closure 06.

---

## 5. Was bleibt bewusst später

- Numerische Konsolidierungen oder neue **KPI-Fusion** (weiterhin verboten ohne neues Spec).  
- Tiefere UX-/Design-Iteration über alle Commercials-Unterseiten hinaus.  
- Weitere Smoke-/E2E-Abdeckung (optional; nicht Teil dieses Blocks).

---

## `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Wurde das Zielbild aus Closure 06 sichtbar in der Commercials-UI umgesetzt? | **Ja** — Callout, Abschnitte, Badges, Overview-Reihenfolge. |
| Welche echten Repo-Änderungen wurden vorgenommen? | Siehe **`changed_files`** / **`new_files`**. |
| Welche Klarstellungen sehen Nutzer jetzt konkret? | Zweistrahl-Benennung, CTAs, Abschnittsgruppierung, Karten-Badges, FPTRM1-Panel + Layout-Note + Strang-B-Kennzeichnung im Overview. |
| Was bleibt für spätere Vertiefung offen? | Siehe **`remaining_later_items`**. |

---

## `remaining_later_items`

- Ausführliche End-to-End-Smokes für die neuen Lesepfade.  
- Feinjustierung weiterer Unterseiten (Subcontracts, Billing Triggers, …) mit derselben Semantik — **nicht** in diesem Block verlangt.
