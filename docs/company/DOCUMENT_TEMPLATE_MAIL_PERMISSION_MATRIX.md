# Document / Template / Mail Permission Matrix (D32)

**Version:** 2026-03-08

## Permission-Hierarchie

Bestehende Hierarchie wird beibehalten und erweitert:

| Bereich | read | write | manage |
|---------|------|-------|--------|
| Finance | `finance.read` | `finance.write` | `finance.manage` |
| Templates | – | `templates.use` | `templates.manage` |

`write` schließt `read` ein. `manage` schließt `write` und `read` ein.

## Aktions-Permission-Matrix

### Dokumentaktionen (Invoice / Offer)

| Aktion | Mindest-Permission | Zusätzliche Bedingung |
|--------|--------------------|-----------------------|
| Dokument anzeigen | `finance.read` | – |
| Dokument bearbeiten (draft) | `finance.write` | Status = draft |
| Statuswechsel: draft → sent | `finance.write` | – |
| Statuswechsel: sent → paid | `finance.manage` | – |
| Statuswechsel: → void | `finance.manage` | – |
| PDF-Export / Preview | `finance.read` | – |
| Print | `finance.read` | Status muss printable sein |
| Mail-Handoff auslösen | `finance.write` | Mail-Readiness muss erfüllt sein |
| Revision erzeugen | `finance.manage` | Dokument ist finalized |

### Template-Aktionen

| Aktion | Mindest-Permission | Core/Plus |
|--------|--------------------| ----------|
| Templates anzeigen | Auth | Core |
| Template erstellen/bearbeiten | `templates.manage` | Core |
| Template aktivieren | `templates.manage` | Core |
| Template archivieren | `templates.manage` | Core |
| Version erstellen | `templates.manage` | Core |
| Rendering-Einstellungen | `templates.manage` + `templates_plus` | Plus |
| Print-Check-Profile | `templates.manage` + `templates_plus` | Plus |
| Variable-Registry ansehen | Auth | Core |

### Mail-Aktionen

| Aktion | Mindest-Permission | Core/Plus |
|--------|--------------------| ----------|
| Mail-Settings verwalten | `settings.manage` | Core |
| Mail-Identitäten verwalten | `settings.manage` | Core |
| Provider-Verbindungen | `settings.manage` | Core |
| Outbound Messages ansehen | `finance.read` + `finance_plus` | Plus |

## Serverseitige Guards

**Pflicht:** Jede Aktion MUSS serverseitig geprüft werden. Client-seitige UI-Ausblendung allein reicht NICHT.

### Pattern

```typescript
// Server Page
await requireFinanceRead(supabase);
const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
const canManage = await hasPermission(supabase, "finance.manage");

// Server Action
export async function setInvoiceStatusPaid(invoiceId: string) {
  const supabase = await createClient();
  await requireFinanceManage(supabase); // serverseitig!
  // ... execution
}
```

## Offer-Seite: Migration von Rollen-Check zu Permission-Check

Die Offer-Detailseite nutzt aktuell einen direkten Rollen-Check statt `requireFinanceRead()`.
D32 stellt diese auf die bestehende Permission-Infrastruktur um.

## Core/Plus-Grenzen

- **Core:** CRUD für Templates, Basic Variables, Template Resolution, Document Execution Flow
- **Plus (templates_plus):** Rendering-Profile, Print-Check-Profile, erweiterte Variable-Registry
- **Plus (finance_plus):** Outbound Messages, E-Mail-Templates, Delivery-Events

## Approval-Workflow

Ein formaler Approval-Gate für Dokumente (z.B. 4-Augen-Prinzip) ist bewusst **kein Ziel von D32**.
Grund: Die bestehende Infrastruktur hat Approval-Workflows nur in HR (Leave/Payroll/Timetracking).
Ein Dokument-Approval-Workflow würde ein neues Subsystem erfordern und ist als Zukunftsthema dokumentiert.

## Nicht-Ziele

- Kein neues Rollen-System
- Kein Approval-Gate für Dokumente (bewusste Boundary)
- Keine neuen Permissions über die bestehenden hinaus, außer der Nutzung der bereits vorhandenen `templates.manage` und `templates.use`
