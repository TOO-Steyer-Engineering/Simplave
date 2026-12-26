# Approval, Signature and Compliance Embedding (P37)

**Version:** 2026-03-10

## Zusammenfassung

Approval-, Signatur- und Compliance-Bausteine wurden in echte UI-Flächen und Dokumentdetailseiten eingebettet.

## Neue Komponente: DocumentActionBar

`src/components/company/DocumentActionBar.tsx`

Wiederverwendbare Client-Komponente, die für jede Dokumentdetailseite:
- **Compliance-Badge** zeigt (Klassifikation + Aufbewahrungsdauer)
- **Signatur-Anforderung** anzeigt (required / optional / not needed)
- **Finalize-Button** für Draft-Dokumente bereitstellt (derzeit disabled, Server-Action-Integration bei Bedarf)

## Integration in Detail-Seiten

| Detail-Seite | DocumentActionBar | Compliance | Signatur-Info |
|--------------|:-:|:-:|:-:|
| Dunning | ✅ | retention_required (10J) | Not applicable |
| Delivery Note | ✅ | standard | Optional (wet signature) |
| Proforma Invoice | ✅ | standard | Not applicable |

## Abgrenzung Approval vs. Signatur

| Schritt | Beschreibung | Implementierung |
|---------|-------------|----------------|
| Interne Freigabe (Approval) | Organisationsinterner Genehmigungsschritt | `checkDocumentApprovePermission` / `checkDocumentRejectPermission` |
| Externe Signatur | Rechtlich bindende Unterschrift | `document-signature.ts` Konfiguration |
| Finalize | Dokument von Draft in produktiven Status überführen | `checkDocumentFinalizePermission` |

## Compliance-Sichtbarkeit

In P36 wurde die Compliance-Spalte in der Document Registry ergänzt. In P37 wurde die DocumentActionBar in einzelne Detailseiten eingebettet. Damit ist Compliance sowohl in der Übersicht als auch im Detail sichtbar.

## Scope-Klarstellung

| Dokumenttyp | Approval | Signatur | Compliance |
|------------|:--------:|:--------:|:----------:|
| Invoice | – | – | retention_required |
| Offer | Optional | Optional | standard |
| Order | Optional | Optional | standard |
| Credit Note | – | – | retention_required |
| Dunning | – | – | retention_required |
| Delivery Note | – | Optional | standard |
| Proforma Invoice | – | – | standard |
| HR Contract | – | Required | legally_binding |
| HR Letter | – | Optional | confidential |

## Keine Migration erforderlich
