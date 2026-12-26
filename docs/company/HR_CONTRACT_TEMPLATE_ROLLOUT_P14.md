# HR Contract and Letter Template Rollout (P14)

**Version:** 2026-03-10

## Inventurergebnis

| Bereich | Vor P14 | Status |
|---------|---------|--------|
| Employee Documents (Upload) | ✅ Vorhanden | `hr_core_employee_documents`, Storage `employee-documents` |
| Contract Types | ✅ Vorhanden | `contract_types` Tabelle, Seed-Defaults |
| Employee PDF | ✅ Vorhanden | HTML-Print via `pdf/route.ts` |
| Qualification Documents | ✅ Vorhanden | Upload + Download, `qualification-documents` Bucket |
| Template-Pipeline für HR | ❌ Nicht vorhanden | Jetzt registriert |

## Plattform-Registrierungen (P14)

### Neue DocumentChainTypes

| Typ | Beschreibung | Lifecycle |
|-----|-------------|-----------|
| `hr_contract` | Arbeitsverträge, Vertragsänderungen | draft → finalized → void |
| `hr_letter` | Standardanschreiben, Bescheinigungen | draft → sent → void |

### Consumer in effective-context.ts

| Consumer | Required Fields |
|----------|----------------|
| `hr_contract_pdf` | legal_entity_id, sender_block_name, sender_block_address |
| `hr_letter_pdf` | legal_entity_id, sender_block_name, sender_block_address |

### Chain-Mappings

| Typ | Draft | Final |
|-----|-------|-------|
| `hr_contract` | template_preview | hr_contract_pdf |
| `hr_letter` | template_preview | hr_letter_pdf |

### Shared Components

- `DocumentMetaSummary`: `hr_contract`, `hr_letter` hinzugefügt
- `DocumentStatusConsequences`: `hr_contract`, `hr_letter` hinzugefügt

## Bestehende HR-Dokumentinfrastruktur (wiederverwendet)

| Komponente | Verwendung |
|-----------|-----------|
| `hr_core_employee_documents` | Dokumentspeicherung pro Mitarbeiter |
| `employee-documents` Bucket | Supabase Storage für Uploads |
| `EmployeeDetailClient.tsx` | Dokumentverwaltung (add/update/delete) |
| `contract_types` | Vertragstyp-Katalog (Vollzeit, Teilzeit, etc.) |
| `hr-core-employees/[employeeId]/pdf/route.ts` | Mitarbeiterprofil-Druck |

## HR-Dokumenttypen-Klassifikation

| Dokumenttyp | Sensibilität | Template-Pipeline | Beschreibung |
|-------------|-------------|-------------------|-------------|
| Arbeitsvertrag | Hoch | ✅ `hr_contract` | Rechtlich bindend, Template-basiert |
| Vertragsänderung | Hoch | ✅ `hr_contract` | Nachtrag zu bestehendem Vertrag |
| Arbeitsbescheinigung | Mittel | ✅ `hr_letter` | Standardanschreiben |
| Arbeitszeugnis | Hoch | ✅ `hr_letter` | Qualifiziertes/einfaches Zeugnis |
| Qualifikationsnachweis | Niedrig | ❌ Upload | Fremddokument, kein Template |
| Personalausweis/Pass | Hoch | ❌ Upload | Fremddokument, kein Template |

## Permissions

| Aktion | Permission |
|--------|-----------|
| HR-Dokumente lesen | `hr.read` (bestehend) |
| HR-Dokumente erstellen | `hr.write` (bestehend) |
| HR-Verträge verwalten | `hr.manage` (bestehend) |

## Keine Migration erforderlich

P14 registriert HR-Dokumenttypen in der Plattform und nutzt bestehende HR-Tabellen.
