# Projects Document Deepening (P35)

**Version:** 2026-03-10

## Zusammenfassung

Der Projects-Dokumentbereich wurde von einem reinen Register zu einem nutzbaren Dokumentarbeitsbereich vertieft.

## Implementierte Bausteine

| Baustein | Status | Datei/Ort |
|----------|--------|-----------|
| Docs Register | ✅ (P13) | `[projectId]/docs/register/page.tsx` |
| DB-Migration project_documents | ✅ (P13) | `20260310140000_project_documents.sql` |
| Platform Consumer | ✅ (P13) | `effective-context.ts` |
| Attachment-Kontext | ✅ (P19) | `document-attachment.ts` |
| **Upload-Route** | ✅ P35 | `[projectId]/docs/upload/route.ts` |
| **Kategorien-Übersicht** | ✅ P35 | `[projectId]/docs/kategorien/page.tsx` |
| **i18n (8 Sprachen)** | ✅ P35 | documentsInCategory-Key |

## Upload-Route

- Endpunkt: `POST /dashboard/projects/[projectId]/docs/upload`
- Akzeptierte Typen: PDF, JPEG, PNG, Word, Excel, Text
- Max. Dateigröße: 20 MB
- Storage-Bucket: `project-documents`
- Erstellt automatisch `project_documents`-Eintrag mit source: `upload`
- Auth- und Tenant-Check

## Kategorien-Übersicht

- Zeigt Kategorien-Verteilung der Projektdokumente
- Card-Grid mit Kategorie-Name und Dokumentanzahl
- Ersetzt den bisherigen Platzhalter

## Verbleibende Platzhalter (bewusst)

| Seite | Status | Begründung |
|-------|--------|-----------|
| Versionen | Platzhalter | Versionierung ist komplexes Feature |
| Pflichtdokumente | Platzhalter (Plus) | Projects-Plus-Feature |
| Freigaben | Platzhalter (Plus) | Projects-Plus-Feature |

## Keine Migration erforderlich

Bestehende `project_documents`-Tabelle wird genutzt.
