# Central Steering AR vs. AP — Phase-1-Audit (Repo-basiert)

**Version:** 2026-03-26  
**Modus:** Nur Bestandsaufnahme / Scope / Readiness — **keine Implementierung** (vgl. `finance_central_steering_ar_vs_ap_phase_1_audit.json`).  
**Projekt:** Easy_ERP

---

## 1. Executive Summary

**Ist Central Steering Phase 1 (eine belastbare zentrale Vergleichsebene über Forderungen, Verbindlichkeiten, Cash-In und Cash-Out) sofort umsetzbar?**

**Antwort: Nein — nicht als einheitliche, symmetrisch begründbare „eine Seite / ein gemeinsames KPI-Modell“-Lösung ohne weitere Vorarbeit.**  
**Teil-Readiness: Ja** — im Repo existieren bereits **getrennte, dokumentierte Kanäle** für AR (Open Items), AP-Bestand, Zahlungseingänge (`finance_payments`), geplanten/ausgeführten Lieferantenzahlungsausgang (Vendor Payment Runs) und Ausgabenbelege; zudem eine **Finance-Übersicht** mit AR- und Zahlungseingangs-Steering sowie eine **eigene AP-Liabilities-Steering-Seite**.

**Kernrisiko für eine voreilige „Zentral“-Vergleichsseite:** unterschiedliche **kanonische Quellen** und **Zeitlogiken** (Bestand vs. Bewegung vs. Prozess vs. Belegnachweis). Eine gemeinsame Kennzahl ohne explizite Quellen- und Domänenbeschriftung würde die im AP-KPI-Layer und in `AP_DOMAIN_RULES.md` festgelegten Grenzen verletzen.

**Empfehlung für den nächsten Block:** Zuerst ein **Implementierungs-JSON auf Basis dieses Audits** mit **fester IA** (Erweiterung `/dashboard/finance` vs. neue Route), **modularen Blöcken** (AR | AP | Cash-In | Cash-Out geplant | Cash-Out ausgeführt | Spesen) und **verbindlichen Drilldown-Verträgen** — nicht „ein zusammengefasster KPI“ über alle Domänen.

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (mit Repo-Beleg) |
|-------|------------------------------|
| Kanonische Quellen für Receivables, Liabilities, Cash-In, Cash-Out? | Siehe **Abschnitt 4** (Matrix). Open Items: `public.finance_invoices` + `public.finance_payments` (`docs/finance/OPEN_ITEMS_DEFINITION.md`, `open-items-service.ts`). AP-Bestand: `public.finance_accounts_payable` (`AP_DOMAIN_RULES.md`, `accounts-payable-service.ts`). Cash-In (Steering): `public.finance_payments` (`finance-steering.ts` Zeilen 1–4). Cash-Out ausgeführt / geplant: `vendor_payment_run_items` (`AP_KPI_DEFINITIONS.md`, `ap-liabilities-steering-service.ts`). Ausgaben: `finance.expense_receipts`. |
| Welche Säulen sind belastbar / nur teilweise? | **AR-Bestand + Drilldown:** belastbar (`open-items-service.ts`, `/dashboard/finance/open-items`). **AP-Bestand:** belastbar (`accounts-payable-service.ts`, AP-Steering). **Cash-In (Zahlungseingänge):** belastbar für Zuordnung zu Ausgangsrechnungen (`finance-steering.ts`). **Cash-Out:** **teilweise** — ausgeführt nur über Laufpositionen; nicht alle Bankzahlungen abgedeckt (`AP_LIABILITIES_STEERING_PHASE_1.md`, `AP_OUTFLOW_DEFINITION.md`). |
| Überlappungen / Vermischungsrisiken? | Ja: **Payment Confirmations** vs. **Zahlungseingänge** vs. **Vendor Runs** — `AP_DOMAIN_RULES.md` (Payment Confirmations nicht AP-Bestand). **Zwei Rechnungswelten** (`finance.invoices` vs. `public.finance_invoices`) — in Dunning/Open-Items-Doku angesprochen. |
| KPIs nebeneinander in Phase 1? | Nur mit **strikter Modul-Trennung** und Labels; keine eine „Netto“-Kennzahl ohne Domänen-Hinweis. |
| KPIs noch nicht gemeinsam? | Alles, was **Bestand und Bewegung** ohne Zeitanker-Gleichheit mischt; „Netto Liquidität“ aus AR+AP ohne gemeinsame Buchungslogik. |
| Operative Drilldown-Ziele? | Siehe **Abschnitt 7** (`src/lib/routes.ts` — `openItems`, `accountsPayable`, `payments`, `apLiabilitiesSteering`, `vendorPaymentRuns`, `vendorPaymentReporting`, `expenseReceipts`). |
| Basic vs. Plus? | **Plus:** u. a. `receivablesAnalytics`, `tax`, `templates` in `routes.ts` — nicht Voraussetzung für ein Basic-Central-Steering. |
| Zwingende Vorarbeiten? | Siehe **Abschnitt 9** — u. a. IA-Entscheidung, einheitliche Filter-Semantik über Module, keine falsche Globalität. |

