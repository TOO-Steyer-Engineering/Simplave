# Projects Document Rollout (P13)

**Version:** 2026-03-10

## Inventurergebnis

| Bereich | Vor P13 | Nach P13 |
|---------|---------|----------|
| Docs-Hub | Platzhalter-Hub mit Links | Unverändert (funktioniert als Navigation) |
| Docs-Register | "Coming Soon" Platzhalter | ✅ Produktive Tabelle mit Echtzeitdaten |
| DB-Tabelle | Nicht vorhanden | ✅ `project_documents` erstellt |
| Library-Consumer | `project_document` in effective-context.ts | Unverändert (wiederverwendet) |

## DB-Migration

**Datei:** `supabase/migrations/20260310140000_project_documents.sql`

**Tabelle `project_documents`:**

| Spalte | Typ | Beschreibung |
|--------|-----|-------------|
| id | UUID | Primary Key |
| tenant_id | UUID | FK → tenants |
| project_id | UUID | FK → projects |
| title | TEXT | Dokumenttitel |
| description | TEXT | Beschreibung (optional) |
| category | TEXT | Kategorie (default: 'general') |
| source | TEXT | 'upload', 'system', 'external' |
| status | TEXT | 'draft', 'active', 'archived', 'superseded' |
| file_path | TEXT | Speicherpfad (optional) |
| storage_bucket | TEXT | Storage-Bucket (optional) |
| mime_type | TEXT | MIME-Typ (optional) |
| file_size_bytes | BIGINT | Dateigröße (optional) |
| version_number | INTEGER | Versionsnummer (default: 1) |
| parent_document_id | UUID | FK → project_documents (für Versionen) |
| tags | TEXT[] | Tags (optional) |
| created_by | UUID | FK → auth.users |
| created_at/updated_at | TIMESTAMPTZ | Zeitstempel |

**RLS:** Tenant-Isolation über `app.tenant_id`.

## Register-Seite

**Route:** `/dashboard/projects/[projectId]/docs/register`

**Features:**
- Echtzeit-Dokumentliste aus `project_documents`
- Status-Badge (`DocumentStatusBadge`)
- Quellentyp (Upload/System/Extern) mit i18n
- Versionsnummer
- Leerer Zustand mit i18n

## Fachliche Abgrenzung

| Dokumentquelle | Beschreibung | Beispiel |
|---------------|-------------|---------|
| `upload` | Manuell hochgeladene Dateien | Verträge, Pläne, Protokolle |
| `system` | Über Template-Pipeline generiert | Projektberichte, Statusdokumente |
| `external` | Referenzen auf externe Dokumente | Links zu externen Systemen |

## Plattformanschluss

- `DocumentStatusBadge` aus Shared Components wiederverwendet
- `project_document` Consumer in `effective-context.ts` (vorher registriert)
- RLS-Policies analog zu Finance-Dokumenttabellen
- i18n: 8 Sprachen (de, en, es, fr, it, nl, pl, ru)

## Noch nicht umgesetzt (bewusst)

| Feature | Grund |
|---------|-------|
| Upload-Flow | Benötigt Storage-Bucket-Setup |
| System-Generierung | Benötigt Template-Typ-Mapping |
| Versionshistorie | Datenmodell bereit, UI bei Bedarf |
| Kategorien-Verwaltung | Settings-Route existiert als Platzhalter |
