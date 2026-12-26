# Basic vs. Plus – Receivables und Dunning Operations

**Version:** 2026-03-29  
**Quelle:** `finance_next_basic_plus_cursor.json`, `finance_dunning_receivables_data_bridge_phase0_alignment.json` (§ Brückenstrategie / Scope), `finance_dunning_receivables_data_bridge_phase1_docs_closure_implementation.json` (Doku-Abschluss)

**Follow-up / Workflow (Phase 0):** Kanonische Scope-, No-Go- und Implementierungsstufen-Festlegung — siehe `FINANCE_FOLLOWUP_WORKFLOW_PHASE0_ALIGNMENT.md`. **Phase-1-Umsetzung** (Open Items, Saved Views, Triage): `FINANCE_FOLLOWUP_WORKFLOW_PHASE1_BUNDLE.md` (inkl. kanonischer `legacyDunning`-Parameter in gespeicherten Ansichten, §6).

---

## 1. Übersicht

Dieses Dokument trennt produktive Grundvoraussetzungen (Basic) von optionalem Mehrwert (Plus/Add-on) für den Receivables-/Dunning-Bearbeitungsfluss.

---

## 2. Basic – produktive Grundvoraussetzungen

| Bereich | Inhalt |
|--------|--------|
| **Offene Posten** | Liste, Filter (Status, Aging, Mindestbetrag, Überfällig, Suche), Collections-Fokus, Export |
| **Receivables Reporting** | KPI-Zusammenfassung, Aging, Status-Verteilung, Dunning-Fokusblock, Drilldowns |
| **Dunning-Handover** | Kennzeichnung mahnfähig, Link „Mahnung erstellen“ für eligible Fälle, Deep Link zu Dunning; **mit** expliziter Mapping-Zeile optional Prefill zur Legacy-Rechnung (§9) |
| **Dunning-Operations** | Kompakte Liste/Fokus mahnfähiger Fälle, Drilldown zu Rechnung und Mahnung |
| **Nachvollziehbarkeit** | Dokumentierte Legacy-Grenze: **ohne** Mapping-Zeile keine belastbare Legacy-Mahnungs-Anzeige zur Zeile; **mit** Mapping-Zeile read-only Hinweis „Legacy-Mahnung“ (keine verschmolzene Statuswahrheit) |
| **Export** | CSV-Export mit Filter-Passthrough, gleicher Datenpfad wie UI |

---

## 3. Plus / Add-on – optionaler Mehrwert

| Bereich | Inhalt |
|--------|--------|
| **Erweiterte Segmentierung** | Nach Kunde, Firma, Aging-Bucket, Mindestbetrag, Risiko-/Prioritätssegmente |
| **Visuelle Auswertungen** | Grafische Aging-Darstellung, Status-Charts, Zeitverlauf offen/überfällig |
| **Chart-Export** | Download von Grafiken, erweiterte Export-Varianten |
| **Erweiterte Priorisierung** | Prioritätsstufen hoch/mittel/niedrig, feinere Filter, Queue-Sichten |
| **Workflow-Assistenz** | Arbeitslisten-Voreinstellungen, Saved Views, spätere Automationsvorbereitung |

---

## 4. Bearbeitungsfluss (Basic)

```
Receivables Reporting (Übersicht)
    → Offene Posten (Arbeitsliste)
    → Filter: Überfällig / Status / Aging
    → Mahnfähige Fälle: „Mahnung erstellen“
    → Dunning-Seite / Mahnung neu
```

---

## 5. Legacy-Grenze (Traceability)

- **Receivables:** `public.finance_invoices`, `public.finance_payments`
- **Dunning:** `finance.dunning_notices`, referenziert `finance.invoices`
- **Keine direkte FK-Spalte** zwischen den beiden Rechnungstabellen (kein eingebettetes gemeinsames Invoice-Feld auf `public.finance_invoices` und `finance.invoices`).
- **Optionale Zuordnung:** `public.finance_receivables_dunning_bridge` (explizite Mapping-Zeile, **keine** Rechnungsnummern-Heuristik) — siehe `DUNNING_RECEIVABLES_MAPPING.md` §9.
- **Folge:** **Ohne** Mapping-Zeile zur jeweiligen Receivables-Rechnung gibt es keine belastbare Legacy-Mahnungs-Anzeige zu dieser Zeile; **mit** Mapping-Zeile read-only Anzeige und optionaler Prefill-Pfad wie in §9 — **keine** vollständige Daten-Vollintegration.
- Siehe `docs/finance/DUNNING_RECEIVABLES_MAPPING.md`

