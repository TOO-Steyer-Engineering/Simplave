# Cash-In vs. Cash-Out — Phase-2-Readiness-Audit (repo-basiert)

**Version:** 2026-03-26  
**Modus:** Nur Bestandsaufnahme — **keine Implementierung**, keine Migrationen (vgl. `finance_cash_in_vs_cash_out_phase_2_audit.json`).  
**Projekt:** Easy_ERP

---

## 1. Executive Summary

**Ist „Cash-In vs. Cash-Out Phase 2“ (echter Vergleichs- oder Trendblock mit belastbarer Symmetrie) derzeit startklar?**

**Antwort: Nein — nicht als vollständig symmetrische, banknahe Cash-Gegenüberstellung.**  
**Teil-Readiness: Ja** für einen **explizit asymmetrisch beschrifteten** Block, der die **vorhandenen** Bewegungsmetriken nebeneinander zeigt: **Cash-In** über `public.finance_payments` (`paid_at`, Status) wie in `finance-steering.ts`; **Cash-Out ausgeführt / geplant** über `public.vendor_payment_run_items` wie in `ap-liabilities-steering-service.ts`; **Ausgaben** über `finance.expense_receipts` (`expense_date`).

**Kernlücken (repo-belegt):**

- **Cash-Out** ist für „ausgeführt“ und „geplant“ im Steering **an Läufe gebunden**; Zahlungen **ohne** Lauf fehlen in diesem KPI-Pfad (vgl. `docs/finance/AP_OUTFLOW_DEFINITION.md`, Abschnitt 5–6).
- **Geplanter Outflow** (`loadPlannedOutflow`) nutzt seit der Foundation **`processFrom`/`processTo`** auf **`vendor_payment_run_items.created_at`** (asymmetrisch zu `executed_at` beim ausgeführten Outflow — siehe `CASH_FLOW_FOUNDATION.md`).
- **Payment Confirmations** sind im Outflow-Dokument dem **Kunden-/Rechnungskontext** zugeordnet, **nicht** Lieferanten-Cash-Out (`AP_OUTFLOW_DEFINITION.md`, Tabelle Abschnitt 2).
- **Symmetrie** zwischen Ein- und Ausgang ist **fachlich nicht behauptbar**, solange die Quellen unterschiedliche Vollständigkeit und Zeitlogik haben (`CENTRAL_STEERING_AR_VS_AP_PHASE_1_AUDIT.md`, `CENTRAL_STEERING_PHASE_1.md`).

**Empfehlung für den nächsten Block:** Vor einem Implementierungs-JSON entweder ein **Foundation-/Lücken-JSON** (Harmonisierung Zeitfenster, ggf. erweiterte Bank-/Outflow-Erfassung, Definition „Vergleichszeitraum“) **oder** ein strikt **asymmetrisch** benanntes Phase-2-UI-JSON ohne Netto-Cash-KPI.

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (mit Repo-Beleg) |
|-------|------------------------------|
| Kanonische/teilkanonische Quellen Cash-In / Cash-Out? | **Cash-In ausgeführt:** `public.finance_payments` mit `paid_at`, Filter Status — `src/lib/finance/finance-steering.ts` (Zeilen 217–225). **Cash-Out geplant/ausgeführt:** `public.vendor_payment_run_items` — `ap-liabilities-steering-service.ts` (`loadPlannedOutflow`, `loadExecutedOutflow`). **Ausgaben:** `finance.expense_receipts` — `loadExpensesRecorded` (Zeilen 120–148). **AP-Bestand:** `finance_accounts_payable` über `accounts-payable-service` (Steering-Stock). |
| Vollständigkeit Cash-In vs. Cash-Out? | **Cash-In:** belastbar für **Zahlungseingänge mit `paid_at`** und Rechnungsbezug im Steering-Pfad; nicht automatisch „alle Bankeingänge“. **Cash-Out:** **teilweise** — nur Lauf-Ausführung/-Planung; Lücke außerhalb Läufe explizit in `AP_OUTFLOW_DEFINITION.md`. |
| Cash-Out modelliert vs. indirekt? | **Klar modelliert:** Run-Items + Status/ Zeitstempel `executed_at`. **Fehlend im gleichen KPI-Pfad:** generische Lieferanten-Bankzahlungen ohne Run. |
| Trennlinie planned / executed / expenses / AP? | `AP_OUTFLOW_DEFINITION.md` Abschnitte 4–6; KPI-Katalog `ap-kpi-definitions.ts` (Quell-Typen, Verbotsregeln für Stock-KPIs). |
| Zeitanker für Vergleich/Trend? | `paid_at` (Cash-In), `executed_at` (Cash-Out ausgeführt), `expense_date` (Spesen), Fälligkeit/AP über `evaluationDate`/`due_date` — Details Abschnitt 6. |
| KPI Phase 2 sinnvoll? | Siehe Abschnitt 8 — einige **period**-Kennzahlen **teilweise**; „simple inflow vs outflow“ nur mit **Warnhinweis** und ggf. Anpassung `planned`-Zeitlogik. |
| Drilldown-Ziele? | `src/lib/routes.ts` — u. a. `payments`, `vendorPaymentRuns`, `vendorPaymentReporting`, `expenseReceipts`, `centralSteering` (Abschnitt 9). |
| Must-have-Vorarbeiten? | Abschnitt 11 — u. a. Definition gemeinsamer Perioden, Klärung `planned_outflow` vs. Zeitraum, keine Vermischung mit Payment Confirmations. |

