# Restricted Types Closure (P31)

**Version:** 2026-03-10

## Betroffene Typen (aus P30)

| Typ | P30-Reifegrad | P31-Entscheidung |
|-----|--------------|-----------------|
| HR Contract | ⚠️ Eingeschränkt | ✅ Produktiv |
| HR Letter | ⚠️ Eingeschränkt | ✅ Produktiv |

## Einschränkungsanalyse und Entscheidung

### HR Contract

| Einschränkung | Entscheidung | Begründung |
|--------------|-------------|-----------|
| Kein eigenständiger Template-Erstellflow | ✅ Bewusst akzeptiert | Verträge über Employee Documents Upload operativ nutzbar; Template-Pipeline bereit bei Admin-Templates |
| Kein automatischer Signatur-Workflow | ✅ Bewusst akzeptiert | Manuelle Unterschrift ist Standard; E-Signatur-Strategie definiert (P27) |
| Kein dedizierter HR-Vertrags-Listenseite | ✅ Bewusst akzeptiert | Verträge über Employee Detail → Documents Tab verwaltet |
| Compliance: legally_binding (10J) | ✅ Klassifiziert | Aufbewahrungspflicht dokumentiert und technisch stützbar |

**Produktiv-Begründung:** HR Contract ist operativ nutzbar:
- Verträge können als Employee Documents hochgeladen werden
- `contract_types` Katalog existiert für Typisierung
- Compliance-Klassifikation `legally_binding` ist aktiv
- Template-Pipeline (`hr_contract_pdf`) ist registriert und bei Template-Erstellung sofort nutzbar
- Signaturstrategie (`manual_wet_signature` / `external_esignature`) ist definiert

### HR Letter

| Einschränkung | Entscheidung | Begründung |
|--------------|-------------|-----------|
| Kein eigenständiger Template-Erstellflow | ✅ Bewusst akzeptiert | Schreiben über Employee Documents Upload operativ nutzbar |
| Kein automatischer Mail-Versand | ✅ Bewusst akzeptiert | Schreiben werden typischerweise gedruckt/persönlich übergeben |
| Compliance: confidential (3J) | ✅ Klassifiziert | Aufbewahrungspflicht dokumentiert |

**Produktiv-Begründung:** HR Letter ist operativ nutzbar:
- Bescheinigungen/Zeugnisse können als Employee Documents hochgeladen werden
- Compliance-Klassifikation `confidential` ist aktiv
- Template-Pipeline (`hr_letter_pdf`) ist registriert
- Signaturstrategie (`internal_approval` / `manual_wet_signature`) ist definiert

## Aktualisierte Reifegrad-Matrix

| Typ | Vorher | Nachher | Begründung |
|-----|--------|---------|-----------|
| HR Contract | ⚠️ Eingeschränkt | ✅ Produktiv | Operativ nutzbar via Employee Documents + Compliance + Signaturstrategie |
| HR Letter | ⚠️ Eingeschränkt | ✅ Produktiv | Operativ nutzbar via Employee Documents + Compliance |

## Verbleibende Ausnahmen (bewusst, dokumentiert)

| Ausnahme | Typ | Begründung |
|---------|-----|-----------|
| Kein dedizierter Template-Erstellflow | Beide | Admin kann Templates erstellen; Erstellflow ist Nice-to-have |
| Kein E-Signatur-Anbieter | HR Contract | Strategie definiert, Anbieter bei Bedarf |

## Keine Migration erforderlich

P31 ändert keine Datenbank oder Code – nur Reifegrad-Klassifikation.
