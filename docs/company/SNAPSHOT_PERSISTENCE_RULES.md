# Snapshot Persistence Rules (D13)

**Version:** 2026-03-08

## Snapshot-Pflicht nach Dokumenttyp

| Dokumenttyp | Snapshot | Begründung |
|-------------|----------|------------|
| Invoice (sent/paid) | Pflicht | Rechtsrelevant, unveränderlich nach Versand |
| Credit Note | Pflicht | Rechtsrelevant |
| Quote (finalisiert) | Pflicht | Vertragsbindend nach Versand |
| Quote (Entwurf) | Optional | Regenerierbar, aber dokumentiert |
| Template Preview | Nicht persistiert | Immer live |
| Projekt-Export-PDF | Snapshot bei Export | Dokumentartig |

## Snapshot-Blöcke (Pflicht)

| Block | Felder |
|-------|--------|
| identity | companyName, displayName, email, phone, website, defaultLocale |
| hq | countryCode, postalCode, city, street, houseNo |
| legalEntity | id, name, legalFormCode, legalFormOther, commercialRegister, vatId, taxNumber, eori, businessId, otherTaxId |
| bank | id, accountHolder, iban, bic, bankName, currencyCode |
| branding | logoUrl, primaryColor, secondaryColor, accentColor, useLetterheadPdf, documentHeader, documentFooter |
| renderMeta | consumer, mode, createdAt, legalEntityIdBasis |

## Persistenzmodell

- JSONB-Spalte `company_snapshot` auf `finance_invoices` (und perspektivisch Quotes).
- Typisiert über `CompanySnapshot`.
- Wird beim Statuswechsel zu `sent` / bei Finalisierung geschrieben.

## Render-Verhalten

1. Snapshot vorhanden → Snapshot verwenden
2. Kein Snapshot + Consumer erlaubt Fallback → Warning + Live-Daten
3. Legacy-Dokumente ohne Snapshot → Bewusst markiert
