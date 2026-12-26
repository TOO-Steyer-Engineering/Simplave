# FBCP1 — Finance Budget vs. Actual Cash Payment Actual Mode

Umsetzung gemäß **FBCP1**-JSON: separater **Cash-Payment-Actual**-Modus für Budget vs. Actual und Plan-/Budget-Querverweise, ausschließlich auf Basis kanonischer `public.finance_payments`-Daten, explizit getrennt vom Modus „Rechnungsumsatz nach Ausstellungsmonat“ (FBAS1).

## 1. Kanonische Semantik „Cash payment actual“

| Aspekt | Definition |
|--------|------------|
| Quelle | Nur `public.finance_payments` |
| Eingeschlossener Status | `succeeded` (entspricht FPWP1 / operative Buchung) |
| Ausgeschlossene Status | `pending`, `failed`, `refunded` |
| Perioden-Bucket | `paid_at` im halb-offenen UTC-Fenster `[period_start 00:00:00.000Z, period_end_exclusive 00:00:00.000Z)` für den gewählten Kalendermonat |
| Betrag | `amount` (numeric Hauptwährung) → Minoreinheiten wie Planzeilen (`× 100`, gerundet) je `currency_code` |
| Ohne Buchungszeitpunkt | Zeilen mit `paid_at IS NULL` werden nicht gezählt |

## 2. Rechtsträger und Projekt

- **Rechtsträger:** Über `invoice_id` → `finance_invoices.location_id` → `locations.legal_entity_id` = gewählte Entität (gleiche Standortliste wie im Rechnungs-Ist-Modus).
- **Projekt (optional):** Über dieselbe Rechnung: `finance_invoices.project_id` muss dem gewählten Projektfilter entsprechen (bzw. alle Projekte, wenn kein Filter).
- **Einschränkung:** Zahlungen ohne `invoice_id` oder ohne passende Rechnung im Filter werden **nicht** zugeordnet (keine stillschweigende Heuristik).

## 3. UI-Modell

- **Ein GET-Parameter** `actualMode`: fehlt oder `invoice` → Rechnungs-Ist (unverändert FBAS1); `cash` → Cash-Modus.
- **Radiogruppe** auf `/dashboard/finance/budget-vs-actual` mit klar getrennten Bezeichnungen (i18n).
- **Plan / Budget:** Zwei Links — Standard (Rechnungsmodus) und expliziter Link mit `actualMode=cash`; bei Aufruf der Plan-Seite mit `actualMode=cash` bleibt dieser in den BvA-Links erhalten.

## 4. Keine Vermischung

- Keine gemeinsame „eine Zahl“ aus Rechnungs-Ist und Cash; Modi sind getrennt wählbar.
- Keine AP-, FEPR- oder Payroll-Logik in diesem Block.

## 5. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| Service | `src/lib/finance/budget-vs-actual-service.ts` |
| Finance BvA-UI | `src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx` |
| Plan-Budget-UI | `src/app/(main)/dashboard/finance/plan-budget/page.tsx` |
| Tests | `src/lib/finance/__tests__/budget-vs-actual-service.test.ts` |

## 6. Bezüge

- FPWP1: `docs/finance/FPWP1_FINANCE_PAYMENTS_WRITE_PATH_FOUNDATION.md`
- FBAX2: `docs/finance/FBAX2_FINANCE_BUDGET_VS_ACTUAL_AND_PLAN_ACTUAL_SOURCE_EXPANSION_ALIGNMENT.md`
- FBAS1: `docs/finance/FBAS1_FINANCE_BUDGET_VS_ACTUAL_FOUNDATION.md`

## 7. Verifikation

- `npm run lint`, `npm run build`
