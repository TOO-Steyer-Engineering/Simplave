# Finance — Forecast / Expected Cash Flows — Phase-0-Alignment (FFEC0)

**Version:** 1.0  
**JSON:** `finance_forecast_expected_cashflows_phase0_alignment` v1.0  
**Modus:** `alignment_only` — **kein** UI-Bau, **keine** neue Route, **keine** Migration, **kein** Implementierungs-JSON in diesem Schritt.

---

## 1. Meta und Ziel

| Feld | Wert |
|------|------|
| **Projekt** | Easy_ERP |
| **Domäne** | finance |
| **Subdomäne** | forecast_expected_cashflows |
| **Phase** | FFEC0 |
| **Ziel** | Vor einer Implementierung festlegen, was der **erste Forecast-Kern** im Finance-Bereich sein soll, welche Datenquellen belastbar genug sind und was **bewusst nicht** Teil von Phase 1 wird. |

**Bevorzugte inhaltliche Richtung (JSON):** Ein **eng geschnittener Forecast-Kern** für **erwartete Zahlungsströme** aus repo-nahen Receivables-/Payables-/Run-/Status-Signalen — **ohne** Budget-vs-Ist, **ohne** Szenarien, **ohne** globale BI- oder Treasury-Plattform.

---

## 2. Kontext und Problemstellung

### 2.1 Kurzfassung

- Operative Finance-Kerne und der **Steering-/Management-Layer-Basic-Kern** (Executive-Dashboard auf `central-steering`) sind aufgebaut und **formell geschlossen** ([`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md), [`FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`](./FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md)).
- Es fehlt eine **klar definierte Zukunftssicht** jenseits von Beständen, offenen Posten und historischen Bewegungen: **verdichtete erwartete Ein- und Auszahlungen** — ohne dass daraus sofort eine generische Finanzplanung, Budgetierung, Treasury- oder BI-Plattform wird.

### 2.2 Warum jetzt

- Nach Abschluss des Executive-Dashboards ist ein **Forecast der logisch nächste Mehrwertschritt** — **als eigener**, eng definierter Block, **nicht** als Wiedereröffnung von FSML.
- Operative Datenquellen zu **offenen Forderungen**, **AP/Payables** und **Payment Runs** sind im Repo vorhanden und teils bereits in **Expected-Nuance**-Kontrakten beschrieben.
- Die Management-Ebene kann später von einem **klar abgegrenzten** Forecast profitieren, **ohne** Forecast in den abgeschlossenen FSML-Kern hineinzuziehen.

---

## 3. Alignment-Fragen (Beantwortung)

| Frage | Entscheidung (FFEC0) |
|-------|----------------------|
| Welche Forecast-Richtung ist repo-nah und belastbar genug für einen ersten Major-Block? | **Option A** (siehe §5): erwartete Zahlungsströme aus **offenen Forderungen**, **offenen Verbindlichkeiten** und **termin-/statusnahen** operativen Signalen — **kein** Szenario-Forecast. |
| Welche Datenquellen dürfen als Grundlage gelten, welche noch nicht? | Siehe §7 — mit Verweis auf Foundation, Loader und Doku; **keine** behaupteten Quellen ohne Repo-Beleg. |
| Was ist Basic/Core vs. Plus/später? | §8.1 / §8.2 |
| Harte Grenze zu Finanzplanung/Budgetierung? | **Ja:** Erwartete Zahlungsströme ≠ Planwerte; keine Budget-vs-Ist-Logik in Phase 1. |
| Nur erwartete Cash-Flows oder Wahrscheinlichkeit/Szenarien/Risikoklassen? | **Nur** erwartete Ströme im Sinne der **Foundation-Nuancen** (`expected_candidate` / `expected_limited`); **keine** Wahrscheinlichkeitsmodelle, **keine** Szenarien in Phase 1. |
| Wie eng an bestehende Finance-Flächen ohne zweite Management-Welt? | **Deep-Links** und **gemeinsame Query-/Foundation-Schicht**; **keine** Duplikation operativer Logik; **kein** Eingriff in den geschlossenen FSML-Kern. |

---

## 4. Bewertete Richtungen (Optionen A / B / C)

### 4.1 Option A — Expected Cash Flows aus offenen Forderungen und offenen Verbindlichkeiten

**Beschreibung:** Schlanker Forecast auf Basis bestehender **offener Forderungen**, **offener Payables/AP-Signale** und termin-/statusnaher operativer Finanzdaten. Fokus auf **erwartete Ein- und Auszahlungen**, nicht auf Planung oder Szenarien.

| Stärken | Risiken |
|---------|---------|
| Stark repo-nah | Qualität hängt an belastbaren Fälligkeits-/Statussignalen |
| Anschluss an Receivables/Open Items und AP | Keine falsche Genauigkeit suggerieren |
| Gut abgrenzbar von Budget/Planung | Nicht alle zukünftigen Ströme sind gleich belastbar abbildbar |

### 4.2 Option B — Forecast als erweiterter Steering-Unterbereich

**Beschreibung:** Forecast als **direkt integrierter** Teil der Executive-/Steering-Fläche ohne eigenen abgegrenzten Forecast-Kern.

| Stärken | Risiken |
|---------|---------|
| Weniger neue Informationsarchitektur | Scope-Vermischung mit Steering |
| Management-Sicht zentral | Gefahr, FSML **nachträglich** zu öffnen |
| | Unklare Grenze Zustand vs. Zukunftsschätzung |

### 4.3 Option C — Forecast als erweiterte Planungs-/Szenarien-Ebene

**Beschreibung:** Größerer Forecast mit Annahmen, Wahrscheinlichkeiten, Planwerten, Szenarien, Budget-/Treasury-Nähe.

| Stärken | Risiken |
|---------|---------|
| Langfristig fachlich mächtig | **Zu breit** für den nächsten sinnvollen Block |
| | Hohes Architektur- und Modellierungsrisiko |
| | Nicht repo-nah genug für einen schmalen Major-Block |

---

## 5. Bevorzugte Richtung

**Bevorzugte Option:** **A**

**Begründung:**

1. Option A ist der **belastbarste** nächste Major-Block, weil sie auf **vorhandenen** operativen Finance-Kernen aufsetzt.  
2. Sie liefert echten Mehrwert **über** Gegenwart/Vergangenheit hinaus, **ohne** sofort in Budgetierung, Szenarien oder Treasury abzudriften.  
3. Sie ist **klar** von FSML, Governance und BI abgrenzbar.  
4. Option B würde den **gerade abgeschlossenen** Steering-Block unnötig **wieder öffnen**.  
5. Option C ist eher ein **späterer** Ausbaupfad und für den nächsten Block **zu groß**.

---

## 6. Verhältnis zu Steering, Governance und strategischer Priorisierung

| Bezug | Festlegung |
|-------|------------|
| **Steering / Executive Dashboard (FSML)** | **Abgeschlossener** Basic-Kern ([`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md)). Forecast **erweitert** FSML **nicht** implizit; Verknüpfung nur über **Links**, **gemeinsame Filter-GET-Form** wo bereits definiert, **gemeinsame Foundation-Lesart**. |
| **Governance / Auditability** | **Eigener** Strang (z. B. Vendor Payment Runs); Forecast **ersetzt** keine Freigaben, **keine** Auditability-Fortsetzung — siehe [`FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md`](./FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md) bzw. Governance-Dokus. |
| **`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`** | Beschreibt die **strategische Reihenfolge** großer Blöcke (z. B. Trend/Outflow-Vertiefung). **FFEC0 ersetzt diese Priorisierung nicht.** Ein **separates** Phase-1-Implementierungs-JSON für den Forecast-Kern wird **nach** diesem Alignment möglich; die **Reihenfolge** der Umsetzung bleibt Produkt-/Audit-Entscheid. |