---

## 3. Repo-basierte Ist-Landkarte

| Bereich | Artefakte | Rolle |
|---------|-----------|--------|
| Cash-In Bewegung | `finance-steering.ts`, `finance-overview-aggregates.ts` | Aggregation, Zeiträume, optional Kunde über Rechnungen |
| Cash-Out Prozess | `ap-liabilities-steering-service.ts`, `vendor-payment-run-service` (s. `finance-overview-aggregates` Kommentar) | Geplant/ausgeführt, Spesen |
| Outflow-Regeln | `docs/finance/AP_OUTFLOW_DEFINITION.md`, `ap-outflow-rules.ts`, `ap-kpi-definitions.ts` | Begriffe, erlaubte Quellen |
| Zentrale Übersicht | `central-steering/page.tsx`, `finance-central-steering-service.ts` | Komposition ohne Netto-KPI |
| UI-Routen | `routes.ts` → `finance.payments`, `vendorPaymentRuns`, … | Drilldowns |

---

## 4. Quelleninventar Cash-In / Cash-Out (ccio_01)

| Artefakt | Rolle | Klasse (JSON) | Reifegrad | Repo-Beleg |
|----------|-------|----------------|-----------|------------|
| `public.finance_payments` | Zahlungseingang (AR-Kontext), Bewegung nach `paid_at` | **cash_in_executed** | Hoch für gebuchte Zahlungen mit Datum | `finance-steering.ts` |
| `public.vendor_payment_run_items` pending/submitted | Geplanter Lieferantenzahlungsausgang im Lauf | **cash_out_planned** | Mittel — `procFrom`/`procTo` auf **`created_at`** (Zeile), nicht Ausführung | `ap-liabilities-steering-service.ts` `loadPlannedOutflow` |
| `public.vendor_payment_run_items` executed + `executed_at` | Ausgeführter Ausgang im Lauf | **cash_out_executed** | Hoch **innerhalb** Läufe | `loadExecutedOutflow` |
| `finance.expense_receipts` | Erfasste Ausgaben / Belegnachweis | **expense_recorded** | Hoch für Beleg-Datum | `loadExpensesRecorded` |
| `payment_confirmations` / UI „Payment Confirmations“ | Kunden-/Nachweiskontext | **payment_proof_only** (für AP-Vendor-Outflow) | Nicht als Cash-Out-Ersatz | `AP_OUTFLOW_DEFINITION.md` Zeile 27–29 |
| `public.finance_accounts_payable` | Offene Verbindlichkeiten | **stock_only** | Hoch für Bestand, nicht Bewegungs-Cash | AP-Services, Steering Stock |
| Doku `AP_KPI_DEFINITIONS.md`, `AP_LIABILITIES_STEERING_PHASE_1.md` | Definition / Grenzen | Meta | Stabil | `docs/finance/` |

---

## 5. Vollständigkeitsbewertung (ccio_02)

| Säule | Einschätzung | Begründung (Repo) |
|-------|--------------|-------------------|
| **Cash-In** | **Relativ vollständig** für den **definierten Pfad** (Rechnungszahlungen, `paid_at`, Statusfilter) | `loadPaymentsInDateRange` in `finance-steering.ts`; keine Aussage über alle kontoführenden Bankbewegungen ohne Rechnungsbezug. |
| **Cash-Out** | **Unvollständig** gegenüber „alle ausgehenden Bankzahlungen“ | `AP_OUTFLOW_DEFINITION.md`: Lücke außerhalb Läufe; nur `vendor_payment_run_items` für executed/planned KPIs. |
| **Gegenüberstellung** | **Asymmetrisch** | Einlaufseite über Rechnungs-Payments; Auslaufseite über Läufe — unterschiedliche Prozess-Realität. |
| **Expense vs. Cash-Out** | Risiko der **Verwechslung** ohne Labels | `AP_OUTFLOW_DEFINITION.md` Abschnitt 6–7; Spesen sind **nicht** automatisch Bank-Cash-Out. |
| **Payment Confirmations** | **Nicht** als Cash-Out-Proxy für Lieferanten | Explizit in Outflow-Doku; KPI-Katalog trennt Quellen (`ap-kpi-definitions.ts`). |

