# Receivables vs Liabilities — Phase-2-Readiness-Audit (repo-basiert)

**Version:** 2026-03-26  
**Modus:** Nur Bestandsaufnahme — **keine Implementierung**, keine Migrationen (vgl. `finance_receivables_vs_liabilities_phase_2_audit.json`).  
**Projekt:** Easy_ERP  
**Fokus:** **Bestandsvergleich** Forderungen ↔ Verbindlichkeiten (nicht Cash-In/Cash-Out; nur zur Abgrenzung erwähnt).

---

## Foundation / Gap Closure (Repo-Stand)

**Umgesetzt (nicht Phase-2-Dashboard):** gemeinsame Hilfen in `src/lib/finance/receivables-vs-liabilities-foundation.ts` (`parseIsoDateOrNull`, `evaluateCrossDomainMinorAmountAggregation`); AP-Slice **`no_due_date`** und KPI **`no_due_date_liabilities`**; AR-Snapshot-Felder **`openNoDueDateCount`** / **`openNoDueDateSumCents`** in `finance-central-steering-service.ts`. Damit ist die frühere Risiko-Lücke **„leeres AP-`due_date` wirkt wie überfällig“** behoben.

**Phase-2 UI (Bestandsvergleich):** Route `Routes.finance.receivablesVsLiabilitiesPhase2`, Doku `docs/finance/RECEIVABLES_VS_LIABILITIES_PHASE_2.md` — weiterhin **keine** Netto-/Cash-KPI.

---

## 1. Executive Summary

**Ist „Receivables vs Liabilities Phase 2“ (fachlich belastbare Gegenüberstellung von AR- und AP-**Bestand** inkl. Due-/Overdue-/Aging-Logik) derzeit **startklar**?

**Antwort: Teilweise — nicht als voll symmetrische, ohne Fußnoten vergleichbare Management-Ebene.**  
**Readiness: Ja** für eine **explizit asymmetrisch beschriftete** Vergleichsfläche auf Basis der **bereits kanonischen** Pfade: Open Items (`listOpenItems` / `OPEN_ITEMS_DEFINITION.md`) und AP-Bestand (`getAccountsPayableAggregates` / `getAccountsPayableAgingSummary` / `AP_OPEN_ITEMS_DEFINITION.md`, `AP_KPI_DEFINITIONS.md`). **Central Steering** (`finance-central-steering-service.ts`, `central-steering/page.tsx`) zeigt AR- und AP-**Snapshot**-Module bereits **nebeneinander** mit gemeinsamem `asOf` / Kontextfiltern.

**Kernrisiken für einen „harten“ Vergleich:**

| Thema | Risiko |
|--------|--------|
| **Fehlende Fälligkeit** | AR: `due_date` **NULL** → nicht überfällig, Aging-Bucket **`current`** (`computeAgingBucket` in `open-items-service.ts`). AP: `due_date` als `""` gemappt → `classifyAccountsPayableDueSlice` klassifiziert als **`overdue`** (nicht `not_due`/`due_today`); Aging kann in überfällige Buckets rutschen (`reduceAccountsPayableAgingSummary`: `row.dueDate >= today` schließt `""` aus dem „current“-Zweig aus). **Keine 1:1-Semantik** ohne Datenqualität / explizite Regel. |
| **Statuswelten** | AR Open Items nur **`sent`** mit abgeleitetem Rest. AP: **`open` / `partially_paid`** mit `remaining_minor` — analog zu Teilzahlung, aber anderes Statusmodell. |
| **Währung** | Beide Domänen tragen `currency_code` bzw. AP `currencyCode`; **Summen über Domänen** ohne Umrechnung sind **nicht** belastbar (Multi-Currency). |
| **Filter-Dimensionen** | AR: stark **Kunde** (`customerId`). AP: **Lieferant**, **Legal Entity**. Kein natürlicher gemeinsamer „Partner“-Schlüssel für beide Bestände. |
| **Netto-/Saldo-Logik** | Explizit **nicht** Ziel dieses Audits; würde AR+AP ohne gemeinsame Buchhaltungsperiode irreführen. |