---

## 7. Repo-nahe Quelleneinschätzung

Die folgende Bewertung stützt sich **nur** auf nachweisbare Artefakte im Repo. Wo Daten **fachlich noch nicht stabil genug** sind, wird das **offen** benannt — **keine** erfundenen Quellen.

### 7.1 Bereits vorhandene Foundation und UI (maßgeblich)

| Artefakt | Rolle |
|----------|--------|
| `src/lib/finance/finance-expected-forecast-foundation.ts` | Kontrakte `ExpectedMetricContractId`, Stufen `expected_candidate` / `expected_limited` / `forecast_not_supported`; **explizit:** echter Forecast / Szenario / Budget-vs-Ist im Finance-Kern **nicht** vorgesehen (`isForecastProperInProductScope` → `false`). |
| `src/lib/finance/finance-expected-cash-flows-loader.ts` | Komponiert Open Items, AP-Liabilities-Steering, `listAccountsPayableItems`, Zahlungsperioden-Totals u. a.; liefert Foundation-konforme Metriken inkl. Referenz **observed** (kein Forward-Forecast). |
| `src/lib/finance/finance-expected-cash-flows-query.ts` | GET-Schema konsistent mit Central Steering (teilbare Links). |
| [`FINANCE_EXPECTED_CASH_FLOWS_UI.md`](./FINANCE_EXPECTED_CASH_FLOWS_UI.md) | Route `/dashboard/finance/expected-cash-flows`: read-only, **kein** Forecast-Engine-UI; nur `expected_candidate` / `expected_limited` aus Foundation. |

