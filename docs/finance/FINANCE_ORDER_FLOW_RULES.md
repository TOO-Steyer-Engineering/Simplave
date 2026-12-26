# Finance Order Flow Rules (D52)

**Version:** 2026-03-09

## Orders als Plattform-Dokumenttyp

| Eigenschaft | Wert |
|------------|------|
| `DocumentChainType` | `"order"` |
| Lifecycle Stages | `open`, `completed`, `cancelled` |
| DB-Tabelle | `finance.orders` |
| Snapshot | Bei Statuswechsel `open → completed` |

## Statuskette

```
open → completed
open → cancelled
```

## Capability-Matrix: Orders vs. Offers/Invoices

| Capability | Offers | Invoices | Orders |
|-----------|--------|----------|--------|
| Chain Context | ✅ | ✅ | ✅ |
| Provenance | – N/A | – N/A | – N/A |
| Snapshot | ✅ (bei sent) | ✅ (bei sent) | ✅ (bei completed) |
| Lifecycle Stage | ✅ | ✅ | ✅ |
| Versioning | ✅ | ✅ | – N/A (kein Revision-System) |
| Delivery | ✅ | ✅ | ⚠️ (optional, nicht primär) |
| Mail Handoff | ✅ | ✅ | ⚠️ (optional) |
| Execution Flow | bereit | bereit | bereit |
| Permissions | ✅ | ✅ | ✅ |
| Timeline | ✅ | ✅ | ✅ (wenn Detail-Page implementiert) |
| Batch Ops | ✅ | ✅ | ✅ |
| Render Pipeline | ✅ | ✅ | ⚠️ (bei PDF-Implementierung) |
| Print Check | ✅ | ✅ | ⚠️ (bei PDF-Implementierung) |
| Meta Summary | ✅ | ✅ | ✅ |

## Bewusste Einschränkungen

| Einschränkung | Begründung |
|-------------|------------|
| Kein Revision-System | Orders werden nicht revidiert |
| Mail-Handoff optional | Orders werden typischerweise nicht per E-Mail versendet |
| Kein PDF-Export | Detail-Page ist "Coming Soon", kein Export-Route |
| Keine eigene Timeline-UI | Erst bei Detail-Page-Implementierung |

## Registrierte Plattform-Einträge

- `DocumentChainType`: `"order"` ✅
- `DocumentLifecycleStage`: `"open"`, `"completed"`, `"cancelled"` ✅
- `effective-context.ts`: Consumer `"order_confirmation_pdf"` ✅
- `document-chain.ts`: Render-Mapping `order` ✅
- `DocumentMetaSummary`: `"order"` ✅
