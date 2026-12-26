# Approval, Compliance and Retention Operationalization (P26)

**Version:** 2026-03-10

## Implementierung

### DocumentComplianceBadge Component

**Datei:** `src/components/company/DocumentComplianceBadge.tsx`

| Feature | Beschreibung |
|---------|-------------|
| Compliance-Klassifikation | Farbkodiertes Badge |
| Aufbewahrungsfrist | Optional in Jahren angezeigt |
| Dark-Mode | ✅ |

### Compliance-Klassifikationen (visuell)

| Klassifikation | Farbe | Badge | Aufbewahrung |
|---------------|-------|-------|-------------|
| standard | Grau | Standard | – |
| legally_binding | Rot | Rechtlich bindend | 10J |
| retention_required | Orange | Aufbewahrungspflicht | 10J |
| confidential | Lila | Vertraulich | 3J |

## Operativer Approval-Flow

### Bestehende Approval-Infrastruktur (P18)

| Funktion | Permission | Beschreibung |
|---------|-----------|-------------|
| `checkDocumentFinalizePermission` | finance.write | Draft + Approval → Finalisierung |
| `checkDocumentApprovePermission` | finance.manage | Ausstehend → Genehmigt |
| `checkDocumentRejectPermission` | finance.manage | Ausstehend → Abgelehnt |

### Approval-Status-Modell

```
not_required → (Direkte Finalisierung)
pending → approved → (Finalisierung erlaubt)
pending → rejected → (Finalisierung blockiert)
```

## Retention-Regeln (operativ)

| Dokumenttyp | Klassifikation | Aufbewahrung | Begründung |
|------------|---------------|-------------|-----------|
| HR Contract | legally_binding | 10 Jahre | Arbeitsrecht |
| Invoice | retention_required | 10 Jahre | Steuerrecht (GoBD) |
| Credit Note | retention_required | 10 Jahre | Steuerrecht |
| Dunning | retention_required | 10 Jahre | Steuerrecht |
| HR Letter | confidential | 3 Jahre | Datenschutz |
| Offer | standard | – | Keine Pflicht |
| Order | standard | – | Keine Pflicht |
| Delivery Note | standard | – | Keine Pflicht |

## Bewusste Nicht-Ziele

| Feature | Begründung |
|---------|-----------|
| Automatische Löschung | Erfordert Retention-Job und rechtliche Prüfung |
| Compliance-Dashboard | Klassifikation auf Einzeldokument-Ebene zunächst ausreichend |
| Audit-Trail für Approvals | Bestehender Audit-Log deckt Statusänderungen ab |

## Keine Migration erforderlich

P26 erstellt nur UI-Komponenten und Dokumentation.
