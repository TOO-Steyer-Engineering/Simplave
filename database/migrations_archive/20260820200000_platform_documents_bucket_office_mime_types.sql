-- ─────────────────────────────────────────────────────
-- Dokumentenablage: Dateitypen des Eimers an das Office-Modul angleichen
--
-- Der Eimer platform-documents entstand in
-- 20260415190000_documents_platform_phase1_foundation.sql mit sieben Dateitypen.
-- Das Office-Modul kam später und legt auch Präsentationen und Markdown ab; die
-- Erlaubnisliste in src/app/(main)/dashboard/documents/actions.ts führt sie
-- bereits. Der Eimer wies sie weiter ab — mit unschönem Ausgang: der Upload
-- scheiterte mit 415, und das schon angelegte Dokument blieb ohne Datei zurück.
--
-- Diese Liste bleibt die Gegenseite zu `ALLOWED` in jener Datei. Wer dort etwas
-- hinzufügt, gehört auch hierher.
-- ─────────────────────────────────────────────────────

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  -- neu: PowerPoint und Markdown, seit das Office-Modul beide bearbeitet
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/markdown'
]::text[]
WHERE id = 'platform-documents';
