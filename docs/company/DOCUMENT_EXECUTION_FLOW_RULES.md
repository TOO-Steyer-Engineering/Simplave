# Document Execution Flow Rules (D31)

**Version:** 2026-03-08

## Zweck

Definiert die erlaubten Nutzerwege für Save, Preview, Print und Send als einheitlichen, nachvollziehbaren Execution-Flow für Offer und Invoice.

## Aktions-Matrix

Vor jeder Aktion wird zentral geprüft:

| Aktion | Allowed | Blocked | Warning | Creates Snapshot | Requires Revision | Hands off to Mail |
|--------|---------|---------|---------|------------------|-------------------|--------------------|
| **Save** | draft, request | sent, paid, void, finalized | – | nein | nein | nein |
| **Preview** | alle Status | – | kein Template → Warnung | nein | nein | nein |
| **Print** | sent, finalized, paid, accepted | draft, void, rejected | kein Snapshot → Warnung | nein | nein | nein |
| **Send** | draft, request | void, rejected, paid | Status-Konsequenzen | ja (bei Statuswechsel) | bei finalized/paid | ja |

## Decision Layer

`getDocumentExecutionDecision()` liefert für jede Aktion:

```typescript
{
  action: "save" | "preview" | "print" | "send";
  allowed: boolean;
  blocked: boolean;
  blockerReasons: string[];
  warnings: string[];
  createsSnapshot: boolean;
  requiresRevision: boolean;
  handsOffToMail: boolean;
}
```

## Statusabhängige Regeln

### Draft / Request
- Save: ✅ erlaubt
- Preview: ✅ erlaubt (Live-Kontext)
- Print: ❌ nicht final → blockiert
- Send: ✅ erlaubt → erzeugt Snapshot, Statuswechsel zu "sent"

### Sent
- Save: ❌ edit-gesperrt
- Preview: ✅ erlaubt (Snapshot-Kontext)
- Print: ✅ erlaubt
- Send: ❌ bereits versendet

### Finalized / Paid
- Save: ❌ edit-gesperrt, Revision erforderlich
- Preview: ✅ erlaubt (Snapshot-Kontext)
- Print: ✅ erlaubt
- Send: ❌ bereits final

### Void / Rejected
- Save: ❌ ungültig
- Preview: ✅ erlaubt (historisch)
- Print: ❌ ungültig
- Send: ❌ ungültig

## Konsistenz

- Offer und Invoice verwenden denselben Execution-Flow.
- Die Decision-Layer prüft alle Voraussetzungen zentral.
- UI-Seiten zeigen nur die Aktionen an, die `getDocumentExecutionDecision()` als `allowed` markiert.
- Blocker werden vor Ausführung sichtbar angezeigt.

## Boundaries

- Save/Preview/Print werden komplett vom Document-Strand abgedeckt.
- Send triggert Handoff an den Mail-Bereich (D28).
- Actual mail execution bleibt außerhalb des Document-Strands.
