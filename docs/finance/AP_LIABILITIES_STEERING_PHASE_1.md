# AP / Liabilities Steering — Phase 1 (Produktvertrag)

**Version:** 2026-03-29  
**Route:** `/dashboard/finance/ap-liabilities-steering`  
**Code:** `src/lib/finance/ap-liabilities-steering-service.ts`, `ap-liabilities-steering-query.ts`

---

## 1. Zweck

Erste **sichtbare** Finance-Steering-Oberfläche für **Lieferanten-Verbindlichkeiten** und verwandte Themen, **ohne** die im KPI-Layer festgelegten Quellgrenzen zu verwischen.

## 1.1 Querverweise (Governance-Scope)

Ein **separater** Finance-Block **Compliance / Governance / Auditability** hat eigenen Phase-0-Alignment-Vertrag (`FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md`); Steering **ersetzt** nicht den Vendor-Payment-Freigabepfad und bleibt **Bestand vs. Prozess** getrennt. **Phase-1-Umsetzung** Vendor-Payment-Governance (Execution-Guards, UI): `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md`.

---

## 2. Module und Datenquellen

| UI-Block | Quelle(n) | Semantik |
|----------|-----------|----------|
| KPI-Kacheln (offen, heute fällig, überfällig, noch nicht fällig) | `public.finance_accounts_payable` über `accounts-payable-service` | **Bestand** zum Stichtag `asOf` |
| Aging | dieselbe AP-Quelle | **Bestand**, Buckets wie `reduceAccountsPayableAgingSummary` |
| Geplanter Auszahlungsbedarf | `public.vendor_payment_run_items` (`pending` / `submitted`) | **Prozess**, kein AP-Bestand |
| Ausgeführte Zahlungsausgänge | `public.vendor_payment_run_items` (`executed`, `executed_at` im Fenster `procFrom`–`procTo`) | **Prozess**, nur Laufausführung |
| Erfasste Ausgaben | `finance.expense_receipts` (`expense_date` im Fenster, nicht `void`) | **Ausgabenbeleg**, kein AP-Bestand |

`finance_payments` und **Payment Confirmations** erscheinen **nicht** in diesen Modulen.

---

## 2.1 Abgrenzung zu Operations-Worklists

Die Routen **AP-Liste** (`/dashboard/finance/finance-core-accounts-payable`) und **Lieferantenzahlungsläufe** (`/dashboard/finance/finance-core-vendor-payment-runs`) bleiben eigenständige Operations-Einstiege; Steering **ersetzt** sie nicht und **vermischt** keine KPI ohne die oben genannte Quellenmatrix.

---

## 3. Filter

- **`asOf`:** Stichtag für AP-Bestand (Fälligkeit vs. Datum).  
- **`procFrom` / `procTo`:** Fenster für **Läufe** und **Spesen** (nicht für AP-Slices; dort gilt `asOf`).  
- **`vendorId`:** Lieferant — auf AP, Laufpositionen (`payee_vendor_id`) und Spesen (`vendor_id`, falls gesetzt).  
- **`legalEntityId`:** Rechtseinheit — AP und Spesen (wo Spalte vorhanden).  
- **`apStatus`:** nur **AP-Belegstatus**, keine Run-/Spesen-Status.

Globale Filter werden **nicht** als überall gleichwirkend dargestellt: das Formular benennt die Geltung pro Feld.

---

## 4. Bewusste Grenzen (Phase 1)

- Kein **Cash-In vs. Cash-Out**-Vergleich, keine **Forderungs- vs. Verbindlichkeits**-Matrix.  
- Keine **Prognose**, **Szenarien**, **gespeicherten Ansichten**.  
- **Ausgeführte Ausgänge:** nur Zahlungen, die als **ausgeführte Laufpositionen** erfasst sind; andere Bankzahlungen sind **nicht** abgebildet.  
- **Geplant:** alle noch nicht ausgeführten relevanten Laufpositionen (ohne zusätzliches Datumsfenster auf Postenebene in v1 — Summe kann historische offene Posten enthalten).

---

## 5. Referenzen

- `AP_KPI_DEFINITIONS.md`, `AP_OUTFLOW_DEFINITION.md`, `AP_DOMAIN_RULES.md`
