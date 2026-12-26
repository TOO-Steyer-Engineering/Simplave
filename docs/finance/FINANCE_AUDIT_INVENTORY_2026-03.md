# Finance Audit Inventory Pass – Easy_ERP

**Erstellt:** 2026-03-23  
**Quelle:** `finance_audit_inventory_prompt.json` (1:1 umgesetzt)  
**Typ:** audit_only – Keine Implementierung, kein Refactor, kein Dashboard-Bau

---

## 1. Gesamtüberblick

### Gefundene Finance-Bereiche

| Kategorie | Bereiche |
|-----------|----------|
| **Haupt-Navigation** | Overview, Partners, Sales, Documents, Control |
| **Partners** | Customers, Vendors |
| **Sales** | Offers, Orders, Invoices (2 Wege: finance-core-invoices + invoices), Credit Notes, Dunning, Tax (Plus), Templates (Plus) |
| **Documents** | Delivery Notes, Proforma Invoices, Receipts, Expense Receipts, Payment Confirmations |
| **Control** | Document Registry, Audit, Vendor Payment Runs, Custom Fields (Plus) |
| **Settings** | Sequences, Sites, Invoicing, Payment Terms |
| **Company** | Banking (Bankverbindungen unter /company/banking) |

### Reifegrad-Übersicht

| Reifegrad | Bereiche |
|-----------|----------|
| **A (produktiv nutzbar)** | Invoices (public.finance_invoices), Customers, Vendor Payment Runs, Vendor Payment Reporting, Banking (Company), Dunning |
| **B (weit fortgeschritten)** | Offers, Document Registry, Finance-Core-Invoices (finance schema), Finance Audit |
| **C (teilweise ausgebaut)** | Orders, Credit Notes, Delivery Notes, Proforma Invoices, Receipts, Expense Receipts, Payment Confirmations, Documents/Operations, Document Inbox |
| **D (Platzhalter / Vorbereitung)** | Finance Overview, Partners-Seite, Sales-Seite, Documents-Seite, Finance-Core-Customers (Dopplung zu customers), Payments-Liste (fehlt) |

### Duale Strukturen

- **Invoices:** Zwei Systeme:
  - `public.finance_invoices` – Haupt-Invoice-System (Liste, Detail, PDF, Mailto, Actions)
  - `finance.invoices` – Schema-finance (teilweise Referenz in Dunning, Credit Notes; Document Registry nutzt public)
- **Customers:** `/finance/customers` (public.finance_customers) vs. `/finance/finance-core-customers` (finance.customers)

---

## 2. Bereichsmatrix

