# FRAA2 — Finance: Kompakte Reife- und Restlücken-Re-Audit

**Modus:** Kompakte Baseline für Priorisierung (kein Ersatz für vollständige Modul-Dokus).  
**Bezug:** Nachgelagerte Blöcke inkl. FFIN1, FTOG1, FARW1, PCFS1, FCMB1, FBCP1/FBVC1/FBEP1.

---

## 1. Vorher/Nachher zu FRAA1

| FRAA1-Befund | Aktualisierung |
|----------------|----------------|
| Plan/Budget & BvA fehlten in der Finance-VTG | **Geschlossen** (FFIN1; FCMB1 ergänzt Vergleichsseite in der VTG). |
| Trend/Outflow-Scope-Lücke (Kommunikation) | **Geschlossen** (FTOG1: Callout/Foundation-Text); Daten weiter nur Vendor-Run-Execution. |
| Operative AR-Arbeitsliste | **Teilweise** (FARW1: u. a. `due_soon`, Worklist-Rahmen); kein Collections-Produkt. |
| Projects Cost Forecast | **UI-Stabilisierung** (PCFS1), keine neue Ökonomie-Engine. |
| BvA: weitere Ist-Quellen | **Geschlossen** als getrennte Modi + FCMB1 (kein Blending). |
| Dunning-Brücke ohne Mapping | **Offen** (deferred semantics, kein Schein-Abschluss). |

---

## 2. Aktueller Reifegrad je Substream

| Substream | Reife | Kurzgrund |
|-----------|-------|-----------|
| Steering / Trend / Phase-2 / Snapshot / Expected (read-only) | **strong** / **visibility_mature** | Breite Flächen, dokumentierte Grenzen. |
| Open Items / AR | **operationally_usable** | Kanonischer Loader; Brückenlimits sichtbar. |
| Plan / Budget + Szenarien | **minimally_operational**–**operationally_usable** | Nutzbar, kein Mega-Controlling. |
| BvA + Ist-Familien + FCMB1 | **visibility_mature** (lesend) | Vier Modi + Vergleich ohne Gesamt-Ist. |
| Employee Payment Runs | **operationally_usable** | FEPR2-kanonisch; kein Payroll-/Bank-Beweis. |
| Vendor / AP / Vendor-Payment-Runs | **operationally_usable** | Operative Flächen + Governance (Scope). |
| Projects × Finance (Read) | **foundation**–**minimal_operational** | Read-Model; keine zweite Ausführungswahrheit. |

---

## 3. Verbleibende Gap-Typen

| Typ | Beispiele |
|-----|-----------|
| canonical_source_gap | Outflow-Daten außerhalb Vendor-Run-Execution; BvA-Projektfilter für AP/FEPR nicht kanonisch. |
| workflow_gap | End-to-End Collections/Mahn-Produkt fehlt. |
| reporting_gap | Kein Management-Netto-/Gesamt-Cash-Wahrheit-Hub (bewusst). |
| ux_polish_gap | Dunning ohne Mapping: uneinheitliche Nutzererfahrung möglich. |
| deferred_semantics | Trend-Vollständigkeit außerhalb Run-Welt; Brücken-Mapping. |
| cross_module_boundary_gap | Finance ↔ Projects: Freigabe/Boundary folgt eigenen Alignments (FPIBAT0). |

---

## 4. Top-3-Roadmap und neue Gesamtprozentzahl

**Roadmap (Reihenfolge, Hebel):**

1. **Trend/Vergleich / Outflow** — kontrollierte Vertiefung (nur kanonisch, keine Vermischung von Ankern/Domänen).  
2. **Operative AR-Schicht** — über FARW1 hinaus, ohne Collections-Engine.  
3. **Finance ↔ Projects Boundary** oder **zielgerichtete BvA-Vertiefung** — nur mit Alignment; kein Blending.

**Gesamteinschätzung Finance-Kernreife (funktional, kein LOC-Maß): ca. 62–72 %** — Anhebung gegenüber FRAA1 (55–65 %) durch VTG/BvA-Ist-Familien/Outflow-Transparenz/AR-Worklist-UI/Forecast-UI-Stabilisierung; offen bleiben Treasury, vollständige Collections, Datenexpansion Outflow, einheitliche Dunning-Darstellung ohne Mapping.

---

*Letzte inhaltliche Aktualisierung: FROAD1 Roadmap-Bundle (Repo).*