**Empfehlung für den nächsten Schritt:**  
- **Wenn** zuerst Daten- und Semantik-Lücken (v. a. `due_date`-Handling AP, Multi-Currency-Regel) geschlossen werden sollen → **Foundation-/Gap-Closure-JSON**.  
- **Wenn** die Lücken akzeptiert und nur **beschriftete** KPI-Karten gewünscht sind → **Implementierungs-JSON** für einen **RvL-Phase-2-Block** (eigene Route oder Erweiterung Central Steering), **ohne** Netto-KPI.

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (Repo-Beleg) |
|-------|---------------------------|
| Kanonische Quellen AR vs AP Bestand? | **AR:** `public.finance_invoices` (`status = sent`) + `public.finance_payments` (`status = succeeded`) für offenen Betrag — `open-items-service.ts`, `OPEN_ITEMS_DEFINITIONS.md`. **AP:** `public.finance_accounts_payable` — `accounts-payable-service.ts`, `AP_OPEN_ITEMS_DEFINITION.md`, `AP_DOMAIN_RULES.md`. |
| Welche Bestands-KPIs sind nebeneinander belastbar? | **Summen offen**, **Überfällig**, **Fällig am Stichtag**, **noch nicht fällig** — **jeweils** in der eigenen Domäne belastbar, wenn Stichtag und Währung klar sind (`computeArSnapshotFromItems` für AR; `reduceAccountsPayableAggregates` / `reduceAccountsPayableAgingSummary` für AP). |
| Due-/Overdue-/Aging kompatibel? | **Bucket-Namen** (`current`, `1_30`, …) sind **gleichlautend** (`AgingBucket` vs `AccountsPayableAgingBucket`). **Semantik** weicht bei **fehlendem `due_date`** und bei **AP-Aggregat** vs **AR-Snapshot-Split** ab (siehe Abschnitt 5). |
| Status / Restbeträge konsistent? | **Teilweise:** beide nutzen Rest > 0; AR nur `sent`, AP `open`/`partially_paid` — Abschnitt 6. |
| Gemeinsame Filter später? | **Stichtag `asOf`:** ja (Central Steering). **Kunde vs Lieferant/Legal Entity:** nur **parallel**, nicht als ein gemeinsamer Schlüssel — Abschnitt 7. |
| Drilldown-Ziele? | AR: `Routes.finance.openItems`; AP: `Routes.finance.accountsPayable` mit KPI-Query über `ap-kpi-service.ts` — Abschnitt 8. |
| Basic vs Plus? | Abschnitt 9. |
| Must-have-Vorarbeiten? | Abschnitt 10. |

---

## 3. Repo-basierte Ist-Landkarte (rvl_01)

| Artefakt | Rolle | Primärdomain | Sekundär | Reifegrad |
|----------|-------|----------------|----------|-----------|
| `docs/finance/OPEN_ITEMS_DEFINITION.md` | Definition offene Forderungen | AR | `finance_payments` | Stabil |
| `docs/finance/AP_OPEN_ITEMS_DEFINITION.md` | Definition offene Verbindlichkeiten | AP | — | Stabil |
| `docs/finance/AP_KPI_DEFINITIONS.md` | KPI-Vertrag AP inkl. Bestand vs Prozess | Meta/AP | Outflow getrennt | Stabil |
| `docs/finance/AP_DOMAIN_RULES.md` | Grenzen AP vs andere Quellen | AP | — | Stabil |
| `src/lib/finance/open-items-service.ts` | Lesepfad + Aging/Due-Ableitung AR | AR | — | Stabil |
| `src/lib/finance/accounts-payable-service.ts` | AP-Listen, Aggregate, Aging | AP | `vendors` | Stabil |
| `src/lib/finance/ap-kpi-definitions.ts` / `ap-kpi-service.ts` | KPI-IDs, Drilldown-URLs AP | AP | — | Stabil |
| `src/lib/finance/finance-central-steering-service.ts` | AR-Snapshot aus Open Items + AP via `loadApLiabilitiesSteeringData` | **Vergleichskontext** | Cash-In nur Bewegung | Stabil |
| `src/app/.../central-steering/page.tsx` | UI AR+AP Snapshots nebeneinander | **Vergleichskontext** | — | Vorhanden |
| `src/lib/finance/central-steering-query.ts` | `asOf`, `customerId`, `vendorId`, `legalEntityId` | Meta | — | Stabil |
| `src/lib/routes.ts` | `openItems`, `accountsPayable` | Navigation | — | Stabil |
| `docs/finance/CENTRAL_STEERING_PHASE_1.md` | Beschreibung Modularität | Meta | — | Stabil |

**Hinweis:** `cash-in-vs-cash-out-phase-2` und Cash-Foundation sind **Bewegungs**logik — für dieses Audit nur zur **Abgrenzung** (kein Ersatz für Bestandsvergleich).

---

## 4. Source-of-Truth-Matrix AR vs AP Bestand (rvl_02)

