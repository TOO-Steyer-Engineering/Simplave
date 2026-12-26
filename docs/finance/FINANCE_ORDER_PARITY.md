# Finance Order Parity (P2)

**Version:** 2026-03-10

## Umgesetzte Maßnahmen

### 1. Permission-Migration
- Orders-Listenseite von Legacy-Rollen-Check auf `requireFinanceRead` umgestellt
- Konsistent mit allen anderen Finance-Seiten

### 2. Order-Detail-Seite (neu)
- `/dashboard/finance/finance-core-orders/[orderId]`
- Server Page mit `requireFinanceRead`, `hasAnyPermission`, `hasPermission`
- Client Component `OrderDetailClient` mit kanonischen Plattform-Komponenten

### 3. Shared Components Integration

| Komponente | Status | Bemerkung |
|-----------|--------|-----------|
| DocumentMetaSummary | ✅ Integriert | documentType="order" |
| DocumentStatusConsequences | ✅ Integriert | Order-Status |
| DocumentAuditTimeline | ✅ Integriert | buildTimelineEvents |
| DocumentRevisionSummary | ❌ N/A | Orders werden nicht revidiert |
| DocumentDeliverySummary | ❌ N/A | Kein Mail-Versand für Orders |
| DocumentMailHandoffStatus | ❌ N/A | Kein Mail-Versand für Orders |

## Parity-Checkliste Orders vs. Offers/Invoices

| Capability | Offers | Invoices | Orders | Begründung |
|-----------|--------|----------|--------|-----------|
| Detail-Seite | ✅ | ✅ | ✅ | Neu in P2 |
| Listen-Seite | ✅ | ✅ | ✅ | Bestehend, Permission aktualisiert |
| Permission Guards | ✅ | ✅ | ✅ | requireFinanceRead/Write/Manage |
| Meta Summary | ✅ | ✅ | ✅ | DocumentMetaSummary |
| Status Consequences | ✅ | ✅ | ✅ | DocumentStatusConsequences |
| Timeline | ✅ | ✅ | ✅ | DocumentAuditTimeline |
| Revision Summary | ✅ | ✅ | ❌ | Orders werden nicht revidiert |
| Delivery Summary | ✅ | ✅ | ❌ | Fachlich nicht anwendbar |
| Mail Handoff | ✅ | ✅ | ❌ | Fachlich nicht anwendbar |
| PDF Export | ✅ | ✅ | ❌ | Späterer Ausbau |
| Status-Aktionen im UI | ✅ | ✅ | ⚠️ | Status-Badge angezeigt, Aktions-Buttons bei Bedarf |

## Bewusst nicht anwendbare Capabilities

| Capability | Begründung |
|-----------|-----------|
| Revision-System | Orders werden einmal erstellt und durchlaufen open→completed/cancelled |
| Mail-Versand | Orders sind interne Dokumente, kein E-Mail-Versand |
| PDF-Export | Kann später ergänzt werden, wenn order_confirmation_pdf-Template existiert |

## Keine Migration erforderlich

P2 nutzt ausschließlich die bestehende `finance.orders`-Tabelle.
