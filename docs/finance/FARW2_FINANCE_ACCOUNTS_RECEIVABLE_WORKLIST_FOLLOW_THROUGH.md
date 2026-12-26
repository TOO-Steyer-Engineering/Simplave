# FARW2 — Finance Accounts Receivable Worklist Follow-Through

**Block-ID:** FARW2  
**Modus:** Begrenzte operative Vertiefung auf FARW1 / kanonischer Open-Items-Pfad (`listOpenItems`).  
**Kein** Collections-Engine-Produkt, keine neue kanonische Quelle.

---

## 1. Gewählter Follow-Through-Scope (und warum)

**Ziel:** Tägliche Priorisierung verbessern: gleiche Filter, aber **wählbare Sortierung** (nicht nur die feste COLLECTIONS-Prioritätsreihenfolge) und **sichtbare Ergebnis-Zusammenfassung** (Anzahl + Summe bei einheitlicher Währung). Ergänzend **Schnellzugriffe** für typische Operationsfälle (Teilzahlungen, hohes offenes Volumen) — alles über bestehende kanonische Felder (`due_date`, `open_amount_cents`, `receivables_status`).

**Warum:** Sortierung und Summe sind direkt aus `OpenItemRow` ableitbar; keine Heuristik, kein Brücken-Mix als „Wahrheit“.

---

## 2. Neue operative Dimensionen (über FARW1)

| Element | Beschreibung |
|---------|----------------|
| **`sort` URL-Parameter** | `priority` (Standard, wie bisher), `oldest_due` (ältestes `due_date` zuerst, `null` zuletzt), `largest_open` (höchster offener Betrag zuerst). |
| **Ergebniszeile** | Unter dem Filterformular: Zeilenanzahl der aktuellen Liste; Summe der offenen Beträge nur bei **einer** Währung in der Ergebnismenge, sonst Hinweis „gemischte Währungen“. |
| **Schnellzugriffe** | Teilzahlungen (`status=partial`), hoher Mindestbetrag (`minAmount=10000` = 10.000,00 in Major Units), Sortierung „ältestes Fälligkeitsdatum“ mit überfälligen (`overdue=1&sort=oldest_due`). |

---

## 3. Brücken / Mahnwesen

Unverändert zu FARW1/FDRCF1: Legacy-Mahnung nur über beschriftete Brücke; `dunning`- und `legacyDunning`-Filter bleiben getrennt von kanonischer Mahnfähigkeit.

---

## 4. Geänderte / erweiterte Routen und Services

| Pfad | Änderung |
|------|----------|
| `src/lib/finance/open-items-service.ts` | `OpenItemsSortMode`, `parseOpenItemsSortMode`, Sortierung in `listOpenItems`, `sortMode` in `OpenItemsFilters` |
| `src/lib/finance/receivables-saved-views.ts` | Optionales `sort` in kanonischer Open-Items-Query |
| `src/lib/finance/csv-export-preamble.ts` | `sortMode` in Export-Filterzusammenfassung |
| `src/app/.../open-items/page.tsx` | `sort`-Parameter, Formular, Ergebniszeile, Schnellzugriffe, Export-Query |
| `src/app/.../open-items/export.csv/route.ts` | `sort` an `listOpenItems` |
| i18n | `financeOpenItems.*` für Sortierung, Zusammenfassung, Schnellzugriffe (8 Locales) |
| Tests | `open-items-sort.test.ts` |

---

## 5. Explizite Grenzen (weiterhin kein Collections-Engine)

- Keine automatische Eskalation, kein Next-Best-Action, keine Treasury-/AP-/Projects-Ausführung.
- Sortierung ändert keine Buchführung; Export spiegelt dieselbe gefilterte Menge wie die Liste (inkl. Sortierung).

---

## 6. Bewusst zurückgestellt

- Vollständige Collections-Workflows, Scoring-Engines, Analytics-Layer über FARW2 hinaus.

---

## 7. Pflicht-Zusammenfassung (repo audit / mandatory summary points)

| Punkt | Inhalt |
|-------|--------|
| **Gewählter Scope** | Sortiermodi (`priority` / `oldest_due` / `largest_open`) auf derselben gefilterten `listOpenItems`-Menge; Ergebniszeile (Anzahl + Summe bei einer Währung); Schnellzugriffe Teilzahlungen, Mindestbetrag 10.000, überfällig mit ältestem Fälligkeitsdatum zuerst. |
| **Neue operative Buckets/Filter** | URL-Parameter `sort`; Formular-Dropdown; drei zusätzliche Operations-Links (kanonische Filter, keine neue Quelle). |
| **Brücken-Semantik** | Unverändert: Legacy-Mahnung nur mit bestehenden Labels/Filtern; keine neue universelle Dunning-Wahrheit. |
| **Geänderte Routen/Services** | `open-items-service.ts` (Sortierung, Summen-Helfer), `open-items/page.tsx`, `export.csv/route.ts`, `receivables-saved-views.ts`, `csv-export-preamble.ts`. |
| **Explizite Grenzen** | Weiterhin kein Collections-Engine-Produkt; Sortierung ist Anzeige-/Export-Reihenfolge, keine Buchungsänderung. |
| **Warum kein „Collections-Engine“-Schein** | Keine Automatik, kein Scoring, keine Eskalation — nur kanonische Felder und bestehende Next-Step-Links (Rechnung, Mahn-Handover, Reporting). |

---

## 8. Verifikation

- `npm run lint`, `npm run build`.