---

## 6. Zeitanker- und Statusmatrix (ccio_03)

| Kennzahl / Bewegung | Quelle | Zeitanker | Status / Voraussetzung | Eignung Trend/Vergleich |
|---------------------|--------|-----------|-------------------------|-------------------------|
| Cash-In (Steering) | `finance_payments` | **`paid_at`** (UTC-Range im Code) | `status` filterbar (z. B. succeeded) | **Gut** — konsistente Bewegungsachse pro Zeitraum |
| Cash-Out ausgeführt | `vendor_payment_run_items` | **`executed_at`** | `execution_status === 'executed'` | **Gut innerhalb Run-Modell** |
| Geplanter Outflow | `vendor_payment_run_items` | **`created_at`** im Prozessfenster (`processFrom`/`processTo`, UTC) | pending/submitted | **Periodenbezogen**, aber **nicht** „fälliger Zahlungstermin“ — Semantik ≠ ausgeführt (`executed_at`); vgl. `CASH_FLOW_FOUNDATION.md` |
| Ausgaben erfasst | `expense_receipts` | **`expense_date`** | status ≠ void | **Gut** für Beleg-Trends, **nicht** gleich Bank-Cash |
| AP-Bestand | `finance_accounts_payable` | **`evaluationDate` / `due_date`** (vgl. AP-Service) | offene/partially paid | **Stock** — nicht identisch mit Cash-Strömen |
| Run-Gesamtstatus | `vendor_payment_runs` | Prozessfelder (aggregiert) | laut Doku kein Ersatz für AP-Bestand | Nur ergänzend, nicht als alleiniger Cash-Out-Zeitanker |

**Fazit Matrix:** `planned_outflow` ist jetzt **zeitraumgebunden** über **`created_at`**, bleibt aber **fachlich anders** als „Zahlung im Fenster“ (dafür `executed_at` / Cash-In `paid_at`). Ob **gewünschtes Zahlungsdatum** oder anderes Feld später nötig ist, bleibt Produktentscheid — siehe `CASH_FLOW_FOUNDATION.md`.

---

## 7. Begriffs- und Trennmatrix (ccio_04)

| Begriff | Fachliche Rolle | Quelle | Risiko bei Vermischung in einer Vergleichsansicht |
|---------|-----------------|--------|-----------------------------------------------------|
| cash_in (executed) | Zahlungseingang zu Rechnung | `finance_payments` | Mit „alle Eingänge“ oder Umsatz verwechseln |
| cash_out_executed | Lauf-Ausführung | `vendor_payment_run_items` | Mit Bankkonti-Saldo oder allen Ausgängen gleichsetzen |
| planned_outflow | Noch nicht ausgeführte Laufpositionen | Run-Items pending/submitted | Mit AP-Bestand oder „fällige AP“ verwechseln |
| expenses_recorded | Beleg/Kosten | `expense_receipts` | Als Cash-Out oder als AP ersetzen |
| AP stock | Verbindlichkeit | `finance_accounts_payable` | Als geplanten Cash-Out lesen |
| payment_confirmation | Nachweis (Kundenkontext laut Doku) | eigene Domäne | Als Lieferanten-Cash-Out nutzen |

---

## 8. KPI-Readiness Phase 2 (ccio_05)

| KPI | Quelle (heute) | Bewertung | Notwendige Vorarbeit |
|-----|----------------|-----------|------------------------|
| **cash_in_executed_period** | `finance_payments` / `getPaymentPeriodTotals` | **Heute machbar** | Einheitliche Währung/Minor bei Multi-Currency prüfen |
| **cash_out_executed_period** | `vendor_payment_run_items` + `executed_at` | **Heute machbar** (Run-Scope) | Label „nur Läufe“ |
| **planned_outflow_period** | `loadPlannedOutflow` | **Machbar im Run-Scope** (Fenster auf `created_at`) | Label: **nicht** Ausführungszeit; alternative Zeitachse (z. B. Zahlungsziel) nur nach fachlicher Definition |
| **expenses_recorded_period** | `expense_receipts` | **Heute machbar** | Klar von Cash-Out trennen |
| **cash_coverage_gap** | — | **Noch nicht sinnvoll** ohne Definition „erwarteter“ Gesamt-Cash-Out | Datenmodell für Nicht-Lauf-Zahlungen oder externes Bankabgleich-Konzept |
| **simple inflow_vs_outflow comparison** | Kombination | **Nur teilweise sinnvoll** | Symmetrie nicht behaupten; gemeinsame Periodenlogik für planned klären |

---

## 9. Operative Drilldown-Ziele (ccio_06)

