# Document Operations and Backfill Rules (D33)

**Version:** 2026-03-08

## Zweck

Gezielte Admin-/Ops-Fähigkeiten für Betrieb, Migration, Repair und Support, ohne die Produktlogik zu zerfasern.

## Ops-Diagnostik (Read-only)

Bevor invasive Repair-Funktionen eingesetzt werden, muss der Zustand diagnostiziert werden.

### `diagnoseDocumentHealth()`

Prüft für ein einzelnes Dokument:

| Prüfung | Erwartung | Fehlerfall |
|---------|-----------|------------|
| `revision_number` | ≥ 1 | 0 oder null → Legacy |
| `is_current_revision` | true für aktives Dokument | false ohne Nachfolger → orphaned |
| `company_snapshot` | vorhanden bei finalem Status | null bei sent/paid/finalized → Lücke |
| `legal_entity_id` | vorhanden (optional) | null → kein Rechtsträger |
| Template aufgelöst | vorhanden | null → keine Vorlage |

### `batchDiagnoseDocuments()`

Batch-Diagnose über alle Invoices/Offers eines Tenants. Gibt aggregierte Statistiken zurück.

## Backfill-Regeln

| Feld | Backfill-Aktion | Idempotent |
|------|-----------------|------------|
| `revision_number` | SET 1 WHERE revision_number IS NULL OR revision_number = 0 | ✅ |
| `is_current_revision` | SET true WHERE is_current_revision IS NULL | ✅ |
| `company_snapshot` | KEIN automatischer Backfill – Snapshot muss zum Zeitpunkt der Finalisierung korrekt sein | – |

## Repair-Pfade

### Erlaubt (kontrolliert)

- `backfillRevisionDefaults()`: Setzt `revision_number = 1` und `is_current_revision = true` für Legacy-Dokumente
- `revalidateDeliveryReadiness()`: Prüft Delivery-Kontext aller offenen Dokumente erneut

### Nicht erlaubt (bewusst)

- Nachträgliches Erzeugen von Snapshots für bereits finale Dokumente
- Änderung von `parent_document_id` bestehender Revisionen
- Massenänderung von Status ohne Einzeldokumentation

## Support-Fehlerbilder

| Fehlerbild | Diagnose | Lösung |
|------------|----------|--------|
| Dokument ohne Snapshot trotz Status "sent" | Legacy-Fall | Anzeige als "Legacy" in UI, kein nachträglicher Snapshot |
| revision_number = 0 | Altdaten vor D20-Migration | `backfillRevisionDefaults()` |
| Kein Template aufgelöst | Keine aktive Vorlage für diesen Dokumenttyp | Template erstellen und aktivieren |
| Mail-Handoff "not_ready" | Fehlende Voraussetzungen | Blocker in der UI prüfen und beheben |

## Admin-Ansicht

Die bestehenden Detailseiten zeigen über `DocumentMetaSummary`, `DocumentRevisionSummary`, `DocumentDeliverySummary`, `DocumentAuditTimeline` und `DocumentMailHandoffStatus` bereits alle diagnostisch relevanten Informationen an.

Zusätzliche Admin-only Diagnostik kann über `diagnoseDocumentHealth()` aufgerufen werden.
