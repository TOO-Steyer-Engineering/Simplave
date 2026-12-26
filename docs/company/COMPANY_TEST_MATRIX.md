# Company Test Matrix (D10)

**Version:** 2026-03-08

## Resolver Core (getCompanyDefaults)

| Szenario | Erwartung | CI |
|----------|-----------|-----|
| Vollständige Company-Daten | Alle Felder befüllt, keine Warnings | ✓ |
| Fehlende HQ | hasHq=false, warning missingHq | ✓ |
| Fehlender primärer Rechtsträger | hasPrimaryLegalEntity=false, warning | ✓ |
| Teilweise fehlende Tax-Felder | Legal Entity vorhanden, einzelne Tax-Felder leer | ✓ |
| Fehlende Branding-Daten | hasBranding=false, warning | ✓ |
| Fehlende Standard-Bank | hasBank=false, warning missingDefaultBank | ✓ |

## Effective Context (getEffectiveCompanyContext)

| Szenario | Consumer | Erwartung | CI |
|----------|----------|-----------|-----|
| invoice_pdf, snapshot vorhanden | invoice_pdf | mode=snapshot, sourceMap snapshot | ✓ |
| invoice_pdf, snapshot fehlt | invoice_pdf | mode=live, warning snapshotMissingButRequired | ✓ |
| template_preview | template_preview | mode=live | ✓ |
| project_document mit legal_entity_id | project_document | legalEntity aus entity, sourceMap legal_entity_context | ✓ |
| project_document ohne override | project_document | legalEntity aus primary | ✓ |
| Unerlaubtes Override-Feld | invoice_pdf | Feld ignoriert, warning disallowedOverrideField | ✓ |
| Ungültige legal_entity_id | project_document | Fallback primary, warning invalidLegalEntityId | ✓ |

## Consumer Outputs

| Consumer | Szenario | Erwartung | CI |
|----------|----------|-----------|-----|
| Invoice PDF | Sender-Block vollständig | Name, HQ, Email gerendert | ✓ |
| Invoice PDF | Ohne Bank | errors enthält missingBankForInvoice | ✓ |
| Template Preview | company.* Variablen | Vollständige Auflösung | ✓ |
| Mail Integration | Keine Bankdaten | Bank nicht in Signatur | ✓ |
| Projects Export | CSV | Kein Präsentationsballast | ✓ |
