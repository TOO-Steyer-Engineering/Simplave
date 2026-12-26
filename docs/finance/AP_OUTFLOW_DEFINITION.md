# AP Outflow – Trennung Bestand / Plan / Ausführung / Spesen

**Version:** 2026-03-26  
**Code:** `src/lib/finance/ap-outflow-rules.ts`

---

## 1. Ziel

Stabile **finanzielle Konzepte**, die **nicht** zu einem gemischten „Zahlungs-KPI“ verschmolzen werden:

1. **AP-Bestand** (Verbindlichkeit gegenüber Lieferanten)
2. **Geplante** Auszahlung (Zahlungslauf-Prozess, noch nicht ausgeführt)
3. **Ausgeführte** Auszahlung (Bankbewegung im Lauf-Kontext)
4. **Ausgabenbelege** (Nachweis / Kostenaufnahme)
5. **Zahlungsbestätigungen** im Kunden-/Rechnungskontext (kein Lieferanten-Cash-Out-KPI)
6. **Ausgeschlossen / nicht klassifiziert** (fehlgeschlagen, storniert, …)

---

## 1.1 UI-Bezug (Kurz)

Vendor Payment Runs und das Reporting dazu sind **Prozess**-Flächen; die AP-Operations-Worklist (`finance-core-accounts-payable`) bleibt **Bestand**. `AP_LIABILITIES_STEERING_PHASE_1.md` beschreibt die Steering-Oberfläche getrennt.

---

## 2. Domänen-Zuordnung (Tabelle → primäres Konzept)

| Quelle | Primäres Konzept |
|--------|-------------------|
| `public.finance_accounts_payable` | `ap_stock` |
| `public.vendor_payment_runs` / `public.vendor_payment_run_items` | `planned_payment` / `executed_payment` (zeilenweise, siehe unten) |
| `finance.expense_receipts` | `expense_evidence` |
| `payment_confirmations` (Kundenkontext) | `non_ap_payment_confirmation` |
| `public.finance_payments` (falls im AR-Kontext genutzt) | `excluded_or_unclassified` für **Vendor-AP-Outflow** |

---

## 3. Vendor Payment Run Items (Zeilenlogik)

`execution_status` auf Item-Ebene (`pending`, `submitted`, `executed`, `failed`, `reversed`):

- `pending` / `submitted` → **geplant** (`planned_payment`)
- `executed` → **ausgeführt** (`executed_payment`)
- `failed` / `reversed` → **excluded_or_unclassified** (kein belastbarer Plan-/Ausführungs-KPI ohne weitere Regel)

Run-Ebene (`execution_status`: `not_submitted`, `submitted`, `partially_executed`, `executed`, …): aggregierter Prozessstatus, **kein** Ersatz für AP-Bestand.

---

## 4. Geplanter Auszahlungsbedarf (`planned_outflow`)

- **Kein** Synonym für „offene Verbindlichkeiten“.
- **Quelle:** Positionen in Zahlungsläufen, die noch nicht ausgeführt sind (`execution_status` `pending` / `submitted`).
- **Prozessfenster:** Zeilen, deren **`vendor_payment_run_items.created_at`** (UTC) in `processFrom`–`processTo` liegt. Das ist **nicht** dasselbe wie ein Filter nach Ausführung (`executed_at` ist für pending/submitted typischerweise leer).
- **Lücke:** Ohne Lauf erfasste Bankzahlungen sind hier **nicht** vollständig abgebildet — bewusst in `AP_KPI_DEFINITIONS.md` dokumentiert.

---

## 5. Ausgeführter Auszahlungsausgang (`executed_outflow`)

- **Quelle:** Ausführung auf `vendor_payment_run_items` (Status `executed`).
- **Prozessfenster:** **`executed_at`** (UTC) innerhalb von `processFrom`–`processTo`.
- **Lücke:** Zahlungen außerhalb von Läufen fehlen in diesem Scope.

Details zu Zeitankern: `CASH_FLOW_FOUNDATION.md`.

---

## 6. Erfasste Ausgaben (`expenses_recorded`)

- **Quelle:** `finance.expense_receipts` (typisch `expense_date`).
- **Nicht** automatisch Verbindlichkeit; optionales `vendor_id` ist nur Stammdaten-Hilfe, kein AP-Bestand.

---

## 7. Warum keine Vermischung?

- **KPI-Drift** entsteht, wenn Run-Summen als „offene AP“ interpretiert werden oder Spesen als Verbindlichkeit gelten.
- Steering Phase 1 baut auf diesem Dokument **und** auf dem KPI-Katalog auf; Regeln müssen nicht neu erfunden werden.

---

## 8. Referenzen

- `AP_KPI_DEFINITIONS.md`
- `AP_DOMAIN_RULES.md`
- `CASH_FLOW_FOUNDATION.md` (Zeitanker Prozessfenster)
