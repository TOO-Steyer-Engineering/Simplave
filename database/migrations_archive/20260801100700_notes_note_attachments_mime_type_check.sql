-- Notizen-Modul: mime_type auf notes.note_attachments an die erlaubte Menge binden
-- File: 20260801100700_notes_note_attachments_mime_type_check.sql
--
-- Sicherheitsreview zu Task 10 (Anhaenge hochladen/ausliefern), Fix-Runde 1,
-- KRITISCH: gespeichertes XSS ueber mime_type.
--
-- notes.note_attachments.mime_type hatte bislang keine Wertebereichs-
-- Pruefung -- weder eine CHECK-Constraint noch Schutz durch den
-- Identitaets-Trigger (guard_note_attachment_identity_columns, Migration
-- 20260801100100_notes_rls.sql, Runde 9, deckt ausschliesslich note_id,
-- tenant_id und id ab). Die UPDATE-Policy notes_note_attachments_update
-- verlangt fuer eine Aenderung nur Schreibrecht auf die Notiz, keine
-- Typ-Pruefung. Live gegen die Entwicklungsdatenbank bestaetigt: als Rolle
-- "authenticated" mit einem gewoehnlichen Eigentuemer-JWT liess sich
-- `update notes.note_attachments set mime_type = 'text/html' ...`
-- klaglos ausfuehren (UPDATE 1).
--
-- Der Angriff: eine Datei mit erlaubtem, harmlosem Typ hochladen (die
-- Anwendungspruefung checkAttachment/NOTES_ALLOWED_ATTACHMENT_TYPES greift
-- NUR beim Hochladen, nicht danach) -- die Zeile per PostgREST direkt auf
-- mime_type = 'text/html' umbiegen (anon key + API-URL stehen im Browser
-- unter window., das notes-Schema ist fuer "authenticated" freigegeben) --
-- die Notiz read-only teilen. Die Ausliefer-Route
-- (src/app/api/notes/attachments/[attachmentId]/route.ts) haette den Wert
-- bis zu dieser Migration ungeprueft in den Content-Type-Header uebernommen
-- und "inline" vom eigenen Origin ausgeliefert: gespeichertes XSS im
-- Sitzungs-Kontext der einsehenden Person.
--
-- Verteidigung in der Tiefe, zwei unabhaengige Schichten:
--   1. Die Ausliefer-Route klemmt jetzt selbst (resolveNoteAttachmentDelivery
--      in src/lib/notes/attachment-rules.ts) -- ein nicht erlaubter Wert wird
--      immer auf application/octet-stream abgebildet, unabhaengig davon, was
--      tatsaechlich in der Zeile steht.
--   2. DIESE Migration schliesst zusaetzlich den Schreibweg selbst: eine
--      CHECK-Constraint bindet mime_type an exakt dieselbe Menge wie
--      NOTES_ALLOWED_ATTACHMENT_TYPES (src/lib/notes/attachment-rules.ts).
--      Damit kann der Wert gar nicht erst auf einen nicht erlaubten Typ
--      gesetzt werden -- weder beim INSERT noch bei einem spaeteren UPDATE,
--      unabhaengig vom Aufrufer (Anwendungscode, PostgREST-Direktzugriff,
--      ein kuenftiger, hier noch nicht existierender Schreibpfad).
--
-- ENTSCHEIDUNG (CHECK statt Identitaets-Trigger-Erweiterung): mime_type ist
-- eine Inhaltseigenschaft der hochgeladenen Datei, keine Identitaetsspalte
-- wie note_id/tenant_id/id -- eine CHECK-Constraint, die den Wertebereich
-- eingrenzt, ist der genauere Fit als vollstaendige Unveraenderlichkeit ueber
-- den Identitaets-Trigger. Beide Varianten haetten den Exploit geschlossen;
-- diese ist die einfachere und deckt zusaetzlich einen zukuenftigen, heute
-- noch nicht vorgesehenen "Typ korrigieren"-Anwendungsfall ab (auf einen
-- ANDEREN erlaubten Typ waere weiterhin zulaessig, nur nicht auf einen nicht
-- erlaubten).
--
-- Kopplung: diese Liste MUSS mit NOTES_ALLOWED_ATTACHMENT_TYPES in
-- src/lib/notes/attachment-rules.ts uebereinstimmen. Aendert sich die
-- Anwendungsliste, braucht es eine Folgemigration -- derselbe Kompromiss wie
-- bei jeder anderen Datenbank-Spiegelung einer Anwendungskonstante (siehe
-- z. B. shares_permission_check fuer 'read'/'write' in
-- 20260801100000_notes_core.sql).
--
-- Keine GRANT/REVOKE-Aenderung: eine CHECK-Constraint braucht keine neue
-- Funktion und damit kein neues EXECUTE-Recht. Der Grant-Bestand auf dem
-- notes-Schema bleibt unveraendert (0 PUBLIC / 10 authenticated fuer
-- EXECUTE, unveraendert seit 20260801100100_notes_rls.sql).
--
-- Keine bestehenden Zeilen betroffen: notes.note_attachments ist zum
-- Zeitpunkt dieser Migration in jeder bekannten Umgebung leer (Task 10 ist
-- die erste Schreibquelle) -- ein einfaches ADD CONSTRAINT ohne vorherige
-- Bereinigung reicht aus.
--
-- Idempotent (DROP CONSTRAINT IF EXISTS vor ADD CONSTRAINT, Repo-Konvention,
-- siehe z. B. 20260801100000_notes_core.sql).

begin;

alter table notes.note_attachments
  drop constraint if exists note_attachments_mime_type_allowed;

alter table notes.note_attachments
  add constraint note_attachments_mime_type_allowed
  check (mime_type = any (array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'text/plain',
    'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]));

commit;
