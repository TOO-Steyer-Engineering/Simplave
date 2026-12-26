# Finance + Projects — Source Logic Foundations Gap Audit (FPSL0)

**Version:** 1.0  
**Modus:** `audit_only` — **keine** Implementierung, **keine** Migrationen, **keine** neue UI in diesem Schritt  
**Phase:** FPSL0  
**Repo:** Easy_ERP  
**Sprache Befund:** Deutsch  

**Bezug (Alignment / Closure):**  
[`FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md`](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md) (FPBF0),  
[`FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md`](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md) (FBAS0),  
[`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md),  
[`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md),  
[`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md),  
[`FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`](./FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md)

**Typisierte Audit-Konstanten (optional):** `src/lib/finance/finance-projects-source-logic-foundations-audit-scope.ts`

---

## 1. Executive Summary

Im Repo sind **Auswertungs-, Steering-, Forecast- und Management-Flächen** weit fortgeschritten. Für **vorgelagerte Ursprungslogik** (Erfassung, Erzeugung, Zahlungsbuchung, projektbezogene monetäre Konsistenz) zeigt die Prüfung ein **heterogenes Bild**:

- **Stark:** Kanonischer **AR-Kern** auf `public.finance_invoices` / `finance_invoice_items` inkl. Server-Actions (Entwurf, Positionen, Totals-RPC, Freigabe/Status, Rechnungsnummern), plus parallele **Finance-Schema-Dokumentketten** (Angebote `finance.offers`, Mahnungen auf `finance.invoices` + `finance.dunning_notices`, Kreditoren/Accounts Payable, Vendor Payment Runs).
- **Schwach / Lücke:** **Zahlungseingänge** (`public.finance_payments`): Tabelle und Lesepfade sind etabliert; im **Anwendungscode** ist **kein** `insert`/`upsert` auf `finance_payments` nachweisbar — die **operative Buchungs-/Erfassungslogik** für Cash-In fehlt als App-Quelle (Zahlungs-Webhook ist Stub).
- **Dualität:** **Receivables/Open Items** basieren auf **public**-Rechnungen; **Dunning-Erzeugung** hängt an **finance.invoices** (Legacy). Die **Brücke** `finance_receivables_dunning_bridge` ist bewusst **explizit** und **read-only** für die Auswertung — keine verschmolzene Rechnungswelt.
- **Projects ↔ Finance:** Projektbezogene **kommerzielle Plan-/Budget-/Rechnungs-UI** unter `/dashboard/projects/.../commercials` und `/plan/forecast` ist überwiegend **„Coming soon“**; `budget_hours` wird in FBAS0 als DB-Hinweis genannt, **keine** durchgängige monetäre Projektkalkulation als Quelllogik. **`project_id`** wird in `createDraftInvoice` nur für **Legal-Entity-Auflösung** genutzt, **nicht** als persistierte Rechnungs-Projektverknüpfung (keine `project_id`-Spalte auf `public.finance_invoices` im geprüften Migrations-/Code-Stand).

**Kernurteil für FPBF1 / FBAS1:** Vor einer **Plan-/Budget-Foundation (FPBF1)** und vor **Budget-vs-Ist (FBAS1)** sollten **Zahlungseingangs-Erfassung** (oder belastbarer Import/RPC), **Projekt-Verknüpfung auf kanonischer Rechnung** (Schema + UI) und **Klärung Dunning vs. Receivables** (eine fachliche Mahnwahrheit oder akzeptierte Zwei-Welten-Strategie) als **Foundation-Blöcke** adressiert werden — nicht als Reporting-Nachbau.

---

## 2. Ziel und Abgrenzung

### 2.1 Primärziel

Systematisch festhalten, welche **echten** daten- und fachlogischen Ursprungsblöcke in **Finance** und **Projects** existieren und welche **fehlen**, damit Plan-/Budget-, Soll-/Ist-, Forecast- und Management-Blöcke auf **belastbaren** Erfassungs- und Berechnungsgrundlagen aufbauen.

### 2.2 Sekundärziele (erfüllt)

- Nicht nur Auswertung, sondern **Eingabe-, Erzeugungs- und Berechnungslogik** geprüft.
- **Finance und Projects** gemeinsam betrachtet.
- Projektabhängige Linie **Eingang / Ausgang / Soll / Ist / Plan** sichtbar gemacht (soweit repo-belegbar).
- Routen, Services, Queries, Tabellen, Actions und UI auf **Rolle** geprüft.

### 2.3 Explizit nicht getan (Boundaries)

- Keine Implementierung, keine Migration, keine neue UI.
- Keine Plan-/Budget-Foundation vorwegnehmen.
- Keine spekulativen Behauptungen ohne Code-/Doku-Beleg.

---

## 3. Bewertungsmatrix (vereinheitlicht)

### 3.1 Status-Stufen

| ID | Bedeutung |
|----|-----------|
| `vorhanden_und_belastbar` | Persistenz + fachliche Logik + typische UI/Service-Pfade für den Kernfall |
| `teilweise_vorhanden` | Teilweise Logik, Duale Welten, oder Lesen ohne Schreiben |
| `nur_vorbereitet_oder_bridge` | Struktur/Doku/Bridge ohne vollständige Quelllogik |
| `fehlt_als_quelllogik` | Für den Zweck nicht als Ursprung nutzbar |

### 3.2 Dimensionen

Fachliche Logik · Technische Persistenz · UI/Bedienlogik · Projektbezug · Verknüpfbarkeit mit Soll/Ist/Plan · Readiness für spätere Budget-/Plan-Foundation

---

## 4. Prüfbereiche A–G — Befunde und Statusmatrix

### A — AR / Rechnungserstellung / Dokumentursprung

**Fragen:** Erzeugungslogik für Angebote, Rechnungen, Gutschriften? Positionslogik, Totals, Steuer, Status, Snapshot, Kette?

| Aspekt | Status | Kurzbeleg |
|--------|--------|-----------|
| **public-Ausgangsrechnungen** (`finance_invoices`, `finance_invoice_items`) | `vorhanden_und_belastbar` | `createDraftInvoice`, `addInvoiceItem`, `recomputeTotals` via RPC `finance_recompute_invoice_totals`, `finance_set_invoice_status`, `issueInvoice`, Nummerierung `finance_next_invoice_number` — `src/app/(main)/dashboard/finance/invoices/actions.ts`, `[invoiceId]/actions.ts` |
| **Vertriebsdokumente Finance-Schema** (Angebote) | `vorhanden_und_belastbar` | `finance.offers`, `setOfferStatusSent` u. a. — `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts` |
| **Weitere Dokumentrouten** (Lieferscheine, Proforma, Gutschriften, Kern-Rechnungslisten) | `teilweise_vorhanden` | Routen in `Routes.finance.*` und `FinanceSectionTree`; Detailseiten existieren — Umfang der **Erzeugungslogik** je Modul nicht vollständig in diesem Audit Zeile für Zeile verifiziert |
| **Projekt auf Rechnung** | `fehlt_als_quelllogik` / `nur_vorbereitet_oder_bridge` | `createDraftInvoice` akzeptiert `project_id` nur für `resolveInvoiceLegalEntityAssignment`; **kein** `project_id` im `insertPayload`, keine Spalte in den geprüften `finance_invoices`-Migrationen |
| **Zwei Rechnungswelten** (public vs. finance) | `teilweise_vorhanden` | `DUNNING_RECEIVABLES_MAPPING.md`: `public.finance_invoices` vs. `finance.invoices` — dokumentierte Grenze |

**Rollen-Mapping (Auszug):**  
- **Ursprung/Bearbeitung:** `invoices/actions.ts`, `invoices/[invoiceId]/`  
- **Aggregation/Reporting:** Open Items, Receivables Reporting  
- **Bridge:** `finance_receivables_dunning_bridge` (explizit, keine Heuristik)

---

### B — Receivables / Mahnungen / Dunning

| Aspekt | Status | Kurzbeleg |
|--------|--------|-----------|
| **Kanonische Forderungslogik (Open Items)** | `vorhanden_und_belastbar` | `open-items-service.ts` — abgeleitet aus `finance_invoices` + `finance_payments` |
| **Operative Mahnerzeugung (Legacy-Schema)** | `teilweise_vorhanden` | `createDunningNotice` schreibt `finance.dunning_notices`, referenziert **`finance.invoices`** — `finance-core-dunning/new/actions.ts` |
| **Stufen, Gebühren, Draft** | `teilweise_vorhanden` | Felder `dunning_level`, `fee_amount_minor`, `outstanding_amount_minor`, Status `draft` in Insert |
| **Einheitliche Mahn-Quelle mit Receivables** | `nur_vorbereitet_oder_bridge` | Brücke + Doku; **keine** automatische Identität zwischen public-Rechnung und Legacy-Mahnung ohne Mapping |

**Rollen:** Open Items = **Aggregation/Reporting** mit fachlicher Operations-Semantik; Dunning UI = **Ursprung** auf **Legacy**-Invoice; Bridge = **Bridge**.

---

### C — Payments / Zahlungszuordnung / Teilzahlungen

| Aspekt | Status | Kurzbeleg |
|--------|--------|-----------|
| **Persistenzmodell** | `vorhanden_und_belastbar` | `public.finance_payments` mit `invoice_id`, `amount`, `status`, `paid_at` — `20260225190000_finance_core.sql` |
| **Open-Items-Berechnung (Teilzahlung/Rest)** | `vorhanden_und_belastbar` | Aggregation in `open-items-service.ts` |
| **App-seitige Erfassung/Buchung von Zahlungen** | `fehlt_als_quelllogik` | Volltextsuche: **kein** `.from("finance_payments").insert` in `src/`; Zahlungsseite listet/exportiert — `payments/page.tsx`, Exporte |
| **Konsistenz Forecast / Soll-Ist** | `teilweise_vorhanden` | Steering/Trend nutzen `finance_payments` als Signal; ohne Buchungs-UI bleibt die **Quelle** extern oder manuell in DB |

**Rollen:** Liste/Export = **Reporting**; fehlende Insert-Action = **Quelllücke**.

---

### D — AP / Ausgänge / Vendor-Zahlungen

| Aspekt | Status | Kurzbeleg |
|--------|--------|-----------|
| **Accounts Payable Erfassung** | `vorhanden_und_belastbar` | `finance-core-accounts-payable/new` + `createAccountsPayableItem` (`new/actions.ts`) |
| **Vendor Payment Runs / Governance** | `vorhanden_und_belastbar` (Scope laut Doku) | Routen `finance-core-vendor-payment-runs`, Implementierungs-/Closure-Dokus im Repo |
| **Projektbezug AP** | `teilweise_vorhanden` | Gesellschafts-/Standort-Bezüge in Finance etabliert; **durchgängige** projektbezogene Ausgangs-Sollkosten als eigene Quelle nicht als geschlossenes Paket belegt |

**Rollen:** AP-New = **Ursprung**; AP-Steering/Liabilities = **Aggregation/Management** je nach Seite.

---

### E — Projects / Projektkalkulation / projektbezogene Finanzlogik

| Aspekt | Status | Kurzbeleg |
|--------|--------|-----------|
| **Budget-/Forecast-Commercials UI** | `nur_vorbereitet_oder_bridge` | `commercials/budget-forecast/page.tsx`, `rechnungsvorschlaege/page.tsx` — **„Coming soon“** |
| **Portfolio-/Report Budget vs. Ist** | `nur_vorbereitet_oder_bridge` | `projects/reports/budget-vs-ist/page.tsx` — **„Coming soon“** |
| **Plan Forecast (Gantt-Bereich)** | `nur_vorbereitet_oder_bridge` | `plan/forecast/page.tsx` — **„Coming soon“** |
| **DB-Hinweis Stundenbudget** | `nur_vorbereitet_oder_bridge` | FBAS0 verweist auf `budget_hours` in Migration — **keine** monetäre Kalkulations-Engine in den geprüften UI-Pfaden |

**Rollen:** Überwiegend **Platzhalter-UI**; kein belastbarer monetärer **Ursprung** für Projekt-Soll parallel zu Finance-Ist.

---

### F — Cross-domain Mapping Finance ↔ Projects

| Aspekt | Status | Kurzbeleg |
|--------|--------|-----------|
| **Legal Entity / Gesellschaft** | `vorhanden_und_belastbar` | `hr_core_legal_entities`, Nutzung in AP, Steuerungsqueries (FPBF0/Repo) |
| **Projekt-ID auf kanonischer Ausgangsrechnung** | `fehlt_als_quelllogik` | siehe A — keine persistierte Projektverknüpfung auf `public.finance_invoices` im Audit-Stand |
| **Einheitliche Erlös-/Kostenlinie pro Projekt** | `fehlt_als_quelllogik` | Zusammenführung müsste **neu** designed werden (FPBF + AR + Projects) |

---

### G — Input / Bedienlogik / Software-Flows

| Aspekt | Status | Kurzbeleg |
|--------|--------|-----------|
| **Kunden, Rechnungsentwurf, AP neu, Mahnung neu, Angebote** | `vorhanden_und_belastbar` | jeweilige Formulare/Actions unter `dashboard/finance/...` |
| **Zahlung buchen (Cash-In auf Forderung)** | `fehlt_als_quelllogik` | keine gefundene Erzeugungs-Action für `finance_payments` |
| **Projekt-Monetärpflege (Budget/Plan)** | `fehlt_als_quelllogik` | Commercials-Budget/Reports noch Platzhalter |

---

## 5. Routen-, Service-, Tabellen-Mapping (Kurzinventar)

Legende: **Rolle** = Ursprung | Bearbeitung | Aggregation | Reporting | Bridge | Governance | Management

| Bereich | Routen (Auszug) | Wichtige Module / Tabellen | Rolle | Eingabelogik? |
|---------|-----------------|----------------------------|-------|----------------|
| AR public | `Routes.finance.invoices`, `/invoices/[id]` | `finance_invoices`, `finance_invoice_items`, RPC Totals/Status | Ursprung/Bearbeitung | Ja (Actions) |
| AR Liste Kern | `Routes.finance.invoicesCore` | gleiche Tabelle | Bearbeitung/Liste | Ja (Kontextabhängig) |
| Offers | `finance-core-offers` | `finance.offers` | Ursprung | Ja |
| Dunning | `finance-core-dunning/new` | `finance.dunning_notices`, `finance.invoices` | Ursprung (Legacy) | Ja |
| Bridge | — | `finance_receivables_dunning_bridge` | Bridge | Nein (Mapping-Pflege separat) |
| Open Items | `open-items` | `open-items-service` → Invoices + Payments | Aggregation | Nein (abgeleitet) |
| Payments | `payments` | `finance_payments` | Reporting | **Nein** (kein Insert im Code) |
| AP | `finance-core-accounts-payable` | AP-Tabellen (s. Migrationen) | Ursprung | Ja |
| Vendor Runs | `finance-core-vendor-payment-runs` | Run-Tabellen | Governance/Bearbeitung | Ja (Scope laut Doku) |
| Steering/Trend/FFEC | `central-steering`, `trend-comparison`, `expected-cash-flows` | diverse Query-Loader | Management/Reporting | Nein / read-only |
| Projects Commercials | `projectCommercialsBudget`, `projectCommercialsInvoices` | — | Platzhalter | Nein |

**Services/Queries (Auszug):** `open-items-service.ts`, `finance-steering.ts`, `central-steering-query.ts`, `finance-expected-cash-flows-loader.ts`, `dunning-receivables-bridge-read.ts`

**Dokus:** `OPEN_ITEMS_DEFINITION.md`, `DUNNING_RECEIVABLES_MAPPING.md`, `AP_DOMAIN_RULES.md`, FPBF0/FBAS0

---

## 6. Gap- und Priorisierungsauswertung (vor FPBF1 / FBAS1)

### 6.1 Zwingende Vorbedingungen (hohe Priorität)

1. **Zahlungseingang als Quelllogik:** Ergänzung einer **belastbaren** Schreiblogik (oder klar definierter **Import-/Schnittstellenpfad**) für `finance_payments` inkl. Zuordnung zu `finance_invoices`, sonst bleiben Open Items und Cash-In **von außen** gespeist — für eine **interne** End-to-End-Story unzureichend.
2. **Projekt auf kanonischer Rechnung:** Schema-Entscheidung + UI: `project_id` (oder gleichwertig) auf **`public.finance_invoices`** und konsequente Nutzung in Erfassung — sonst keine projektbezogene Soll/Ist-Linie über AR.
3. **Dunning-Strategie:** Entweder **Verschiebung** der Mahnerzeugung auf die **public**-Rechnungswelt oder **explizite** Fortführung Zwei-Welten inkl. Pflege der Brücke — aktuell fachlich nachvollziehbar, aber **nicht** „eine“ Mahnquelle.

### 6.2 Wichtige Verbesserungen (mittlere Priorität)

4. **Projects monetär:** Mindestens **ein** nicht-Platzhalter-Einstieg für **projektbezogene Plan-/Budgetwerte** (Commercials oder FPBF-konform), bevor Budget-vs-Ist auf Projektseite Sinn macht.
5. **Gutschriften/Storno:** Im Audit nicht vollständig durchgemessen — **Explizites** Teil-Audit oder Implementierungs-JSON empfohlen, wenn AR-Kette geschlossen werden soll.

### 6.3 Vorgeschlagene Reihenfolge

1. **Payments-Schreibpfad** + **Projekt-Verknüpfung AR** (kann parallelisiert werden, technisch gekoppelt über Rechnungskopf).  
2. **Dunning-/Receivables-Kohärenz** (fachliche Entscheidung + ggf. UI-Anpassung).  
3. **FPBF1** (monetäre Planzeile) **nach** belastbarer Ist-/Eingangsseite auf derselben Achsenlogik (Legal Entity + Projekt + Zeitraum).  
4. **FBAS1** erst, wenn Soll **und** Ist belegbar sind.

### 6.4 Finance-only vs. blockübergreifend

| Thema | Finance-only | + Projects |
|-------|----------------|------------|
| Payments Insert, Invoice-Totals | ✓ | — |
| Projekt-ID auf Rechnung | ✓ | ✓ |
| FPBF Planzeile | ✓ | ✓ |
| Projects Commercials Budget-UI | — | ✓ |
| Dunning Dual-Schema | ✓ | (indirekt über Projekt-AR) |

---

## 7. Antworten auf die Audit-Fragen (Kurz)

| Frage | Antwort |
|-------|---------|
| Welche Bereiche erzeugen Ursprungsdaten? | AR public, AP neu, Offers, Legacy-Dunning, diverse Dokumentpfade — **nicht** die zentrale Payments-Tabelle aus der App heraus (Insert fehlt). |
| Rechnung/Mahnung/Kalkulation/Zahlungszuordnung? | Rechnung **ja** (public); Mahnung **ja** (Legacy); Kalkulation Projekt **nein** (Platzhalter); Zahlungszuordnung **Leselogik ja, Schreiblogik nein** (App). |
| Produktive Eingabe vs. Reporting? | Viele Finance-Eingaben **ja**; Payments-Seite **Reporting**; Steering/Trend/FFEC **read-only** Management. |
| Foundations vor FPBF1? | Payments-Quelle, Projektbindung AR, Klärung Dunning — **vor** oder **parallel** zur FPBF-Implementierung planen. |

---

## 8. Verifikation

| Prüfung | Erwartung |
|---------|-----------|
| `npm run lint` | grün |
| `npm run build` | grün |

---

## 9. Änderungshistorie

| Datum | Version | Inhalt |
|-------|---------|--------|
| 2026-03-30 | 1.0 | Erstaudit FPSL0 |