| Bereich | Route/UI vorhanden | Datenmodell vorhanden | Actions vorhanden | Business-Logik vorhanden | Reifegrad | KPI-tauglich | Hauptrisiko / Lücke | Empfehlung |
|---------|-------------------|------------------------|-------------------|---------------------------|-----------|--------------|---------------------|------------|
| **Finance Overview** | ✅ Route, Link-Karten | – | – | – | D | keine | Nur Shell: 4 Karten zu Partners/Sales/Documents/Control | Erst nach Unterbereichen ausbauen |
| **Bankverbindungen** | ✅ /company/banking | ✅ company_bank_accounts | ✅ CRUD, Usage-Panel | ✅ Referenz-Schutz, Snapshot-Frozen, Vendor-Payment-Capability | A | keine | Kein echter Bank-Upload | Bereits produktionsnah; für Finance-Hauptseite nicht KPI-Quelle |
| **Ausgangsrechnungen (Invoices)** | ✅ /finance/invoices | ✅ finance_invoices, finance_invoice_items | ✅ CRUD, Status, PDF, Mailto, Export | ✅ Totals-RPC, Status (draft/sent/paid/void), issue flow | A | ja | Mailto-Integration ⚠️; ExecFlow teilweise | **Sofort nutzbar** für offene Rechnungen, Summen, Fälligkeiten |
| **Finance-Core-Invoices** | ✅ /finance-core-invoices | ✅ finance.invoices | Teilweise | Teilweise (Schema-finance) | B | eingeschränkt | Dopplung zu /invoices; Document Registry nutzt public | Konsolidieren vor KPI-Nutzung |
| **Eingangsrechnungen / Receipts** | ✅ Receipts, Expense Receipts, Payment Confirmations | ✅ finance schema | CRUD, List | Teilweise Status | C | eingeschränkt | Keine belastbare Summen-/Fälligkeitslogik | Noch nicht für KPI-Karten |
| **Angebote (Offers)** | ✅ /finance-core-offers | ✅ finance.offers | CRUD, Status, PDF (⚠️) | Status, Versand, Tracking | B | ja | PDF-Export laut D43 noch ❌ | **Eingeschränkt nutzbar** (Anzahl, Status-Verteilung) |
| **Aufträge (Orders)** | ✅ /finance-core-orders | ✅ finance.orders | CRUD | Status open/completed/cancelled | C | eingeschränkt | Kein Mail, eingeschränktes PDF | Später nutzbar |
| **Mahnungen (Dunning)** | ✅ /finance-core-dunning | ✅ finance.dunning_notices | List, Detail, Filter | Status draft/sent/paid/void; Mahngebühren (fee_amount_minor) | A | ja | Mahngebührenlogik vorhanden; offene Beträge | **Sofort nutzbar** (Anzahl, offene Summe) |
| **Zahlungen (Eingehende)** | ❌ Keine List-Page | ✅ finance_payments | – | Triggert Status auf Rechnungen | D | – | **Payments-Liste fehlt**; Export-Routen existieren | Seite nachziehen vor KPI |
| **Vendor Payment Runs** | ✅ /finance-core-vendor-payment-runs | ✅ vendor_payment_runs, executions | ✅ Create, Validate, Export, Approve, Manuell eingereicht | SEPA pain.001, Governance, Reconciliation, Finalization | A | ja | Kein echter Bank-Upload | **Sofort nutzbar** (bereits Reporting mit KPI-Karten) |
| **Vendor Payment Reporting** | ✅ /finance-core-vendor-payment-reporting | Aggregat-Service | Filter, KPIs | 20+ KPI-Aggregate, Lifecycle, Closure, Governance | A | ja | – | **Vorlage für Finance-Hauptseite** |
| **Dokumentketten** | ✅ document-operations-* | Dokument-Work-Queue | Lifecycle, SLA, Attachments | Chain-Enforcement, Compliance, Consequence | C | eingeschränkt | Komplex; Operations-Cockpit teilweise | Trend-KPIs möglich, aber aufwändig |
| **Document Registry** | ✅ /document-registry | Aggregiert finance.offers, finance_invoices, finance.dunning, etc. | Filter | Multi-Type-Aggregation | B | ja | Inkonsistenz finance vs. public | **Eingeschränkt nutzbar** |
| **Finance Audit** | ✅ /finance-core-audit | core.audit_logs | Filter | Entity-Type-Filter | B | keine | Audit-Log, keine Kennzahlen | Keine KPI-Quelle |
| **Partners / Sales / Documents (Group)** | ✅ Routen | – | – | – | D | – | Nur Text-Platzhalter, kein Inhalt | Erst wenn Unterbereiche gefüllt |
| **Projekt-Finance (Commercials)** | ✅ /projects/[id]/commercials | Subcontracts, BillingTriggers, Budget (Plus), Rechnungsvorschläge (Plus) | Links | Teilweise | C | eingeschränkt | Rechnungsvorschläge Plus-only; Projektkostenbasis unklar | Erst nach Kostenlogik stabilisieren |
| **Sequences, Sites, Tax, Templates, Custom Fields, Outbound** | ✅ | ✅ | CRUD | Konfiguration | B/C | keine | Konfiguration, keine Kennzahlen | Keine KPI-Quelle |

---

## 3. KPI-fähige Basis für Finance-Hauptseite

### Sofort sinnvoll

| Kennzahl | Quelle | Begründung |
|----------|--------|------------|
| Offene Ausgangsrechnungen (Anzahl) | finance_invoices status≠paid/void | Belastbar, Statuslogik vorhanden |
| Offene Ausgangsrechnungen (Summe) | finance_invoices total/total_cents | Berechnung vorhanden |
| Überfällige Rechnungen | finance_invoices + due_date | Fälligkeitslogik vorhanden |
| Vendor Payment Runs: Total, Finalized, Blocked, etc. | vendor-payment-run-reporting | Bereits 20+ KPI-Karten im Reporting |
| Mahnungen offen | finance.dunning_notices | Status, Summen, Gebühren |
| Angebote: Sent, Accepted | finance.offers | Status vorhanden |

### Erst später

| Kennzahl | Begründung |
|----------|------------|
| Projektgewinn / Projektkosten | Kosten-/Erlöslogik und Projekt-Budgetbasis noch nicht stabil |
| Mahngebühren-Summe | Nur wenn Gebührenlogik flächendeckend verifiziert |
| Cashflow | Keine klare Cashflow-Definition; Zahlungseingänge unvollständig (Payments-Liste fehlt) |
| Offene Posten (aggregiert) | Kein dedizierter Bereich; müsste aus Invoices + Dunning + Payments abgeleitet werden |
| Receipts / Expense Receipts Summen | Noch nicht belastbar |