---

## 3. Repo-basierte Ist-Landkarte

### 3.1 Finance-Domänen-Inventar (fcs_01)

| Artefakt | Rolle | Primärdomain | Sekundärbezug | Reifegrad |
|----------|-------|--------------|---------------|-----------|
| `docs/finance/OPEN_ITEMS_DEFINITION.md` | Fachdefinition AR Open Items | Receivables | `finance_payments` für offenen Betrag | Stabil (dokumentiert) |
| `src/lib/finance/open-items-service.ts` | Lesepfad Open Items | Receivables | Zahlungen für Saldo | Stabil |
| `docs/finance/AP_OPEN_ITEMS_DEFINITION.md` | AP „offen“ | Liabilities (AP) | — | Stabil |
| `src/lib/finance/accounts-payable-service.ts` | AP-Bestand | Liabilities | `finance.vendors` Stammdaten | Stabil |
| `docs/finance/AP_KPI_DEFINITIONS.md` | KPI-Verträge AP | Meta / AP | Prozess/Spesen getrennt | Stabil |
| `src/lib/finance/ap-kpi-definitions.ts` | Typisierter KPI-Katalog | Meta / AP | — | Stabil |
| `src/lib/finance/ap-liabilities-steering-service.ts` | AP-Steering Aggregation | Liabilities + Prozess + Spesen | Getrennte Loader im File | Phase 1 UI vorhanden |
| `src/app/.../ap-liabilities-steering/page.tsx` | UI AP Steering | Liabilities + Prozess | — | Vorhanden |
| `src/lib/finance/finance-steering.ts` | Zahlungseingänge / Buckets | Cash-In (Kundenrechnung) | `invoice_id` → Kunde | Stabil für Inflow |
| `src/app/(main)/dashboard/finance/page.tsx` | Finance-Übersicht mit Steering | Receivables + Cash-In | Kein AP-Modul in dieser Datei (Stand Audit) | Teilweise „zentral“, AP fehlt |
| `public.finance_payments` | Zahlungseingang | Cash-In (AR-Kontext) | `invoice_id` | Migration `20260225190000_finance_core.sql` |
| `vendor_payment_run_items` | Laufpositionen | Cash-Out Prozess | — | Teilweise Vollständigkeit |
| `finance.expense_receipts` | Ausgabenbelege | Expense / Aufwand | Optional `vendor_id` | Stabil (Schema) |
| `src/lib/routes.ts` | Routen / Drilldown-Ziele | Navigation | — | Stabil |

### 3.2 Bereits existierende „Zentralität“

- **`/dashboard/finance`** (`page.tsx`): KPIs zu Open Items, Zahlungseingängen, Drilldowns zu `openItems` und `payments` — **kein** eingebetteter AP-Bestand in derselben Komponente (Suchtreffer nur `openItems*`, `payments`).

