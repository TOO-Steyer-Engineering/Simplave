# Finance Document End-to-End Flows (D44)

**Version:** 2026-03-09

## Invoice Lifecycle (End-to-End)

### 1. Draft → Erstellung
```
User Action: "Neue Rechnung erstellen"
→ FinanceInvoicesClient → createDraftInvoice (actions.ts)
  → Supabase: insert finance_invoices (status: draft)
  → resolveInvoiceLegalEntityAssignment() → Legal Entity zuweisen
  → Redirect → Invoice Detail
```

### 2. Draft → Bearbeitung
```
User Action: Items hinzufügen/bearbeiten/löschen
→ InvoiceDetailClient (canWrite = true, status = draft)
  → addInvoiceItem / updateInvoiceItem / removeInvoiceItem
  → Rechnungsnummer zuweisen (InvoiceNumberingButton → assignInvoiceNumber)
```

**Platform-Surfaces:**
- `DocumentMetaSummary`: Legal Entity, Snapshot-Status
- `DocumentStatusConsequences`: Auswirkungen des aktuellen Status
- `DocumentRevisionSummary`: Revision-Informationen

### 3. Draft → Sent (Versand)
```
User Action: "Send" Button (canWrite = true)
→ InvoiceDetailClient → handleSend()
  → setInvoiceStatusSent(invoiceId) [Server Action]
    → requireFinanceWrite(supabase) [Permission-Guard]
    → buildCompanySnapshotForConsumer(supabase, "invoice", invoiceId) [Snapshot]
    → RPC: finance_set_invoice_status(id, "sent") [DB-Status]
  → Reload
```

**Platform-Surfaces:**
- `DocumentDeliverySummary`: Delivery-Kanal, Snapshot-Status
- `DocumentMailHandoffStatusComponent`: Mail-Readiness-Status
- `DocumentAuditTimeline`: Timeline-Eintrag "sent" + "snapshot_created"

### 4. Sent → Paid
```
User Action: "Mark Paid" Button (canManage = true)
→ InvoiceDetailClient → handleMarkPaid()
  → setInvoiceStatusPaid(invoiceId) [Server Action]
    → requireFinanceManage(supabase) [Permission-Guard]
    → RPC: finance_set_invoice_status(id, "paid")
  → Reload
```

### 5. → Void (Stornierung)
```
User Action: "Void" Button (canManage = true, confirm-Dialog)
→ InvoiceDetailClient → handleVoid()
  → setInvoiceStatusVoid(invoiceId) [Server Action]
    → requireFinanceManage(supabase) [Permission-Guard]
    → RPC: finance_set_invoice_status(id, "void")
  → Reload
```

### 6. PDF Export
```
User Action: "PDF" Link
→ /invoices/[invoiceId]/export.pdf/route.ts [GET]
  → getSnapshotOrEffectiveContext(supabase, "invoice", invoiceId) [Snapshot]
  → pdf-lib: PDF generieren mit Snapshot-Daten
  → Response: PDF-Datei
```

### 7. History / Timeline
```
Automatisch auf Detail-Seite:
→ buildTimelineEvents({
    createdAt, status, sentAt, snapshotPresent, revisionNumber,
    parentDocumentId, legalEntityName, communicationEvents?
  })
→ DocumentAuditTimeline: Chronologische Event-Liste
```

---

## Offer Lifecycle (End-to-End)

### 1. Draft → Erstellung
```
User Action: "Neues Angebot erstellen"
→ OfferListClient → Server Action
  → Supabase: insert finance.offers (status: draft)
  → Redirect → Offer Detail
```

### 2. Draft → Sent (Versand)
```
User Action: "Send" Button (canWrite = true)
→ OfferDetailClient → handleSend()
  → setOfferStatusSent(offerId) [Server Action]
    → requireFinanceWrite(supabase) [Permission-Guard]
    → buildCompanySnapshotForConsumer(supabase, "offer", offerId) [Snapshot]
    → DB: update finance.offers (status: sent, sent_at)
  → Reload
```

**Platform-Surfaces:**
- `DocumentMetaSummary`, `DocumentRevisionSummary`, `DocumentStatusConsequences`
- `DocumentDeliverySummary`, `DocumentMailHandoffStatusComponent`
- `DocumentAuditTimeline`

### 3. Sent → Accepted
```
User Action: "Accept" Button (canManage = true)
→ OfferDetailClient → handleAccept()
  → setOfferStatusAccepted(offerId) [Server Action]
    → requireFinanceManage(supabase) [Permission-Guard]
    → DB: update finance.offers (status: accepted)
  → Reload
```

### 4. Sent → Rejected
```
User Action: "Reject" Button (canManage = true, confirm-Dialog)
→ OfferDetailClient → handleReject()
  → setOfferStatusRejected(offerId) [Server Action]
    → requireFinanceManage(supabase) [Permission-Guard]
    → DB: update finance.offers (status: rejected)
  → Reload
```

---

## Decision-Layer Konsistenz

| Aktion | Permission | Snapshot | Execution-Flow | Timeline |
|--------|-----------|----------|----------------|----------|
| Invoice: Draft → Sent | `finance.write` | ✅ erzeugt | bereit (D31) | ✅ sent + snapshot_created |
| Invoice: → Paid | `finance.manage` | – | bereit (D31) | ✅ status_changed |
| Invoice: → Void | `finance.manage` | – | bereit (D31) | ✅ status_changed |
| Invoice: PDF Export | Auth | ✅ genutzt | – | – |
| Offer: Draft → Sent | `finance.write` | ✅ erzeugt | bereit (D31) | ✅ sent + snapshot_created |
| Offer: → Accepted | `finance.manage` | – | bereit (D31) | ✅ status_changed |
| Offer: → Rejected | `finance.manage` | – | bereit (D31) | ✅ status_changed |

## Revision / Snapshot / Delivery / Mail-Readiness

- **Snapshot:** Automatisch bei Draft → Sent erzeugt (`buildCompanySnapshotForConsumer`)
- **Revision:** `DocumentRevisionSummary` zeigt Revision-Nummer und Current-Flag
- **Delivery:** `DocumentDeliverySummary` zeigt Kanal und Zustellstatus
- **Mail-Readiness:** `DocumentMailHandoffStatusComponent` zeigt Empfänger, Blocker, Status
- **Alle States** sind auf Invoice- und Offer-Detail-Seiten sichtbar

## Kanonische User Journeys

### Journey 1: Rechnung erstellen und versenden
1. Dashboard → Invoices → "Neue Rechnung"
2. Items hinzufügen, Rechnungsnummer zuweisen
3. Prüfen: DocumentMetaSummary (Legal Entity), DocumentMailHandoffStatus (Mail-Readiness)
4. "Send" → Snapshot wird erzeugt, Status = sent
5. Timeline zeigt: created → snapshot_created → sent
6. PDF exportieren: Nutzt Snapshot-Daten

### Journey 2: Angebot erstellen und annehmen
1. Dashboard → Offers → "Neues Angebot"
2. Positionen bearbeiten
3. "Send" → Snapshot wird erzeugt, Status = sent
4. "Accept" → Status = accepted
5. Timeline zeigt: created → snapshot_created → sent → status_changed (accepted)