### Jetzt gefährlich / verfrüht

| Kennzahl | Risiko |
|----------|--------|
| Cashflow-Trend | Unklare Definition, unvollständige Zahlungsdaten |
| Projekt-ROI | Fehlende Kostenbasis |
| „Alle offenen Posten“ ohne klare Definition | Inkonsistenz finance vs. public, Payments-Liste fehlt |

---

## 4. Risiken bei zu frühem Dashboard-Bau

| Risiko | Beschreibung |
|--------|--------------|
| **Inkonsistente Statuslogik** | Zwei Invoice-Systeme (finance_invoices vs. finance.invoices); Document Registry mischt beide |
| **Teilweise implementierte Zahlungsflüsse** | Payments-Liste fehlt; Zahlungseingänge nur über finance_payments Tabelle, keine UI |
| **Platzhalterseiten ohne belastbare Daten** | Partners, Sales, Documents als Group-Pages nur Text; Finance Overview nur Link-Karten |
| **Ungeklärte Summenlogik** | finance_invoices nutzt total/total_cents; finance.invoices nutzt total_*_minor; Konvertierung/Abgrenzung unklar |
| **Fehlende Projektkostenbasis** | Commercials/Budget/Rechnungsvorschläge Plus; Projektgewinn nicht berechenbar |
| **Unklare Cashflow-Definition** | Kein konsensierter Begriff; Eingangs- vs. Ausgangszahlungen nicht sauber getrennt |
| **Mahngebühren** | fee_amount_minor vorhanden, aber flächendeckende Nutzung ungeprüft |
| **i18n-Hardcodes** | Control-Page: „Dokumentenregister“, „Finanz-Audit“ hardcoded; sonst weitgehend i18n |

---

## 5. Handlungsempfehlung

### Vor einer Finance-Hauptseite stabilisieren

1. **Payments-Liste nachziehen**  
   Export-Routen existieren; Seite für `finance_payments` fehlt. Ohne sie ist „Zahlungseingänge“ nicht darstellbar.

2. **Invoice-System vereinheitlichen**  
   Klarheit: Welches System ist kanonisch? Document Registry sollte einheitlich auf eine Quelle zugreifen.

3. **Offene-Posten-Definition klären**  
   Was zählt als „offener Posten“? Invoice (sent, nicht paid) + Dunning + evtl. Credit Notes. Definition und Abfrage festlegen.

4. **Control-Page i18n**  
   Hardcodierte Labels ersetzen.

### Bereits für KPI-Karten verwendbar

- **Invoices:** Offene/überfällige Rechnungen, Summen
- **Vendor Payment Runs / Reporting:** Alle bereits vorhandenen KPI-Karten als Vorlage
- **Dunning:** Offene Mahnungen, Summen, Gebühren (mit Einschränkung)
- **Offers:** Anzahl nach Status

### Priorität für nächsten Umsetzungsblock

| Priorität | Maßnahme |
|-----------|----------|
| 1 | Payments-Liste implementieren |
| 2 | Invoice-System-Konsolidierung (Kanonisierung public vs. finance schema) |
| 3 | Finance-Hauptseite mit KPI-Karten (Vorbild: Vendor Payment Reporting) |
| 4 | Offene-Posten-Aggregation definieren und abfragen |
| 5 | Projekt-Finance (Kostenbasis) klären, falls KPI gewünscht |

---

## 6. Progress-Tracking (Audit-Pass)

| Item | Status |
|------|--------|
| Navigation geprüft | ✅ |
| UI geprüft | ✅ |
| Datenmodell geprüft | ✅ |
| Business-Logik geprüft | ✅ |
| KPI-Tauglichkeit bewertet | ✅ |
| Abschlussbewertung erstellt | ✅ |

**Fortschritt:** 100%

**Offene Punkte für spätere Schärfung:**

- Repo-Scan: Welche finance-Entities nutzen `finance`-Schema vs. `public`? Vollständige Liste erstellen.
- Terminal: `SELECT * FROM information_schema.tables WHERE table_schema IN ('finance','public') AND table_name LIKE '%finance%'` – finale Tabellen-Inventur.
- Bereiche noch unklar: Projekt-Commercials-Kostenfluss; Receipts/Expense-Receipts-Business-Logik-Detail.