---

## 4. Kanonische Source-of-Truth-Matrix (fcs_02)

| Kennzahl / Thema | Kanonische Quelle (Repo) | Zeitanker / Logik | Belastbarkeit | Begründung |
|-------------------|---------------------------|-------------------|---------------|------------|
| Offene Forderungen | `public.finance_invoices` + `public.finance_payments` | Offener Betrag laut `OPEN_ITEMS_DEFINITION.md` | **Belastbar** | `open-items-service.ts` |
| Fällig / überfällig (AR) | Abgeleitet (`due_date`, `open_amount_cents`) | `due_date` vs. Stichtag | **Belastbar** | `ReceivablesStatus`, `is_overdue` |
| Offene Verbindlichkeiten | `public.finance_accounts_payable` | `remaining_minor`, Status open/partially_paid | **Belastbar** | `AP_DOMAIN_RULES.md` |
| Fällig / überfällig (AP) | Dieselbe Tabelle | `due_date` vs. Stichtag | **Belastbar** | `classifyAccountsPayableDueSlice` |
| Cash-In (Zahlungseingang) | `public.finance_payments` | `paid_at`, `status` (Steering) | **Belastbar** für **zu Rechnungen gehörige** Zahlungen | `finance-steering.ts` |
| Cash-Out (ausgeführt) | `vendor_payment_run_items` (`executed`, `executed_at`) | Prozessfenster | **Teilweise** | Nicht alle Ausgänge über Läufe |
| Ausgaben (Aufwand) | `finance.expense_receipts` | `expense_date` | **Belastbar** als Beleggröße, **nicht** als AP | `AP_OUTFLOW_DEFINITION.md` |
| Geplanter Zahlungsbedarf | `vendor_payment_run_items` pending/submitted | Prozess | **Teilweise** | Summe kann historische offene Posten enthalten; `AP_LIABILITIES_STEERING_PHASE_1.md` |

**Hinweis „Cash-Out“ vs. „Ausgaben“:** Cash-Out im AP-KPI-Sinne ist **Laufausführung**; Ausgabenbelege sind **eigenes Konzept** — nicht ohne Label vergleichen.

---

## 5. Begriffs- und Trennmatrix (fcs_03)

| Begriff | Ist-Modell im Repo | Fachliche Rolle | Abgrenzung | Risiko bei Vermischung |
|---------|-------------------|-----------------|------------|-------------------------|
| Open Item / Receivable | `finance_invoices` (sent) + Zahlungen | Forderungsbestand | Nicht „Open Items“ für AP | Doppelte Namensgebung mit AP-Liste |
| Liability / AP | `finance_accounts_payable` | Lieferanten-Verbindlichkeit | Kein Run, kein Spesenbeleg als Bestand | „Offen“ doppelt interpretiert |
| Cash-In | `finance_payments` (Steering) | Zahlungseingang zu Rechnung | Nicht automatisch Umsatzrealisation | Nur succeeded sinnvoll für „eingegangen“ |
| Cash-Out | `vendor_payment_run_items` executed | Bankzahlung im Lauf | Nicht alle Bankzahlungen | Unterdeckung |
| Expense / Aufwand | `expense_receipts` | Beleg / Kosten | Kein AP-Bestand | „Ausgaben“ = nicht „Zahlung ausgeführt“ |
| Payment Run | `vendor_payment_runs` / items | Prozess | Kein AP-Rest | Run-Summe ≠ Verbindlichkeiten |
| Payment Confirmation | UI `finance-core-payment-confirmations` | Nachweis (Doku: Kundenkontext) | Nicht AP Cash-Out KPI | Falsche KPI-Zuordnung |
| Forecast / Plan | Kein kanonisches zentrales Modell im Audit-Scope | — | — | Nicht vortäuschen |

---

## 6. KPI-Readiness für Central Steering (fcs_04)

