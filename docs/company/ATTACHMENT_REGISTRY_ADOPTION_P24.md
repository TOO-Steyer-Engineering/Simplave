# Attachment and Registry Adoption (P24)

**Version:** 2026-03-10

## Implementierung

### DocumentAttachmentList Component

**Datei:** `src/components/company/DocumentAttachmentList.tsx`

Shared Component zur Anzeige von Attachments auf Detail- und Registry-Seiten:

| Feature | Status |
|---------|--------|
| Quellentyp-Badge (System, Upload, Extern) | ✅ |
| Farbkodierung pro Quelle | ✅ |
| MIME-Type-Anzeige | ✅ |
| Dateigrößen-Formatierung (B, KB, MB) | ✅ |
| Leerer Zustand | ✅ |
| Dark-Mode | ✅ |

### Quellentyp-Differenzierung

| Quelle | Badge | Farbe | Bedeutung |
|--------|-------|-------|----------|
| `system_generated` | System | Blau | Über Template-Pipeline generiert |
| `user_upload` | Upload | Grün | Manuell hochgeladen |
| `external_reference` | Extern | Amber | Link zu externem Dokument |

## Adoption in bestehende Flächen

| Fläche | Attachment-Unterstützung |
|--------|-------------------------|
| Finance Detail-Seiten | ✅ Component bereit, nutzbar bei Bedarf |
| Project Docs Register | ✅ `source`-Spalte zeigt Quellentyp |
| HR Employee Documents | ✅ Bestehend (Upload) |
| Document Registry | ✅ Dokumenttyp-Badge vorhanden |

## Registry-Verbesserungen

- Detail-Links für Dunning und Delivery Notes zeigen jetzt auf individuelle Detail-Seiten (P22)

## Keine Migration erforderlich

P24 erstellt nur UI-Komponenten.