---

## 6. Bridge-UX vs. Datenbrücke vs. Daten-Vollintegration (Abgrenzung)

- **Bridge-UX (Basic, ohne Mapping-Zeile):** Navigation und Hinweise zwischen Receivables/Open Items und Legacy-Dunning (Deep Links, `context`-Parameter) — **ohne** Prefill und **ohne** belastbare Legacy-Hinweis-Spalte zu dieser Zeile. **Keine** Behauptung einer Daten-Vollintegration.
- **Datenbrücke (Phase 1–3, umgesetzt):** Explizite Mapping-Tabelle `finance_receivables_dunning_bridge` + read-only Leselogik; optional kontrollierter Prefill **nur** über serverseitig gebaute Links aus bekannter Zuordnung — siehe `DUNNING_RECEIVABLES_MAPPING.md` §9. **Kein** Ersatz für eine verschmolzene Rechnungswelt; **keine** stille Rechnungsnummern-Zuordnung.
- **Daten-Vollintegration** (weiterhin **nicht** Ziel dieses Blocks): Dauerhafte Vereinheitlichung oder Abschaffung einer der Welten — gesonderte Produkt-/Schema-Entscheidungen; siehe §8 in `DUNNING_RECEIVABLES_MAPPING.md`.
- **Plus-Visuals:** Bleiben auf der kanonischen Receivables-Basis; sie ersetzen keine Kopplung zur Legacy-Dunning-Datenbank.
- **Same-Link:** Für Zeilen **ohne** Mapping kann dieselbe Basis-URL ohne Prefill stehen; **mit** Mapping kann der Link `prefill_finance_invoice_id` enthalten — siehe §6 in `DUNNING_RECEIVABLES_MAPPING.md`.

---

## 7. Brückenstrategie (Phase 0) und Umsetzung (Phase 1–3)

**Phase 0** (Entscheidungs-/Alignment-Stand, §8 in `DUNNING_RECEIVABLES_MAPPING.md`): historische Vorgaben zu Anker, Verboten und Scope — ohne **eigenen** Implementierungsanspruch.

**Phase 1–3 (umgesetzt):** `public.finance_receivables_dunning_bridge`, read-only „Legacy-Mahnung“ in Offenen Posten / Forderungsreporting (nur mit Mapping-Zeile), Filter „Mit aktiver Legacy-Mahnung“, optionaler Prefill-Pfad — **kanonisch** in `DUNNING_RECEIVABLES_MAPPING.md` §9.

| Thema | Stand |
|--------|--------|
| **Mapping-Tabelle** | Implementiert als `finance_receivables_dunning_bridge` (tenant-sicher, UNIQUE je Seite). |
| **Read-only Leselogik** | Implementiert (`dunning-receivables-bridge-read.ts`, Anreicherung Open Items / Reporting). |
| **Prefill** | Optional nur über `prefill_finance_invoice_id`, wenn Brücken-Zuordnung serverseitig bekannt ist. |
| **Weiterhin verworfen** | Stille Rechnungsnummern-Heuristik; Einweg-Konsolidierung als Ersatz für Anker (nicht Teil von Phase 1–3). |

**Ohne** Mapping-Zeile zu einer Receivables-Rechnung bleibt das Verhalten für **diese Zeile** beim reinen Bridge-UX-Niveau (§6) — **kein** Prefill, **keine** brückenfähige Legacy-Spalte.

**Offen bis Produkt/Schema (optional später):** Kunden-Mapping `public.finance_customers` ↔ `finance.customers`, Backfill-Strategie für Alt-Daten, tiefere Integration — siehe `DUNNING_RECEIVABLES_MAPPING.md` §8.2 / §8.5.