| KPI | Quelle | Phase-1-tauglich? | Nötige Vorarbeit |
|-----|--------|---------------------|------------------|
| `open_receivables` | `open-items-service` | **Ja** | — |
| `due_receivables` / `overdue_receivables` | Abgeleitet | **Ja** | Einheitliche Filter mit AP (nur wenn beschriftet) |
| `open_liabilities` | `accounts-payable-service` | **Ja** | — |
| `due_liabilities` / `overdue_liabilities` | Abgeleitet | **Ja** | — |
| `cash_in_executed` | `finance_payments` (succeeded, Zeitraum) | **Ja** | Klar: nur Rechnungs-Zahlungseingänge |
| `cash_out_executed` | Lauf `executed` | **Teilweise** | Doku „Lücken“ in UI; kein Anspruch auf Vollständigkeit |
| `planned_outflow` | Lauf pending/submitted | **Teilweise** | Zeitfenster-Semantik festziehen |
| `expenses_recorded` | `expense_receipts` | **Ja** als eigener Block | Nie als Cash-Out ersetzen |

---

## 7. Operative Drilldown-Ziele (fcs_05)

| KPI / Modul | Zielroute (aus `src/lib/routes.ts`) | Reifegrad | Lücke? |
|-------------|-------------------------------------|-----------|--------|
| AR / Open Items | `openItems` | Hoch | Nein |
| AR Reporting | `receivablesReporting` | Hoch | Nein |
| AP Bestand | `accountsPayable`, Detail `accountsPayableDetail` | Hoch | Nein |
| AP Steering | `apLiabilitiesSteering` | Hoch | Nein |
| Cash-In (Payments-Liste) | `payments` | Hoch | Filter `date_from`/`date_to` passend zu `finance/page.tsx` |
| Geplanter / ausgeführter Outflow | `vendorPaymentRuns`, `vendorPaymentReporting` | Mittel | Ausführung außerhalb Läufe nicht verlinkbar |
| Ausgaben | `expenseReceipts` | Hoch | Nein |
| Zentrale „alles in einem KPI“ | — | — | **Ja** — kein sinnvolles Drilldown-Ziel ohne Domänenbruch |

---

## 8. Basic vs. Plus — Scope-Empfehlung (fcs_06)

### Basic / Muss (Phase 1 Central Steering — konzeptionell)

- **Modulare Oberfläche** mit klar getrennten Blöcken: AR | AP | Cash-In | Cash-Out (Lauf) | Spesen.
- **Nur dokumentierte KPIs** aus bestehenden Services; keine zusammengefasste „Netto-Liquidität“ ohne Warnhinweis.
- **Drilldowns** ausschließlich auf bestehende Routen (siehe Abschnitt 7).
- **Globale Filter** nur, wenn pro Modul erklärt (wie AP-Steering `asOf` vs. `procFrom`/`procTo`).

### Optional später

- Erweiterte Trend-Panels über alle Domänen mit gemeinsamer Zeitachse (derzeit unterschiedliche Zeitsemantik).
- Segmentierung (Kunde/Lieferant) über alle Module mit identischer Semantik.

### Plus / erweiterte Finance-Steuerung

- `receivablesAnalytics`, `tax`, `templates` (`routes.ts`) — gesondert; nicht in Phase-1-Basic zwingend.
- Saved Views, Forecast, Multi-Company-Konsolidierung, Budget-vs-Ist — **nicht** im aktuellen Audit als repo-gestützt für zentrale AR-vs-AP-Phase-1.

---

## 9. Navigation, IA (fcs_07)

**Befund:**

- Finance nutzt **Vertical Tree** (`FinanceSectionTree.tsx`): Gruppen Partners / **Sales** / Documents / Control.
- **Sales** enthält bereits: Übersicht, Rechnungen, Open Items, **Accounts Payable**, **AP Liabilities Steering**, Zahlungen, …
- **Zentrale Vergleichsseite** logisch nahe an **`Routes.finance.root`** (`/dashboard/finance`) — dort existiert bereits Receivables- und Payment-Steering (`page.tsx`).

