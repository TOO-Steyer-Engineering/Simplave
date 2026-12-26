# Future Finance Document Extension Contract (D45)

**Version:** 2026-03-09

## Zweck

Dieses Dokument definiert exakt, welche D1-D42 und D43-D45 Plattform-Surfaces ein neuer Finance-Dokumenttyp übernehmen MUSS.

## Pflicht-Surfaces für jeden neuen Finance-Dokumenttyp

### 1. Type Registration

| Schritt | Datei | Aktion |
|---------|-------|--------|
| ChainType registrieren | `src/lib/company/document-lifecycle.ts` | Typ zu `DocumentChainType` hinzufügen |
| Chain-Mapping | `src/lib/company/document-chain.ts` | Render-Output pro Lifecycle-Stage definieren |
| Consumer registrieren | `src/lib/company/effective-context.ts` | Consumer mit Snapshot-Policy definieren |
| i18n Labels | `src/i18n/messages/*.ts` (8 Sprachen) | Dokumenttyp-Name, Status-Labels |

### 2. Detail Page (Pflicht-Komponenten)

| Komponente | Import | Zweck |
|-----------|--------|-------|
| `DocumentMetaSummary` | `@/components/company/DocumentMetaSummary` | Legal Entity, Snapshot-Status |
| `DocumentStatusConsequences` | `@/components/company/DocumentStatusConsequences` | Auswirkungen des Status |
| `DocumentRevisionSummary` | `@/components/company/DocumentRevisionSummary` | Revision-Informationen |
| `DocumentDeliverySummary` | `@/components/company/DocumentDeliverySummary` | Delivery-Status |
| `DocumentAuditTimeline` | `@/components/company/DocumentAuditTimeline` | Timeline mit Events |

### 3. Server Page (Pflicht-Pattern)

```typescript
const supabase = await createClient();
await requireFinanceRead(supabase, "/dashboard?error=forbidden");
const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
const canManage = await hasPermission(supabase, "finance.manage");
```

### 4. Server Actions (Pflicht-Pattern)

```typescript
export async function setDocumentStatus(id: string, newStatus: string) {
  const supabase = await createClient();
  await requireFinanceWrite(supabase); // oder requireFinanceManage für kritische Übergänge
  // Bei finalisierenden Status-Wechseln:
  await buildCompanySnapshotForConsumer(supabase, "document_type", id);
  // DB-Update
}
```

### 5. Snapshot-Regeln

| Regel | Beschreibung |
|-------|-------------|
| Snapshot bei Finalisierung | `buildCompanySnapshotForConsumer()` bei Draft → Sent/Active |
| PDF nutzt Snapshot | `getSnapshotOrEffectiveContext()` für PDF-Export |
| Snapshot ist immutable | Kein nachträgliches Update |

### 6. Optional Surfaces (empfohlen)

| Surface | Wann verwenden |
|---------|---------------|
| `DocumentMailHandoffStatusComponent` | Wenn E-Mail-Versand relevant ist |
| `buildDocumentMailHandoff()` | Wenn Mail-Readiness angezeigt werden soll |
| `getDocumentExecutionDecision()` | Für konsistente Action-Entscheidungen |
| `DocumentMailExecutionSummary` | Bei aktivem Mail-Execution-Layer |

### 7. Export (wenn anwendbar)

| Anforderung | Pattern |
|------------|---------|
| Permission-Guard | `requireAnyPermissionOr403(supabase, ["finance.read", ...])` |
| Datenquelle | Snapshot wenn vorhanden, sonst Live-Daten |

### 8. Number Sequences (wenn anwendbar)

- `core.number_sequences` unterstützt beliebige `type`-Werte
- Sequence-Konfiguration unter `/settings/modules/finance/sequences`

## Checkliste für neue Dokumenttypen

- [ ] `DocumentChainType` erweitert
- [ ] Chain-Mapping definiert
- [ ] Consumer in `effective-context.ts` registriert
- [ ] i18n in 8 Sprachen
- [ ] Detail Page mit allen Pflicht-Komponenten
- [ ] Server Page mit Permission-Guards
- [ ] Server Actions mit Permission-Guards und Snapshot
- [ ] PDF-Export mit `getSnapshotOrEffectiveContext`
- [ ] Timeline via `buildTimelineEvents`
- [ ] Dokumentation in `docs/finance/`

## Erlaubte Abweichungen

Nicht jeder Finance-Dokumenttyp muss alle Surfaces nutzen. Erlaubte Einschränkungen:

| Abweichung | Bedingung |
|-----------|-----------|
| Kein Mail-Handoff | Dokumenttyp wird nie per E-Mail versendet |
| Kein PDF-Export | Dokumenttyp hat keine druckbare Darstellung |
| Kein Revision-System | Dokumenttyp ist einmal-final (z.B. Gutschrift) |
| Schmale Timeline | Dokumenttyp hat wenige Status-Übergänge |

Jede Abweichung MUSS in `FINANCE_DOCUMENT_TYPE_ALIGNMENT.md` dokumentiert werden.
