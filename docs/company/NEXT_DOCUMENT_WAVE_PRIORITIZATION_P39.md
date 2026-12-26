# Next Document Wave Prioritization (P39)

**Version:** 2026-03-10

## Priorisierte Kandidatenliste

| # | Kandidat | Modul | Priorität | Begründung |
|---|---------|-------|-----------|-----------|
| 1 | **Receipt / Quittung** | Finance | **Hoch** | Zahlungsbestätigungen sind Standardbedarf im Finance-Prozess |
| 2 | Timesheet PDF | HR | Mittel | Zeitnachweise für externe Abrechnung |
| 3 | Project Report PDF | Projects | Mittel | Automatisierte Projektberichte |
| 4 | Payslip | HR | Niedrig | Gehaltsabrechnung als Dokument |

## Receipt / Quittung – Detailspezifikation

### Scope

Receipt ist eine Zahlungsbestätigung, die nach Zahlungseingang generiert wird.

### Abgrenzung

| Eigenschaft | Invoice | Receipt |
|------------|---------|---------|
| Steuerrechtliche Wirkung | Ja | Nein (Zahlungsbestätigung) |
| Nummernkreis | Gesetzlich | Intern |
| Auslöser | Auftragserteilung | Zahlungseingang |
| Statusmodell | draft → sent → paid/void | draft → finalized/void |
| Signatur | Nicht nötig | Nicht nötig |
| Compliance | retention_required | standard |

### Bereits registriert (P39)

| Baustein | Status |
|----------|--------|
| `DocumentChainType` | ✅ `receipt` |
| Consumer `receipt_pdf` | ✅ Registriert |
| Chain-Mapping | ✅ Registriert |
| Signatur-Config | ✅ not_applicable |
| `DocumentMetaSummary` | ✅ Erweitert |
| `DocumentStatusConsequences` | ✅ Erweitert |

### Noch ausstehend (nächste Phase)

- DB-Tabelle `finance.receipts`
- UI-Routen (List, Detail, Create)
- Navigation
- i18n (8 Sprachen)
- Registry-Integration

## Auswahlbegründung

Receipt wurde gewählt, weil:
1. **Fachlicher Nutzen:** Zahlungsbestätigungen schließen den Invoice→Payment→Receipt-Kreislauf
2. **Datenbasis:** Invoice- und Payment-Daten existieren als Grundlage
3. **Plattformbereitschaft:** Alle ChainType-, Consumer- und Mapping-Registrierungen sind in P39 erfolgt
4. **Geringes Risiko:** Einfaches Statusmodell, keine Compliance-Sonderregeln

## Keine Migration erforderlich

P39 ist eine Priorisierungs- und Vorbereitungsphase. Die Receipt-Produktivierung erfolgt in einer späteren Phase.
