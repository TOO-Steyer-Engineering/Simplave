# Finance Document Rollout Matrix (D43)

**Version:** 2026-03-09

## Legende

| Status | Bedeutung |
|--------|-----------|
| ✅ Complete | Nutzt Plattform-Capability korrekt |
| ⚠️ Partial | Teilweise integriert, Lücken identifiziert |
| ❌ Legacy | Nutzt lokale/alte Logik statt Plattform |
| – N/A | Nicht anwendbar für diesen Touchpoint |

## Invoice Touchpoints

| Touchpoint | Chain | Prov. | Snapshot | Lifecycle | Version | Delivery | Handoff | ExecFlow | Perms | Timeline | BatchOps | Render | PrintChk | Meta |
|------------|-------|-------|----------|-----------|---------|----------|---------|----------|-------|----------|----------|--------|----------|------|
| InvoiceDetailClient | – N/A | – N/A | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | – N/A | – N/A | – N/A | ✅ |
| Invoice Server Page | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | ✅ |
| Invoice Actions (status) | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | ⚠️ | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A |
| Invoice Actions (CRUD) | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | ⚠️ | – N/A | – N/A | – N/A | – N/A | – N/A |
| Invoice PDF Export | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A | ⚠️ | – N/A | – N/A | ⚠️ | ⚠️ | – N/A |
| Invoice Mailto | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | ❌ | – N/A | ❌ | – N/A | – N/A | – N/A | – N/A | – N/A |
| Invoice List Page | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A |
| Invoice CSV/Excel Export | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A |

## Offer Touchpoints

| Touchpoint | Chain | Prov. | Snapshot | Lifecycle | Version | Delivery | Handoff | ExecFlow | Perms | Timeline | BatchOps | Render | PrintChk | Meta |
|------------|-------|-------|----------|-----------|---------|----------|---------|----------|-------|----------|----------|--------|----------|------|
| OfferDetailClient | – N/A | – N/A | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | – N/A | – N/A | – N/A | ✅ |
| Offer Server Page | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | ✅ |
| Offer Actions (status) | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | ⚠️ | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A |
| Offer List Page | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | ✅ | – N/A | – N/A | – N/A | – N/A | – N/A |
| Offer PDF Export | ❌ fehlt | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A | – N/A |

## Admin/Support Touchpoints

| Touchpoint | Perms | Plattform-Nutzung | Status |
|-----------|-------|-------------------|--------|
| Finance Audit Page | ❌ Rollen-Check | Kein DocumentAuditTimeline | Legacy |
| Finance Outbound Page | ❌ Rollen-Check | Kein MailExecution-Integration | Legacy |
| Finance Email Logging Settings | – N/A | Standalone Settings | ✅ |
| Finance Sequences Settings | ❌ Rollen-Check | Standalone Settings | Partial |
| Finance Invoicing Settings | – N/A | Platzhalter | – N/A |

## Identifizierte Gaps (zu schließen in D43)

| # | Gap | Touchpoint | Maßnahme |
|---|-----|-----------|----------|
| 1 | Finance Audit Page: Rollen-Check statt Permission | Audit Page | → `requireFinanceRead` |
| 2 | Finance Outbound Page: Rollen-Check statt Permission | Outbound Page | → `requireFinanceRead` |
| 3 | Finance Sequences Page: Rollen-Check statt Permission | Sequences Page | → `requireFinanceRead` |