**Lesart für FFEC Phase 1:** Ein erster **Forecast-/Expected-Kern** baut **auf dieser Foundation** auf — erweitert **höchstens** Verdichtung, Buckets, Transparenz und Deep-Links — **ohne** die Foundation-Verträge zu „echtem Forecast“ umzudeuten.

### 7.2 Erwartete Inflows (repo-nah)

| Quelle / Signal | Bewertung |
|-----------------|-----------|
| Open Items / AR-Snapshot, Fälligkeitsfenster (`expected_ar_due_window_open_amounts`) | **Eignung:** `expected_candidate`, Readiness in Foundation: **`nur_mit_hinweisen`** — u. a. `open_items_due_slice_not_cash_forecast`, Teilzahlungen, keine garantierten Zahlungstermine. |
| `src/lib/finance/open-items-service.ts` | Operative Basis für offene Posten; Doku-Spiegel [`DUNNING_RECEIVABLES_MAPPING.md`](./DUNNING_RECEIVABLES_MAPPING.md) (getrennte Statuswelten Receivables/Dunning). |
| `computeArSnapshotFromItems` / Ableitungen im Expected-Loader | Bereits angebunden; **keine** neue Wahrheit erfinden. |

**Offen / Grenze:** Posten **ohne** belastbare Fälligkeit bleiben **disclaimer-pflichtig** (Foundation: `requiresNoDueDateDisclaimer`).

### 7.3 Erwartete Outflows (repo-nah)

| Quelle / Signal | Bewertung |
|-----------------|-----------|
| AP offene Beträge, Fälligkeitsfenster (`expected_ap_due_window_open_amounts`) | **Eignung:** `expected_candidate`, **`nur_mit_hinweisen`** — `ap_open_slice_not_bank_payment_forecast`, Multi-Currency. |
| `public.finance_accounts_payable` über bestehende Services | Siehe [`AP_LIABILITIES_STEERING_PHASE_1.md`](./AP_LIABILITIES_STEERING_PHASE_1.md) — Bestand vs. Prozess strikt getrennt. |
| Geplanter Outflow aus `vendor_payment_run_items` (`expected_planned_outflow_process_window`) | **Eignung:** `expected_limited` — Anker **created_at** / Prozessfenster, **nicht** Bankfälligkeitskalender (`reasonCode` in Foundation). |

### 7.4 Nicht als „Forecast“ im Produkt (Referenz nur)

| Kontrakt | Foundation-Tier | Hinweis |
|----------|-------------------|---------|
| `observed_cash_in_reference`, `observed_executed_outflow_reference` | `forecast_not_supported` | **Ist-/Referenzbewegung**, **kein** forward-looking Forecast — in UI nur als Kontext, nicht als Zukunftswahrheit. |

### 7.5 Audit-Checkliste (aus JSON, beantwortet)

- **Receivables:** Siehe §7.2; belastbar **nur** als **Expected-Nuance** mit Hinweisen.  
- **Payables / Runs:** Siehe §7.3; Run-Welt **prozessnah**, nicht vollständige Bank-Treasury-Abbildung.  
- **Status-/Due-/Execution-Signale:** Reichen für einen **ersten** Kern **nur** in Kombination mit Foundation-Disclaimern — **keine** Präzisions-Illusion.  
- **Services/Mapper/Docs:** In §7.1–7.4 referenziert.  
- **Zentrale Andockpunkte:** `finance-expected-forecast-foundation.ts`, Expected-Cash-Flows-Loader/Query, bestehende Steering-Query-Kompatibilität wo dokumentiert.

### 7.6 Bereiche, die verführerisch, aber fachlich noch unscharf sind

- **Vollständige** Abbildung **aller** zukünftigen Bankein-/ausgänge (nicht nur Rechnungs-/Lauf-Pfade).  
- **Automatische** Risikoklassen oder **Wahrscheinlichkeiten** ohne eigenes Datenmodell — **nicht** Phase 1.  
- **Dunning** als Forecast-Treiber — getrennte Welten ([`DUNNING_RECEIVABLES_MAPPING.md`](./DUNNING_RECEIVABLES_MAPPING.md)); höchstens **indirekter** Kontext, keine Vermischung ohne separates JSON.

---

## 8. Phase-1-Scope-Vertrag (nach FFEC0; für späteres Implementierungs-JSON)

### 8.1 Basic / Core (In Scope)