| Modul / Thema | Zielroute (`Routes.finance.*`) | Eignung | Lücke |
|---------------|--------------------------------|---------|-------|
| Cash-In Liste | `payments` | Hoch | Filter `date_from`/`date_to` vorhanden (`payments/page.tsx` nutzt `paid_at`) |
| Cash-Out / Läufe | `vendorPaymentRuns`, `vendorPaymentReporting` | Hoch für Prozess | Kein Drill auf „Zahlung ohne Lauf“ |
| Zentrale Steuerung | `centralSteering` | Hoch als Einstieg | Kein dedizierter Phase-2-Vergleich |
| Ausgabenbelege | `expenseReceipts` | Hoch | Kein automatischer Bankbezug |
| AP-Listen | `accountsPayable`, KPI-URLs über `ap-kpi-service` | Hoch Bestand | Nicht gleich Cash-Strömung |
| Payment Confirmations | `paymentConfirmations` | Kontext | Nicht als Outflow-Drill für Vendor-Cash |

---

## 10. Basic vs. Plus — Scope-Empfehlung (ccio_07)

### Basic / Muss (wenn Phase 2 startet)

- **Gleiches Zeitfenster** für: Cash-In (`paid_at`), Cash-Out executed (`executed_at`), Expenses (`expense_date`) — mit **sichtbaren Labels**.
- **Kein** „Netto-Cash“-KPI ohne Methodenfußnote.
- **Drilldowns** nur auf bestehende Routen.

### Später optional

- Alternative **planned_outflow**-Zeitachse (z. B. Zahlungsziel statt `created_at`), falls fachlich gewünscht — Foundation liefert bereits ein einheitliches Fenster.
- Erweiterte **Bankabgleich**- oder Nicht-Lauf-Outflow-Erfassung (nur nach Datenmodell).

### Plus / nicht Kern

- Forecast, Saved Views, Multi-Entity-Konsolidierung, automatische „Lücken-Schließung“ ohne neue Quellen.

---

## 11. Priorisierte Lücken (ccio_08)

| Priorität | Vorarbeit | Kurzbegründung |
|-----------|-----------|----------------|
| **Must-have** | Fachliche Definition **„Cash-Out Phase 2“**: nur Läufe vs. Zielbild inkl. Nicht-Lauf-Zahlungen | Ohne Definition keine belastbare Vollständigkeit |
| **Erfüllt (Foundation)** | Prozessfenster für **geplant** (`created_at`) und **ausgeführt** (`executed_at`) | Fairer **Roh**-Vergleich im gleichen URL-Fenster möglich; fachliche Lesart der „Plan“-Achse bleibt zu kommunizieren |
| **Wichtig** | UI-/KPI-Texte: **keine** Gleichsetzung Expense = Cash-Out = AP | Verhindert KPI-Drift (Doku bereits vorhanden) |
| **Wichtig** | Multi-Currency-Regeln für Vergleichsdiagramme | Sonst irreführende Balken |
| **Später / Plus** | Bankfeed / alle Zahlungsausgänge | Neue Datenquellen — außerhalb aktuellen Repo-Scopes |

---

## 12. Empfehlung für den nächsten Block

1. **Nicht** mit einem Implementierungs-JSON für „symmetrisches Cash-In vs. Cash-Out“ starten, solange **Nicht-Lauf-Cash-Out** nicht im gewünschten Umfang modelliert ist — **planned_outflow** ist zwar periodenbezogen (`created_at`), aber **asymmetrisch** zu Ein-/Ausführung (Doku).

2. **Stattdessen:** **Foundation-JSON** mit: (a) fachlicher Festlegung Phase-2-Scope, (b) Entscheidung Zeitachse für geplanten Outflow, (c) optional Roadmap Datenquelle für Bank-Cash außerhalb Läufe.

3. **Nice-to-have (Audit):** Diagramme immer mit **Legende „Run-only“ / „Invoice payments only“**; Modulreihenfolge: zuerst **ausgeführte** Bewegungen, dann Spesen, dann Plan (mit Hinweis `created_at` vs. `executed_at`).

---

## Referenzen (Repo)

- `src/lib/finance/finance-steering.ts`
- `src/lib/finance/ap-liabilities-steering-service.ts`
- `src/lib/finance/ap-kpi-definitions.ts`, `ap-kpi-service.ts`
- `docs/finance/AP_OUTFLOW_DEFINITION.md`, `AP_KPI_DEFINITIONS.md`, `AP_LIABILITIES_STEERING_PHASE_1.md`
- `docs/finance/CENTRAL_STEERING_PHASE_1.md`, `CENTRAL_STEERING_AR_VS_AP_PHASE_1_AUDIT.md`
- `src/lib/routes.ts`
- `src/lib/finance/finance-central-steering-service.ts`

---

*Ende des Audits — keine Code- oder Schemaänderungen durch dieses Dokument.*
