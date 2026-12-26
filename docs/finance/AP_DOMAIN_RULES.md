# AP-Domäne – Abgrenzungsregeln (technisch)

**Version:** 2026-03-28 (Querverweis Vendor Payment Governance — Closure)

## Kanonische Bestandsquelle

- **`public.finance_accounts_payable`** ist die **einzige** kanonische Quelle für **Lieferanten-Verbindlichkeiten** (Bestand).
- Lese-/Aggregationslogik: `src/lib/finance/accounts-payable-service.ts`.

## Bewegungs- und Prozesslogik (nicht ersetzend)

| Modul | Rolle | Regel |
|-------|--------|--------|
| **Vendor Payment Runs** | Sammelzahlung, Export, Freigaben | Kein Ersatz für `remaining_minor` auf AP; höchstens später **Zuordnung** von Zahlungen zu AP-Positionen. |
| **Expense Receipts** | Interne Ausgabenbelege | **Kein** automatischer AP-Bestand; optionales `vendor_id` unterstützt Filter, **ohne** Gleichsetzung mit Verbindlichkeit. |
| **Payment Confirmations** | Zahlungsnachweis (aktuell Kundenkontext) | **Nicht** als AP-Grundmodell verwenden. |

## AR vs. AP

- **Receivables / Open Items:** `open-items-service.ts`, `public.finance_invoices` + Kunden.
- **Accounts Payable:** `accounts-payable-service.ts`, `public.finance_accounts_payable` + `finance.vendors`.

Keine gemeinsame „Open Items“-Tabelle; gemeinsame Namensgebung in der UI trennen (Forderungen vs. Verbindlichkeiten).

## Run-KPI vs. Bestands-KPI

Reporting-Kennzahlen zu **Runs** (Status, Export, Aging des Laufs) dürfen **nicht** als „offene Verbindlichkeiten gesamt“ bezeichnet werden.

## KPI-Definitionsschicht

- Kennzahlen, Quellenmatrix, Drilldowns: `AP_KPI_DEFINITIONS.md`, `AP_OUTFLOW_DEFINITION.md`
- Code: `ap-kpi-definitions.ts`, `ap-kpi-service.ts`, `ap-outflow-rules.ts`

## Steering Phase 1 (UI)

- Oberfläche: `AP_LIABILITIES_STEERING_PHASE_1.md`, Route `/dashboard/finance/ap-liabilities-steering`

## Operations-Worklist (UI)

- Route `/dashboard/finance/finance-core-accounts-payable`: Bearbeitungs-/Listenfläche für den **Bestand** in `finance_accounts_payable` (inkl. optional `export.csv`). Keine Übernahme von Run-, Spesen- oder Steering-Gesamtlogik; Querverweise in der UI grenzen Module explizit ab.

## Lieferantenstamm (UI)

- Route `/dashboard/finance/finance-core-vendors`: Stammdaten `finance.vendors`; Zugriff über dieselbe Finance-Kern-Permission wie andere Finance-Core-Listen (`finance.read` / `finance.write` / `finance.manage` via `requireFinanceRead`). Querverweise zur AP-Worklist (Filter `vendorId`) und zu Zahlungsläufen in der UI.

## Lieferanten „Neu“ (UI)

- Route `/dashboard/finance/finance-core-vendors/new`: aktuell **kein** vollständiges Erfassungsformular — Platzhalter mit klarer Einordnung. **Keine** Migration oder neue Stammdaten-API aus diesem Zustand ableiten.

## Vendor Payment Run vs. AP (UI)

- Ein **Zahlungslauf** ist **Prozess** (`vendor_payment_run_items`); die **AP-Worklist** zeigt **Bestand** (`finance_accounts_payable`). Eine **automatische** zeilenweise Bridge „Laufposition → konkrete AP-Zeile“ ist im Produkt **nicht** vorgesehen; Navigation verweist bewusst auf die **gesamte** AP-Liste bzw. Filter, nicht auf eine erfundene Deep-Link-Zuordnung.

## Operations-Worklist – Stichtag `asOf`

- GET-Parameter `asOf` (`YYYY-MM-DD`) steuert dieselbe Auswertungslogik wie `accounts-payable-service` (Fälligkeit/Aging relativ zum Stichtag). Leer = Default „heute“ (UTC-Datum) im Service. Die UI kann das Feld explizit setzen, **ohne** neue KPI-Semantik.

## Follow-up-/Workflow-Block (Phase 0)

Operativer **Follow-up-/Workflow**-Scope für eine spätere erste Stufe ist **von** CRM-/Task-/Ticketing-Semantik und **von** AR-Receivables-Saved-Views **getrennt** zu betrachten; AP-Andockung nur nach explizitem Scope — siehe `FINANCE_FOLLOWUP_WORKFLOW_PHASE0_ALIGNMENT.md` und No-Gos dort §4.

**Hinweis Phase-1-Bundle:** AP-Parity zu Receivables-Saved-Views wurde **nicht** umgesetzt (`FINANCE_FOLLOWUP_WORKFLOW_PHASE1_BUNDLE.md` §3) — keine globale Queue, keine erzwungene Vereinheitlichung von AR und AP.

## Compliance / Governance / Auditability (Phase 0)

Scope für einen späteren großen Block **Compliance / Governance / Auditability Operations** — **kein** globaler GRC-/Approval-Hub; repo-naher Kern v. a. Vendor-Payment-Runs-Governance — siehe `FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md`.

**Phase-1-Umsetzung (Vendor Payment Controls):** Technischer Vertrag, Execution-Guards, UI — `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md`.

**Traceability (Phase A, nur Runs):** Explainability-Snapshot für Freigaben/Execution-Bereitschaft am Zahlungslauf — abgeleitet aus Run/Export/Approvals, siehe VPGA-01 in derselben Phase-1-Doku; **kein** Ersatz für AP-Bestand oder globale Audit-Tabelle.

### Grenzen — Governance-Strang (Vendor Payment Runs, abschließend)

Der **implementierte** Vendor-Payment-Governance-Strang (Modell B: Freigaben/Release/Export/SEPA-Guard/Auditability) ist für seinen **engen Scope** **abgeschlossen** (`FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md`, Abschnitt VPGC). **Bewusst nicht** Teil dieses Strangs und **kein** ausstehender „nächster Schritt“ daraus:

- **Globale** Approval-Fläche, **SoD-Gesamtrahmen**, **Governance-/Compliance-Hub** als neues Querschnittsprodukt.
- **Receivables / Dunning / Collections**-Governance; **KPI-/Trend-/Forecast-/Management-Vermischung** unter Governance-Vorwand.
- **Neue Migration** oder zweite persistierte „Compliance-Wahrheit“ neben den bestehenden Lauf-/Export-/Approval-Fakten.

Nächste **große** Finance-Priorisierung: `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md` — **nicht** ein breiter offener Governance-Block aus diesem Strang.
