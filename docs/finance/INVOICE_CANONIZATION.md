# Invoice Canonization – Easy_ERP

**Version:** 2026-03-23  
**Quelle:** `finance_payments_invoice_canonization_cursor.json` (Phase 2)

---

## Kanonische Entscheidung

**`public.finance_invoices` ist das kanonische Invoice-System** für den operativen Finanzfluss.

### Begründung

| Kriterium | public.finance_invoices | finance.invoices |
|-----------|--------------------------|-------------------|
| Haupt-UI (Liste, Detail) | ✅ `/dashboard/finance/invoices` | ❌ |
| PDF-Export | ✅ | ❌ |
| Mailto/Versand | ✅ | ❌ |
| Status-Actions (sent, paid, void) | ✅ | ❌ |
| Document Registry (Invoice-Type) | ✅ nutzt finance_invoices | ❌ |
| Company-Snapshot, Bank-Kontext | ✅ | ❌ |
| finance_payments (FK) | ✅ invoice_id → finance_invoices | ❌ |
| finance_invoice_items | ✅ | ❌ |

`finance.invoices` (Schema finance) wird ausschließlich von **finance-core-invoices** (`/dashboard/finance/finance-core-invoices`) genutzt – einer separaten Listen- und Detailseite mit anderem Datenmodell (total_net_minor, total_gross_minor, customers-Relation). Diese Seite ist fachlich als alternativer/legacy Pfad zu betrachten.

---

## Zentrale Lesepfade (kanonisch)

| Pfad | Datenquelle | Status |
|------|-------------|--------|
| `/dashboard/finance/invoices` (Liste) | public.finance_invoices | Kanonisch |
| `/dashboard/finance/invoices/[id]` (Detail) | public.finance_invoices | Kanonisch |
| Document Registry (type=invoice) | public.finance_invoices | Kanonisch |
| Invoice PDF Export | public.finance_invoices | Kanonisch |
| Invoice Mailto | public.finance_invoices | Kanonisch |
| Invoice Actions (CRUD, Status) | public.finance_invoices | Kanonisch |
| finance_payments.invoice_id | → public.finance_invoices | Kanonisch |
| Company Bank Usage (Rechnungen) | public.finance_invoices | Kanonisch |

---

## Nicht-kanonische Pfade (getrennt)

| Pfad | Datenquelle | Hinweis |
|------|-------------|---------|
| `/dashboard/finance/finance-core-invoices` | finance.invoices | Parallel-Implementierung; nicht für Registry/Exports verwendet |
| finance-core-invoices/[id] | finance.invoices | Eigenes Schema |

---

## Totals- und Status-Felder

### public.finance_invoices (kanonisch)

- **Totals:** `total`, `total_cents`, `subtotal_cents`, `tax_cents`
- **Status:** `draft`, `sent`, `paid`, `void`, `overdue` (berechnet)
- **Nummern:** `invoice_number` (via finance_next_invoice_number oder manuell)

### finance.invoices (nicht kanonisch)

- **Totals:** `total_net_minor`, `total_tax_minor`, `total_gross_minor`
- **Status:** `draft`, `sent`, `partial`, `paid`, `cancelled`

**Keine stillschweigende Vermischung** – Aggregationen und KPI-Quellen müssen sich auf eine Quelle festlegen. Für Finance-KPIs und Document Registry gilt: `public.finance_invoices`.

---

## Implementierungshinweise

- Neue Features, die Rechnungsdaten lesen, sollen `public.finance_invoices` verwenden.
- Document Registry liest bereits ausschließlich aus `finance_invoices` für den Invoice-Type und verlinkt auf `/dashboard/finance/invoices/[id]`.
- Eine spätere Konsolidierung von finance-core-invoices auf public.finance_invoices ist möglich, aber nicht Teil dieses Blocks.
