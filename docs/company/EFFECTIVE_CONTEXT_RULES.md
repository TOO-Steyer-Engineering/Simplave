# Effective Company Context Rules (D9)

**Version:** 2026-03-08  
**Basis:** getCompanyDefaults(tenantId) bleibt Basisschicht

## Snapshot vs. Live

| Consumer | Regel | Begründung |
|----------|-------|------------|
| invoice_pdf | snapshot_required | Rechtsrelevante Dokumente dürfen nicht stillschweigend live historisieren |
| credit_note_pdf | snapshot_required | Wie Rechnung |
| quote_preview | live_allowed | Entwurf darf Live-Daten nutzen |
| quote_pdf | snapshot_required | Finale Ausgabe fixieren |
| template_preview | live_required | Vorschau soll aktuellen Stand zeigen |
| template_render | depends_on_document_type, default snapshot | Finale Render-Ausgabe standardmäßig Snapshot |
| mail_signature | live_required | Signatur soll aktuell sein |
| project_document | snapshot_default | Dokumente standardmäßig fixieren |
| csv_export | live_data_oriented_no_presentation_snapshot | Datenorientiert, keine Präsentations-Snapshots |

## Override-Priorität (höchste zuerst)

1. **explicit_record_override** – explizit am Dokument/Record gesetzte Werte
2. **context_bound_legal_entity_or_document_profile** – z.B. legal_entity_id am Projekt/Dokument
3. **consumer_specific_configuration** – Consumer-spezifische Konfiguration
4. **tenant_company_defaults** – getCompanyDefaults-Basisdaten

## Erlaubte Override-Felder

| Feld | Beschreibung |
|------|--------------|
| display_name | Anzeigename |
| email | E-Mail |
| phone | Telefon |
| website | Website |
| legal_entity_id | Rechtsträger-Override |
| sender_block_name | Sender-Name für Dokumentblock |
| sender_block_address | Sender-Adresse |
| branding_profile_id | Branding-Profil |
| bank_account_id | Bankverbindung |

Pro Consumer können nur freigegebene Felder übernommen werden.

## Warning vs. Error

| Situation | invoice_pdf | template_preview | project_document |
|-----------|-------------|-------------------|------------------|
| missing_hq | warning | warning | warning |
| missing_primary_legal_entity | warning_or_error | warning | warning |
| missing_tax_fields | warning | warning | warning |
| missing_bank_for_invoice | **error** | — | — |
| missing_branding | warning | warning | warning |

## Legal Entity Resolution

- **Default:** primary_legal_entity
- **Override:** legal_entity_id erlaubt
- **Fehlender Override:** Fallback auf primary mit Warning
- **Ungültige legal_entity_id:** Warning/Error, Fallback auf primary
