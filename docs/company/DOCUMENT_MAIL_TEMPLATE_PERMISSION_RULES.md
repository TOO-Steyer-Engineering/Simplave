# Document / Mail / Template Permission and Compliance Rules (D39)

**Version:** 2026-03-08

## Erweiterte Permission-Matrix (D39 – post D35-D38)

### Mail-Execution-Aktionen

| Aktion | Mindest-Permission | Zusätzliche Bedingung |
|--------|--------------------|-----------------------|
| Versand auslösen (queue) | `finance.write` | Handoff ready, Execution ready |
| Versand abbrechen (cancel) | `finance.write` | Status = queued oder draft_ready |
| Retry (transient failure) | `finance.write` | canRetry = true |
| Resend (permanent failure) | `finance.manage` | Manuelle Eskalation |
| Execution-Status einsehen | `finance.read` | – |

### Template-Lifecycle-Aktionen (D36)

| Aktion | Mindest-Permission | Zusätzliche Bedingung |
|--------|--------------------|-----------------------|
| Template erstellen/bearbeiten | `templates.manage` | Status = draft oder review_ready |
| Status → review_ready | `templates.manage` | Mindestens eine Version |
| Status → active | `templates.manage` | Readiness-Check bestanden |
| Status → deprecated | `templates.manage` | – |
| Status → archived | `templates.manage` | – |

### Rendering-Aktionen (D37)

| Aktion | Mindest-Permission | Zusätzliche Bedingung |
|--------|--------------------|-----------------------|
| Preview erzeugen | `finance.read` | – |
| PDF generieren | `finance.read` | Print-Check ohne Blocker |
| Print-Warnung übergehen | `finance.write` | Nur bei Warnungen, nicht Blockern |

## Approval-Konzept

- Sensitive Aktionen (Resend, Template-Aktivierung, Print-Override) werden über Permission-Guards geschützt
- Approval-Hooks: Funktionen prüfen Permission und geben typisiertes Ergebnis zurück
- Approval-State ist getrennt von Execution-State (kein Mixed State)
- Formaler Approval-Workflow (4-Augen-Prinzip) bleibt bewusstes Nicht-Ziel

## Non-Bypassable Invariants

| Invariante | Bypass-Schutz |
|-----------|---------------|
| Snapshot darf nicht nachträglich geändert werden | DB-Trigger, kein UPDATE-Recht |
| Template-Aktivierung nur nach Readiness-Check | App-Layer-Guard vor DB-Write |
| Mail-Versand nur nach Handoff-Ready | `buildDocumentMailHandoff()` prüft Voraussetzungen |
| Revision erfordert `finance.manage` | Server-Action-Guard |
| PDF-Erzeugung nur nach Print-Check | `getDocumentRenderPipeline()` |

## Pattern: Approval-Ready Guard

```typescript
export type ApprovalDecision = {
  allowed: boolean;
  requiredPermission: string;
  reason: string | null;
};

function checkApproval(permission: string, hasPermission: boolean, condition: boolean): ApprovalDecision {
  return {
    allowed: hasPermission && condition,
    requiredPermission: permission,
    reason: !hasPermission ? "insufficient_permission" : !condition ? "condition_not_met" : null,
  };
}
```
