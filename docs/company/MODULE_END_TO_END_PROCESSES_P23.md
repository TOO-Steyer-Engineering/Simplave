# Module End-to-End Document Processes (P23)

**Version:** 2026-03-10

## Finance – Endprozesse

### Offer (Angebot)
```
Erstellen → Bearbeiten → Vorschau/PDF → Versenden (Mail) → Tracking → Akzeptiert/Abgelehnt → Registry
```
**Status:** ✅ Vollständig

### Invoice (Rechnung)
```
Erstellen → Bearbeiten → Vorschau/PDF → Versenden (Mail) → Tracking → Bezahlt/Überfällig → Registry
```
**Status:** ✅ Vollständig

### Order (Auftrag)
```
Erstellen → Bearbeiten → Detail → Registry
```
**Einschränkung:** Kein Mail-Versand (internes Dokument), PDF bei Template-Erstellung

### Credit Note (Gutschrift)
```
Erstellen → Bearbeiten → Detail → Registry
```
**Einschränkung:** Kein Mail-Versand, PDF bei Template-Erstellung

### Dunning (Mahnung)
```
Erstellen → Detail → Registry
```
**Einschränkung:** Mail-Versand und PDF bei Template-Erstellung

### Delivery Note (Lieferschein)
```
Erstellen → Detail → Registry
```
**Einschränkung:** Internes Dokument, PDF bei Template-Erstellung

## Projects – Endprozesse

### Project Document
```
Upload/Extern → Register → Detail → Versionierung (Datenmodell bereit)
```
**Übergänge:**
- Upload → `project_documents` Tabelle → Docs Register Listenseite
- Kontextzuordnung: project_id, category, source, tags
- Versions-Tracking: parent_document_id + version_number

**Einschränkung:** Upload-Flow noch nicht implementiert (nur Datenmodell + Liste)

## HR – Endprozesse

### Employee Document
```
Upload → employee_documents → Employee Detail → Download
```
**Status:** ✅ Vollständig (bestehend)

### Qualification Document
```
Upload → qualification-documents Bucket → Download
```
**Status:** ✅ Vollständig (bestehend)

### HR Contract (Template-basiert)
```
Template → Rendering → hr_contract_pdf → Upload als Employee Document
```
**Einschränkung:** Template-basierter Erstellflow noch nicht implementiert

### HR Letter (Template-basiert)
```
Template → Rendering → hr_letter_pdf → Upload als Employee Document
```
**Einschränkung:** Template-basierter Erstellflow noch nicht implementiert

## Übergänge zwischen Modulen

| Von → Nach | Übergang | Status |
|-----------|---------|--------|
| Finance Detail → Registry | Direktlink via Registry | ✅ |
| Registry → Finance Detail | Klick auf Dokumentnummer | ✅ |
| Projects → Docs Register | Hub-Navigation | ✅ |
| HR Employee → Documents | Employee Detail Tab | ✅ |
| Finance → Audit | Audit-Log-Navigation | ✅ |

## Prozess-Vollständigkeitsmatrix

| Schritt | Offer | Invoice | Order | CreditNote | Dunning | DeliveryNote | ProjectDoc | HRDoc |
|---------|-------|---------|-------|------------|---------|-------------|-----------|-------|
| Erstellen | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⏳ | ✅ |
| Verwalten | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Rendern | ✅ | ✅ | ⏳ | ⏳ | ⏳ | ⏳ | ❌ | ❌ |
| Freigeben | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ | ⏳ |
| Versenden | ✅ | ✅ | ❌ | ⏳ | ⏳ | ❌ | ❌ | ❌ |
| Tracken | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Registry | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| Reporting | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |

## Keine Migration erforderlich

P23 ist eine Endprozess-Analyse und -Dokumentation.