- Ein **erster Forecast-Kern** für **erwartete** Ein- und Auszahlungen im Sinne der **Foundation** (`expected_candidate` / `expected_limited`), **nicht** „Forecast proper“.  
- **Nur** repo-nahe Zahlungsströme aus **bereits** genutzten Finance-Datenquellen (siehe §7).  
- **Zeitliche Verdichtung** über einfache, nachvollziehbare Buckets oder Intervalle — **ohne** Szenario-Engine.  
- **Klare Trennung** erwarteter Inflows vs. Outflows; **kein** Cross-Domain-Netto als „Wahrheit“.  
- **Explizite Kennzeichnung:** erwartete Zahlungsströme / Expected-Nuance — **nicht** Budget-/Planwerte.  
- **Deep-Links** in bestehende operative Flächen; **keine** Duplikation operativer Logik.

### 8.2 Plus / später

- Komplexere Wahrscheinlichkeitsmodelle  
- Manuelle Annahmen oder Forecast-Overrides  
- Szenarien (best / worst / expected case)  
- Budget-vs-Ist-Verknüpfungen  
- Treasury-/Liquiditätsplanung im erweiterten Sinn  
- Multi-Entity-/Multi-Company-Forecast-Erweiterungen (falls fachlich relevant)  
- Gespeicherte Forecast-Sichten oder stark erweiterte Analyseoptionen  

### 8.3 Explizit out of scope (Phase 1)

- Budget-vs-Ist  
- Planwerte / Jahresplanung / Finanzplanung als Produktkern  
- Globale BI-/Analytics-Plattform  
- Governance-/Approval-/Auditability-**Fortsetzung** als Teil dieses Bundles  
- Zweite Executive- oder Steering-**Hauptarchitektur**  
- Generische Treasury-Suite  
- Freie Szenario-Engine  

---

## 9. Nicht-Ziele und Stoppunkte

1. **Kein** Forecast darf so wirken, als sei er eine **exakte** Zukunftswahrheit.  
2. **Keine** stille Vermischung mit Budget, Szenarien oder Planungslogik.  
3. **Kein** neuer Mega-Hub, der Steering, Reporting, Treasury und Forecast **gleichzeitig** sein will.  
4. **Keine** Duplikation operativer Kernbereiche.  
5. **Keine** implizite Wiedereröffnung des abgeschlossenen **Steering-/Management-Layers** als offener Scope.  

**Stoppunkt:** Sobald ein Implementierungs-JSON **Forecast proper**, **Szenarien** oder **Budget** als Phase-1-Kern vorsieht — **zurück** ins Alignment; das liegt **außerhalb** FFEC0.

---

## 10. Verifikation (Doku-/Alignment-Schritt)

| Prüfung | Erwartung |
|---------|------------|
| `npm run lint` | grün (siehe optionaler Scope-Contract unter `src/lib/finance`) |
| `npm run build` | grün |

---

## 11. Nächster Schritt

Nach diesem Alignment folgt als nächster Schritt ein **separates, eng geschnittenes Phase-1-Implementierungs-JSON** für den Forecast-/Expected-Cash-Flows-Kern — **nicht** in derselben Session wie FFEC0 und **ohne** die hier festgelegten Grenzen zu überschreiten.

**Umsetzung (Ist-Stand):** [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md) (FFEC1) — read-only Expected-Cash-Flows-Kern auf der Route `expected-cash-flows`.

**Abschluss (Ist-Stand):** [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md) (FFEC2) — Polish, Boundary-Lock, formale Closure desselben Kerns; **keine** neue Forecast-Funktionalität.

---

## 12. Quellen (Repo & Doku)

- [`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md)  
- [`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md)  
- [`AP_LIABILITIES_STEERING_PHASE_1.md`](./AP_LIABILITIES_STEERING_PHASE_1.md)  
- [`DUNNING_RECEIVABLES_MAPPING.md`](./DUNNING_RECEIVABLES_MAPPING.md)  
- [`FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`](./FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md)  
- [`FINANCE_EXPECTED_CASH_FLOWS_UI.md`](./FINANCE_EXPECTED_CASH_FLOWS_UI.md)  
- `src/lib/finance/finance-expected-forecast-foundation.ts`  
- `src/lib/finance/finance-expected-cash-flows-loader.ts`  
- `src/lib/finance/finance-expected-cash-flows-query.ts`  
- Optional: `src/lib/finance/finance-forecast-expected-cashflows-phase0-scope-contract.ts` (Compile-Time-IDs, siehe Datei)  
- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md) (FFEC1 — produktiver Kern)  
- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md) (FFEC2 — formaler Abschluss / Boundary-Lock)  
