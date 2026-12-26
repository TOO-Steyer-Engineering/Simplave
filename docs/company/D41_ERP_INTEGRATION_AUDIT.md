# D41 ERP Integration Audit

**Version:** 2026-03-08

## Aligned Integrations (nutzen Shared Platform)

| Touchpoint | Shared Libraries |
|-----------|-----------------|
| InvoiceDetailClient – Timeline | `DocumentAuditTimeline`, `buildTimelineEvents` |
| OfferDetailClient – Timeline | `DocumentAuditTimeline`, `buildTimelineEvents` |
| InvoiceDetailClient – Delivery/Handoff | `buildDocumentDeliveryContext`, `buildDocumentMailHandoff`, `DocumentMailHandoffStatusComponent` |
| OfferDetailClient – Delivery/Handoff | `buildDocumentDeliveryContext`, `buildDocumentMailHandoff`, `DocumentMailHandoffStatusComponent` |
| Invoice/Offer Detail – Meta/Revision/Status | `DocumentMetaSummary`, `DocumentRevisionSummary`, `DocumentStatusConsequences` |
| Invoice/Offer – Snapshot bei Statuswechsel | `buildCompanySnapshotForConsumer` |
| Template Variables Page | `DOCUMENT_VARIABLE_REGISTRY` aus `document-template-integration` |
| Template Preview PDF | `getEffectiveCompanyContext`, `interpolateTokens`, `resolveCompanyVariable` |

## Non-Aligned Integrations (lokale Logik)

| Touchpoint | Lokale Logik | Risiko |
|-----------|-------------|--------|
| Invoice PDF Export | Eigene pdf-lib-Logik, nutzt nicht Template-Pipeline | Mittel – konsistent über Snapshot, aber kein Template |
| Mailto Route | Lokal: BCC aus tenant_settings, Log in finance_invoice_email_logs | Gering – bestehender Legacy-Flow |
| Finance Audit Log Page | Direkte audit_logs-Abfrage | Gering – eigenständiger Bereich |
| Finance Plus Outbound Page | Lokale Anzeige von outbound_messages | Gering – readonly |
| Template Library CRUD Actions | Direkte Supabase-Queries | Gering – Standard-CRUD |

## Local Shortcuts to Remove Later

| Shortcut | Beschreibung | Cleanup-Phase |
|----------|-------------|---------------|
| `listInvoiceEmailLogs` in actions.ts | Funktion existiert, keine UI-Anbindung | D42 |
| `DocumentMailExecutionSummary` | Komponente erstellt (D35), nicht in Pages integriert | Zukünftig bei Mail-Execution-Aktivierung |

## Unused Shared Libraries (vorhanden, nicht genutzt)

| Library | Grund |
|---------|-------|
| `document-chain.ts` | Nur indirekt über `document-render-pipeline` |
| `document-render-pipeline.ts` | PDF-Routen nutzen eigene Logik |
| `template-lifecycle.ts` (D36) | Template-CRUD nutzt direkte DB-Queries |
| `resolve-template.ts` | Nur über `document-chain` |
| `mail-execution.ts` (D35) | Kein Execution-Backend aktiv |

## Integration-Entscheidung

Die ungenutzten Libraries sind **Infrastruktur-Vorbereitung** für zukünftige Features (Mail-Execution-Backend, Template-Lifecycle-UI, zentrale Render-Pipeline). Sie sind korrekt implementiert und getestet, werden aber erst produktiv, wenn die entsprechenden Features aktiviert werden.

Kein Zwang zur sofortigen Integration – die Libraries stehen bereit.
