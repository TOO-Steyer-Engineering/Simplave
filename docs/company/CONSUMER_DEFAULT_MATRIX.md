# Company Consumer Default Matrix (D5)

**Version:** 2026-08-25  
**Source of Truth:** Company Profile, HQ Location, Primary Legal Entity, Default Bank, Branding

## Source of Truth

| Bereich | Felder | Owner | Record Selector |
|---------|--------|-------|------------------|
| Company Profile | legal_entity_name (Kopie: tenants.name + tenant_settings.legal_name), email, phone, website, default_locale | settings/company/profile | Profil = Editor des Haupt-Rechtsträgers |
| HQ Location | country_code, postal_code, city, street, house_no, location_code | settings/company/profile | locations WHERE type='hq' — dieselbe Adresse wie Registeradresse des Haupts |
| Primary Legal Entity | name, legal_form, commercial_register, vat_id, tax_number, address_* | settings/company/profile (Haupt gesperrt in legal-entities) | hr_core_legal_entities WHERE is_primary=true |
| Default Bank | account_holder, iban, bic, bank_name, currency_code | settings/company/bank-accounts | company_bank_accounts (LGR) |
| Branding | logo_url, primary_color, secondary_color, document_header, document_footer | settings/company/branding | core.company_branding |

## Consumer Matrix

| Consumer | company_profile | hq_location | primary_legal_entity | default_bank | branding |
|----------|-----------------|-------------|----------------------|--------------|----------|
| finance.invoice.pdf | ✓ Pflicht | ✓ Pflicht | ✓ Pflicht | ✓ wenn Vorlage | ✓ Pflicht |
| finance.quote.pdf | ✓ Pflicht | ✓ Pflicht | ✓ optional | ✓ wenn Vorlage | ✓ Pflicht |
| templates.renderer | ✓ | ✓ | ✓ | ✓ | ✓ |
| mail.signatures_and_footer | ✓ | ✓ | ✓ | ✗ | ✓ |
| projects.exports_and_cover_pages | ✓ | ✓ | ✓ | ✗ | ✓ |
| generic_csv_exports | ✗ | ✗ | ✗ | ✗ | ✗ |

## Fallback-Regeln

- **Keine stillen Erfindungen:** Fehlende Werte dürfen nicht erfunden werden.
- **Optionale Werte:** Fehlende optionale Werte → Abschnitt weglassen.
- **Pflichtwerte:** Fehlende Pflichtwerte → deterministische Empty-State-Meldung oder Validierungsfehler.
- **Resolver:** Liefert Daten + Completeness-Metadaten, damit Consumer blocken, warnen oder weglassen können.

## Pflicht für Invoice PDF

- company_name ODER display_name
- HQ mindestens Adressblock (PLZ, Stadt, Straße)
- primary_legal_entity identity
- default_bank wenn Vorlage Zahlungsdetails erfordert

## Pflicht für Template Company Block

- company identity
- hq address
- primary legal entity
