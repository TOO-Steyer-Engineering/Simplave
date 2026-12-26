# Signature, Approval and Compliance Deepening (P18)

**Version:** 2026-03-10

## Inventurergebnis

| Bereich | Vor P18 |
|---------|---------|
| Payroll Approvals | ✅ Vorhanden (`payroll_approvals`) |
| Leave Approval | ✅ Vorhanden (`requires_approval`, Status `PENDING`) |
| Document Mail Handoff | ✅ Vorhanden (`ApprovalDecision`) |
| Projects Freigaben | Platzhalter |
| Elektronische Signatur | Nicht vorhanden |
| Compliance-Klassifikation | Nicht vorhanden |

## Implementierung

### Dokument-Freigabe-Framework

Erweitert `document-action-permissions.ts` um:

| Funktion | Beschreibung |
|---------|-------------|
| `checkDocumentFinalizePermission` | Prüft ob Finalisierung erlaubt (Draft + Approval-Status) |
| `checkDocumentApprovePermission` | Prüft ob Genehmigung erlaubt (finance.manage + pending) |
| `checkDocumentRejectPermission` | Prüft ob Ablehnung erlaubt (finance.manage + pending) |

### Approval-Status-Modell

| Status | Bedeutung |
|--------|----------|
| `not_required` | Keine Freigabe nötig |
| `pending` | Freigabe ausstehend |
| `approved` | Genehmigt |
| `rejected` | Abgelehnt |

### Finalisierungs-Logik

```
Draft + (approval not required OR approved) → Finalisierung erlaubt
Draft + approval pending → Blockiert (reason: approval_pending)
Nicht Draft → Blockiert (reason: not_in_draft)
```

### Compliance-Klassifikation

| Funktion | Beschreibung |
|---------|-------------|
| `classifyDocumentCompliance` | Klassifiziert Dokumenttyp |
| `getRetentionYears` | Aufbewahrungsfrist in Jahren |

| Klassifikation | Dokumenttypen | Aufbewahrung |
|---------------|--------------|-------------|
| `legally_binding` | hr_contract | 10 Jahre |
| `retention_required` | invoice, credit_note, dunning | 10 Jahre |
| `confidential` | hr_letter | 3 Jahre |
| `standard` | offer, order, delivery_note | Keine Pflicht |

## Bewusste Nicht-Ziele

| Feature | Begründung |
|---------|-----------|
| Elektronische Signatur | Erfordert externen Anbieter (DocuSign/Adobe Sign); Ausbaupfad definiert |
| Mehrstufige Freigabe | Aktuell einstufig (pending → approved/rejected); Erweiterung bei Bedarf |
| Retention-Automatik | Klassifikation vorhanden, automatische Löschung nicht implementiert |

## Tests

- 12 neue Tests für Freigabe-Logik und Compliance-Klassifikation
- Approval pending/approved/rejected Szenarien
- Compliance-Klassifikation pro Dokumenttyp
- Aufbewahrungsfristen

## Keine Migration erforderlich

P18 erweitert nur bestehende Permission-Libraries.
