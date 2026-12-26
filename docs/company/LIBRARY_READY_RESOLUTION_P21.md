# Library-ready Types Resolution (P21)

**Version:** 2026-03-10

## Betroffene Typen (aus P20)

| Typ | P20-Reifegrad | P21-Entscheidung |
|-----|--------------|-----------------|
| HR Contract | Library-ready | ⚠️ Eingeschränkt produktiv |
| HR Letter | Library-ready | ⚠️ Eingeschränkt produktiv |

## Entscheidung: HR Contract → Eingeschränkt produktiv

**Begründung:** Die Plattform-Registrierung ist vollständig:
- `DocumentChainType`: `hr_contract` ✅
- Consumer: `hr_contract_pdf` ✅
- Chain-Mapping: `template_preview → hr_contract_pdf` ✅
- Compliance-Klassifikation: `legally_binding` (10 Jahre Aufbewahrung) ✅
- Bestehende Infrastruktur: `hr_core_employee_documents`, `contract_types`, Upload-Flow ✅

**Einschränkungen:**
- Kein eigenständiger Template-basierter Erstellflow (benötigt Admin-erstellte Templates)
- Kein dedizierter HR-Vertrags-Listenseite (Verträge über Employee Documents)
- Kein automatischer Signatur-Workflow

**Produktiv nutzbar via:** Employee Documents Upload mit Kategorie "Vertrag" + bestehende `contract_types`

## Entscheidung: HR Letter → Eingeschränkt produktiv

**Begründung:** Gleiche Plattform-Registrierung wie HR Contract:
- `DocumentChainType`: `hr_letter` ✅
- Consumer: `hr_letter_pdf` ✅
- Chain-Mapping: `template_preview → hr_letter_pdf` ✅
- Compliance-Klassifikation: `confidential` (3 Jahre Aufbewahrung) ✅

**Einschränkungen:**
- Kein eigenständiger Template-basierter Erstellflow
- Kein automatischer Mail-Versand

**Produktiv nutzbar via:** Employee Documents Upload mit Kategorie "Bescheinigung"/"Zeugnis"

## Aktualisierte Reifegrad-Matrix

| Typ | Vorher | Nachher |
|-----|--------|---------|
| HR Contract | Library-ready | Eingeschränkt produktiv |
| HR Letter | Library-ready | Eingeschränkt produktiv |

## Voraussetzungen für volle Produktreife

| Voraussetzung | HR Contract | HR Letter |
|--------------|-------------|-----------|
| Admin erstellt Templates | ✅ (manuell möglich) | ✅ (manuell möglich) |
| Eigenständiger Erstellflow | ⏳ Späterer Backlog | ⏳ Späterer Backlog |
| Signatur-Integration | ⏳ Späterer Backlog | ❌ Nicht anwendbar |
| Automatischer Mail-Versand | ❌ Nicht anwendbar | ⏳ Späterer Backlog |

## Keine Migration erforderlich

P21 ändert keine Datenbank oder Code – nur Reifegrad-Klassifikation.
