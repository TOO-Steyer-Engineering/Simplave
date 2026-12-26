-- Kalender einmal komplett neu laden (November 2026)
-- File: 20261104140000_mail_calendar_full_resync.sql
--
-- Delta-Stubs, deren Nachladen bei Microsoft vorübergehend scheiterte (Drosselung, Netz), wurden
-- übersprungen, der Sync-Stand lief trotzdem weiter: solche Termine (oft Einladungen anderer
-- Organisatoren) fehlten dauerhaft. Der Fehler ist im Mail-Dienst behoben; dieser Reset lädt
-- alle Graph-Kalender beim nächsten Lauf vollständig (Upsert nach provider_event_id, nichts
-- wird doppelt). ICS-Abos sind nicht betroffen.

begin;

update mail.calendars
   set sync_token = null
 where kind in ('mine', 'other', 'person', 'group');

update mail.email_folders
   set sync_token = null
 where provider_folder_id = '__calendar__';

commit;