**Empfehlung:**

- **Option A:** Erweiterung von `/dashboard/finance` um **einen separaten, beschrifteten AP-/Cash-Out-Block** (keine Vermischung der Aggregationsobjekte im Code).
- **Option B:** Neue Route z. B. `finance/central-steering` mit rein modularem Layout und Verweis von der Finance-Übersicht — nur wenn IA-Kollisionen mit der bestehenden Übersicht vermieden werden sollen.

**Konflikt:** Sales-Baum ordnet AP unter „Vertrieb“ zu — fachlich diskutierbar, aber **repo-konform** vorhanden; eine „Central Steering“-Seite sollte in der Navigation **explizit** benannt werden (neues `nav.*` oder Untertitel).

---

## 10. Priorisierte Lücken vor Implementierung (fcs_08)

### Must-have vor Implementierung

1. **Produkt-/IA-Entscheidung:** Erweiterung Finance-Root vs. neue Route; Navigationseintrag.
2. **KPI-Vertrag:** Kein gemeinsames Datenobjekt für AR+AP+Cash ohne Modul-Meta (Quelle, Zeitanker).
3. **Asymmetrie Cash-In vs. Cash-Out** in UI textlich festhalten (Vollständigkeit unterschiedlich).

### Wichtig, aber nachgelagert

- Vereinheitlichung von Filterparametern zwischen `parseFinanceSteeringQuery` und `parseApLiabilitiesSteeringQuery` (nur wenn fachlich sinnvoll; sonst getrennt lassen).
- Einheitliche Währungs-/Minor-Darstellung über alle Karten.

### Später / Plus

- Forecast, Szenarien, Saved Views, Multi-Entity-Konsolidierung, Budget-vs-Ist.

---

## 11. Empfehlung für den nächsten Umsetzungsblock

1. **Wenn bereit für Umsetzung:** Striktes **Implementierungs-JSON** „Finance Central Steering / AR vs AP Phase 1“ mit:
   - festem Modul-Layout,
   - verbotenen kombinierten KPIs,
   - Pflicht-Drilldowns aus Abschnitt 7,
   - Verweis auf dieses Audit.

2. **Wenn Vorarbeit nötig:** **Foundation-JSON** nur für: IA + Navigation + ein Modul „AR+AP nebeneinander“ ohne neue Geschäftslogik — ausschließlich Composition bestehender Services.

---

## 12. Nice-to-have (laut JSON)

- **Modulstruktur-Vorschlag:** Zeile 1: AR-Snapshot | AP-Snapshot; Zeile 2: Cash-In | Cash-Out (Lauf) | Spesen; Fußzeile: Hinweise zu Lücken.
- **Reihenfolge:** Erst Bestand (AR/AP), dann Bewegung (Cash-In/Out), dann Spesen.
- **Stolpersteine:** „Netto“ aus AR minus AP; gleiche Zeitachse für Rechnungsfälligkeit und Bankausführung; Payment Confirmations als Cash-Out.

---

## Referenzen (Repo)

- `docs/finance/OPEN_ITEMS_DEFINITION.md`
- `docs/finance/AP_DOMAIN_RULES.md`, `AP_KPI_DEFINITIONS.md`, `AP_OUTFLOW_DEFINITION.md`, `AP_LIABILITIES_STEERING_PHASE_1.md`
- `src/lib/finance/open-items-service.ts`, `finance-steering.ts`, `accounts-payable-service.ts`, `ap-liabilities-steering-service.ts`
- `src/app/(main)/dashboard/finance/page.tsx`, `ap-liabilities-steering/page.tsx`
- `src/lib/routes.ts` (Finance-Routen)

---

*Ende des Audits — keine Code- oder Migrationsänderungen durch dieses Dokument.*