| Kennzahl (Konzept) | Quelle | Zeitanker / Logik | Restbetrag | Belastbarkeit | Begründung |
|--------------------|--------|-------------------|------------|---------------|------------|
| **open_receivables** | `finance_invoices` + `finance_payments` | Stichtag in `listOpenItems` (`evaluationDate`) für Due/Overdue/Aging | `open_amount_cents` | **Belastbar** | Konsistent mit Doku |
| **due_receivables (am Tag)** | Abgeleitet | `due_date === asOf` (Central Steering: `computeArSnapshotFromItems`) | offener Betrag | **Belastbar** | Explizit nur bei gesetztem `due_date` |
| **overdue_receivables** | Abgeleitet | `due_date < asOf` und `due_date` gesetzt (`is_overdue`) | offener Betrag | **Belastbar** | NULL `due_date` nie überfällig |
| **not_due_receivables** | Abgeleitet | `due_date > asOf` | offener Betrag | **Belastbar** | Posten ohne `due_date` in dieser Kachel **nicht** enthalten (Summe in `sumOpenCents` aber schon) |
| **open_liabilities** | `finance_accounts_payable` | Stichtag `evaluationDate` in Aggregaten | `remaining_minor`, Status open/partially_paid | **Belastbar** | `reduceAccountsPayableAggregates` |
| **due_today_liabilities** | dieselbe | `classifyAccountsPayableDueSlice === due_today` | Rest | **Belastbar** | — |
| **overdue_liabilities** | dieselbe | Slice `overdue` | Rest | **Teilweise** | Leeres/fehlendes `due_date` kann **fälschlich** als überfällig gewertet werden (siehe Executive Summary) |
| **not_due_liabilities** | dieselbe | Slice `not_due` | Rest | **Teilweise** | Gleiches `due_date`-Risiko |

---

## 5. Due-/Overdue-/Aging-Kompatibilität (rvl_03)

| Thema | AR-Regel (Code) | AP-Regel (Code) | Gleichstand / Abweichung | Risiko für RvL-UI |
|-------|-----------------|-------------------|---------------------------|-------------------|
| Überfälligkeit | `due_date && due_date < today` (`open-items-service.ts`) | `classifyAccountsPayableDueSlice`: fällt durch zu `overdue`, wenn nicht `>` heute und nicht `===` heute | **Abweichung** bei fehlendem Fälligkeitsdatum | Hoch ohne Datenregeln |
| Aging Bucket „current“ | `due_date` fehlt oder `due_date >= today` → `current` (`computeAgingBucket`) | `row.dueDate >= today` → `current` in `reduceAccountsPayableAgingSummary` | **Abweichung**: AR NULL → current; AP `""` **nicht** ≥ today | Hoch |
| Bucket 1_30 … 90+ | Tage seit Fälligkeit seit Stichtag (gleiche Zählweise in beiden) | `computeAccountsPayableOverdueAgingBucket` vs `computeAgingBucket` | **Gleich** bei gültigem ISO-Datum | Niedrig |
| Stichtag | `evaluationDate` / `asOf` (YYYY-MM-DD) | `evaluationDate` in AP-Optionen | **Gleich** | Niedrig |

---

## 6. Status- und Restbetragslogik (rvl_04)

| Domain | Status / Fall | Behandlung Bestand | Vergleichsrelevanz | Lücke |
|--------|----------------|-------------------|---------------------|-------|
| AR | `sent`, Rest > 0 | Open Item | KPI „offen“ | — |
| AR | Teilzahlung | `open` < `total` → `receivables_status` `partial` | Analog zu AP `partially_paid` | Benennung differiert |
| AR | `paid` / Rest 0 | ausgeschlossen | — | — |
| AP | `open` / `partially_paid`, Rest > 0 | offene Verbindlichkeit | KPI | — |
| AP | `draft` | kein Bestands-KPI | AR hat kein direktes Pendant auf Rechnungsentwurf in Open Items | bewusst |
| AP | `paid` / `void` | ausgeschlossen | — | — |

---

## 7. Filter- und Stichtags-Readiness (rvl_05)

| Filter / Dimension | AR (`listOpenItems` / Central Steering) | AP (`getAccountsPayableAggregates` / Steering) | Gemeinsam nutzbar? | Risiko |
|---------------------|----------------------------------------|--------------------------------------------------|--------------------|--------|
| **Stichtag `asOf`** | `evaluationDate` | `evaluationDate` in AP-Optionen | **Ja** | Gering |
| **Kunde** | `customerId` | — | **Nur AR** | Kein gemeinsamer Partner-Filter |
| **Lieferant** | — | `vendorId` | **Nur AP** | — |
| **Legal Entity** | — (nicht im Open-Items-Filter laut Typ `OpenItemsFilters`) | `legalEntityId` | **Nur AP** | Asymmetrie |
| **AP-Dokumentstatus** | — | `apStatus` in Steering-Query | **Nur AP** | — |
| **Suche / Aging / Status Receivables** | Open Items Page | AP-Liste | **Domainspezifisch** | — |

**Fazit:** Ein **gemeinsamer** Vergleichsblock kann **`asOf`** und **parallele** optional getrennte Kontextfilter teilen; **keine** „globale“ Filterillusion über Kunde **und** Lieferant gleichzeitig ohne klares UI.

