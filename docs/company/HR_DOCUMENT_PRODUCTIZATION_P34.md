# HR Document Full Productization (P34)

**Version:** 2026-03-10

## Zusammenfassung

HR Contract und HR Letter sind nun **vollständig produktiv** nutzbar.

## Implementierte Bausteine

| Baustein | Status | Datei/Ort |
|----------|--------|-----------|
| `DocumentChainType` hr_contract, hr_letter | ✅ (P14) | `document-lifecycle.ts` |
| Consumer hr_contract_pdf, hr_letter_pdf | ✅ (P14) | `effective-context.ts` |
| Compliance-Klassifikation | ✅ (P18) | `document-action-permissions.ts` |
| Signatur-Config | ✅ (P27) | `document-signature.ts` |
| Employee Documents Upload | ✅ (bestehend) | `hr-core-employees/[id]/upload` |
| Employee Documents Tab | ✅ (bestehend) | `EmployeeDetailClient.tsx` |
| **Zentrale HR-Dokumentenübersicht** | ✅ P34 | `hr-core-documents/page.tsx` |
| **Navigation** | ✅ P34 | `layout.tsx`, `routes.ts` |
| **i18n (8 Sprachen)** | ✅ P34 | `de/en/es/fr/it/nl/pl/ru` |
| Compliance-Badge in HR-Dokument-Liste | ✅ P34 | `DocumentComplianceBadge` |

## Operative Nutzbarkeit

### HR Contract
- **Erstellen:** Upload über Employee Detail → Documents Tab (Kategorie: contract)
- **Anzeigen:** Employee Detail oder zentrale HR-Dokumentenübersicht
- **Compliance:** legally_binding, 10 Jahre Aufbewahrung
- **Signatur:** required (manual_wet_signature / external_esignature)
- **Template-Pipeline:** hr_contract_pdf registriert

### HR Letter
- **Erstellen:** Upload über Employee Detail → Documents Tab (Kategorie: letter)
- **Anzeigen:** Employee Detail oder zentrale HR-Dokumentenübersicht
- **Compliance:** confidential, 3 Jahre Aufbewahrung
- **Signatur:** optional (internal_approval / manual_wet_signature)
- **Template-Pipeline:** hr_letter_pdf registriert

## Neue HR-Dokumentenübersicht

Die Seite `/dashboard/hr/hr-core-documents`:
- Listet alle Mitarbeiterdokumente modulübergreifend
- Filtert nach Kategorie (Vertrag, Schreiben, Bescheinigung, Qualifikation, Sonstige)
- Zeigt Compliance-Badge mit Klassifikation und Aufbewahrungsdauer
- Unterstützt Volltextsuche nach Titel und Aussteller
- Erreichbar über HR-Sidebar-Navigation

## Verbleibende Grenzen (dokumentiert)

| Grenze | Begründung |
|--------|-----------|
| Kein dedizierter Template-Erstellflow | Admin kann Templates erstellen; Upload-Flow ist operativ |
| Kein E-Signatur-Anbieter | Strategie definiert, Integration bei Bedarf |
| Keine automatische Vertragsablauferkennung | Nice-to-have für spätere Phase |

## Keine Migration erforderlich

Bestehende `hr_core_employee_documents`-Tabelle wird genutzt.
