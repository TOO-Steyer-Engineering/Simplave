# Document Template Area Integration Rules (D29)

**Version:** 2026-03-08

## Zielbild

Der bestehende Template-Bereich (`/settings/templates/*`) wird verbindlich mit der Company/Document-Architektur (D1–D27) verbunden:

- Template Library zeigt Scope, Document Type, Legal Entity und Aktivstatus konsistent an.
- Variables/Data-Source-Registry nutzt den bestehenden Effective Context und Company Defaults Resolver.
- Print-Check nutzt Snapshot-, Template-, Legal-Entity- und Delivery-Regeln.

## Template-Auflösung

**Source of Truth:** `src/lib/templates/resolve-template.ts` (D15)

Auflösungsreihenfolge:
1. Explizite Template-ID → direkte Zuordnung
2. Legal-Entity-spezifisches Template → `scope = legal_entity_specific`, `status = active`
3. Tenant-Default → `scope = tenant_default`, `status = active`
4. `null` → kein Template gefunden

**Integration in Document Chain:** `src/lib/company/document-chain.ts` ruft `resolveTemplate()` über `resolveDocumentTemplate()` auf.

## Variables / Data Source Registry

Die bestehende Variables-Seite (`/settings/templates/variables`) wird an folgende Datenquellen angebunden:

| Variable-Prefix | Quelle | Library |
|-----------------|--------|---------|
| `company.branding.*` | `company_branding` | `resolveBrandingVars.ts` |
| `company.*` | `getCompanyDefaults()` / `getEffectiveCompanyContext()` | `defaults.ts` / `effective-context.ts` |
| `template.*` | Template-Metadaten | `resolveBrandingVars.ts` |
| `document.*` | Dokument-Kontext (ID, Nummer, Status) | `document-chain.ts` |

Keine neuen parallelen Variable-Resolver erstellen. Bestehende `interpolateTokens()` und `resolveBrandingVar()` werden erweitert.

## Print-Check Integration

Print-Check prüft vor Render/Send:

| Prüfung | Source of Truth |
|---------|-----------------|
| Snapshot vorhanden (bei snapshot-pflichtigem Status) | `isSnapshotRequiredForDocumentStatus()` |
| Template aufgelöst | `resolveTemplate()` |
| Legal Entity zugeordnet | `resolveDocumentLegalEntity()` |
| Delivery-Readiness | `validateDocumentDeliveryContext()` |
| Mail-Handoff-Readiness | `buildDocumentMailHandoff()` |

## Scope-Regeln

- `tenant_default`: Für alle Dokumente des Dokumenttyps im Tenant.
- `customer_override`: Für Dokumente eines bestimmten Kunden (zukünftig).
- `legal_entity_specific`: Für Dokumente, die einem bestimmten Rechtsträger zugeordnet sind.

## Core/Plus-Grenze

- **Core:** Template Library (CRUD, Scope, Document Type), Template Resolution, Basic Variables
- **Plus:** Rendering Settings, Print-Check Profiles, erweiterte Variable-Registry

## Boundaries

- Template-Verwaltung bleibt unter `/settings/templates/`.
- Template-Auflösung bleibt in `src/lib/templates/resolve-template.ts`.
- Document Chain bleibt Source of Truth für kontextbezogene Template-Auflösung.
- Keine Template-Render-Logik in Document Detail-Seiten duplizieren.