---

## 8. Operative Drilldown-Ziele (rvl_06)

| Modul / KPI-Idee | AR-Zielroute | AP-Zielroute | Reifegrad | Lücke |
|------------------|--------------|--------------|-----------|-------|
| Offene Posten Gesamt | `openItems` (+ Query) | `accountsPayable` + `apOpen` | Hoch | — |
| Überfällig | `openItems` mit Filter `status=overdue` / KPI-URL falls vorhanden | `buildApKpiDrilldownUrl` → `overdue_liabilities` | Hoch | AR-Filterkonvention vs AP-Query konsistent halten |
| Aging-Bucket | Open Items mit `agingBucket` | AP mit `apAging` | Hoch | Semantik „current“ prüfen (s. o.) |
| „Not due“ | Teilweise über Open Items | `not_due_liabilities` | Mittel | AR: Kachel „not due yet“ nur mit `due_date > asOf` |

**Zentrale Steuerung:** Links auf Open Items und AP-KPIs sind **bereits** in `central-steering/page.tsx` verdrahtet — **kein** „Drill ins Leere“ für die vorhandenen Kacheln, sofern Query-Parameter mit `appendApAccountsPayableListContext` / Open-Items-Helfern übereinstimmen.

---

## 9. Basic vs Plus — Scope-Empfehlung (rvl_07)

### Basic / Muss (wenn RvL Phase 2 umgesetzt wird)

- Zwei **getrennt beschriftete** Bestandsblöcke (AR / AP) mit **gemeinsamem Stichtag**.
- Kennzahlen: **Summe offen**, **überfällig**, optional **fällig heute**, **noch nicht fällig** — **ohne** Netto-Saldo.
- **Explizite** Hinweise: Währung (einheitlich anzeigen oder „mixed“ warnen), fehlende Fälligkeit.
- Drilldowns zu **`openItems`** und **`accountsPayable`**.

### Später optional

- Harmonisierte **Regel für fehlende `due_date`** auf AP-Seite (oder Datenpflege).
- Gemeinsame **Normalisierung** in Berichtswährung (Wechselkurs-Policy).

### Plus / nicht Kern

- Automatische **Ratio** / „Working Capital“-KPIs ohne klare Definitionsbasis.
- **Konsolidierung** über mehrere Rechtseinheiten ohne ERP-Buchhaltungsrahmen.

---

## 10. Priorisierte Vorarbeiten (rvl_08)

| Priorität | Vorarbeit | Kurzbegründung |
|-----------|-----------|----------------|
| **Must-have** | **AP `due_date` NULL/leer** in Aggregaten/Aging **einheitlich** definieren (z. B. eigenes Slice „unbekannt“ oder explizit `current`) | Sonst falsche „überfällig“-Vergleiche |
| **Must-have** | **Multi-Currency-Regel** für eine Vergleichs-UI (nur Heimatwährung oder Hinweis „nicht summierbar“) | Sonst falsche Summen |
| **Wichtig** | **AR-Snapshot**: offene Beträge ohne `due_date` in **Teil-Summen** (due/overdue/not due) sichtbar machen oder dokumentieren | Sonst Summen ≠ Summe der Teile |
| **Wichtig** | **IA-Entscheidung**: neue Route vs. Erweiterung Central Steering | Klarheit für Nutzer |
| **Später** | Legal-Entity-Filter für AR, falls produktseitig gewünscht | Erfordert Schema/Filter-Erweiterung |

---

## 11. Empfehlung für den nächsten Block

1. **Nicht** mit einem Implementierungs-JSON starten, solange **AP-Fälligkeits-NULL** und **Währungslogik** für einen **Bestandsvergleich** nicht festgelegt sind — sonst **Foundation-/Gap-Closure-JSON** zuerst.  
2. **Wenn** die obigen Must-haves geklärt sind: **Implementierungs-JSON „Receivables vs Liabilities Phase 2“** mit modularen AR-/AP-Karten, gemeinsamem `asOf`, **ohne** Netto-KPI, mit Verweis auf dieses Audit und `CENTRAL_STEERING_PHASE_1.md`.

---

## Referenzen (Repo)

- `src/lib/finance/open-items-service.ts`
- `src/lib/finance/accounts-payable-service.ts`
- `src/lib/finance/finance-central-steering-service.ts`
- `src/lib/finance/ap-kpi-definitions.ts`, `ap-kpi-service.ts`
- `docs/finance/OPEN_ITEMS_DEFINITION.md`, `AP_OPEN_ITEMS_DEFINITION.md`, `AP_KPI_DEFINITIONS.md`, `AP_DOMAIN_RULES.md`, `CENTRAL_STEERING_PHASE_1.md`
