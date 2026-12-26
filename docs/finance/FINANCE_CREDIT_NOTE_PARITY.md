# Finance Credit Note Parity (P3)

**Version:** 2026-03-10

## Umgesetzte Maßnahmen

### 1. DB-Migration
- `supabase/migrations/20260310120000_finance_credit_notes.sql`
- Tabelle `finance.credit_notes` mit RLS, Tenant-Isolation
- Status-Constraint: `draft`, `finalized`, `void`
- Referenz auf `finance.invoices` (optional)

### 2. Listen-Seite
- `/dashboard/finance/finance-core-credit-notes`
- `requireFinanceRead` Permission Guard
- Filter: Suche, Status
- Statusfarben und -labels

### 3. Detail-Seite
- `/dashboard/finance/finance-core-credit-notes/[creditNoteId]`
- Server Page mit `requireFinanceRead`, `hasAnyPermission`, `hasPermission`
- Client Component mit kanonischen Plattform-Komponenten

### 4. Shared Components Integration

| Komponente | Status | Bemerkung |
|-----------|--------|-----------|
| DocumentMetaSummary | ✅ Integriert | documentType="credit_note" |
| DocumentStatusConsequences | ✅ Integriert | draft/finalized/void |
| DocumentAuditTimeline | ✅ Integriert | buildTimelineEvents |
| DocumentRevisionSummary | ❌ N/A | Einmal-final |
| DocumentDeliverySummary | ❌ Optional | Bei Bedarf aktivierbar |
| DocumentMailHandoffStatus | ❌ Optional | Bei Bedarf aktivierbar |

## Parity-Checkliste Credit Notes vs. Invoices

| Capability | Invoices | Credit Notes | Begründung |
|-----------|----------|-------------|-----------|
| Listen-Seite | ✅ | ✅ | Neu in P3 |
| Detail-Seite | ✅ | ✅ | Neu in P3 |
| Permission Guards | ✅ | ✅ | requireFinanceRead/Write/Manage |
| Meta Summary | ✅ | ✅ | DocumentMetaSummary |
| Status Consequences | ✅ | ✅ | DocumentStatusConsequences |
| Timeline | ✅ | ✅ | DocumentAuditTimeline |
| Revision Summary | ✅ | ❌ | Einmal-final |
| Mail Handoff | ✅ | ⚠️ | Optional, bei Bedarf |
| PDF Export | ✅ | ⚠️ | Template-Pipeline bereit |
| Snapshot | ✅ | ✅ | company_snapshot Feld vorhanden |
| DB-Tabelle | ✅ | ✅ | finance.credit_notes |

## Fachliche Unterschiede zu Invoices

| Aspekt | Invoice | Credit Note |
|--------|---------|-------------|
| Betragsrichtung | Forderung (+) | Gutschrift (−) |
| Statuskette | draft → sent → paid → void | draft → finalized → void |
| Revision | Ja | Nein (einmal-final) |
| Bezug | – | Optional: invoice_id |
| Nummernkreis | Rechnungsnummer | Gutschriftsnummer |
