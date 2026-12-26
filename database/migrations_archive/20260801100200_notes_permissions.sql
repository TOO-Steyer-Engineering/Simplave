-- Notizen-Modul: Berechtigungen, PostgREST, Bucket (Stufe 1)
-- File: 20260801100200_notes_permissions.sql
--
-- Ergaenzt die Rollen-Matrix um notes.read/write/manage und macht das Schema
-- fuer PostgREST erreichbar. Die Tabellen und RLS-Policies aus
-- 20260801100000_notes_core.sql und 20260801100100_notes_rls.sql bleiben
-- unveraendert; ohne diese Migration sind sie zwar korrekt, aber fuer die
-- Anwendung unerreichbar.
--
-- Rollen->Berechtigung hat genau eine Quelle der Wahrheit:
-- public.role_permission_matrix(). Die Funktion wird hier unveraendert aus
-- 20260726180000_role_permission_matrix.sql uebernommen und nur um die drei
-- notes-Paare je Rolle ergaenzt (notes.read/notes.write fuer jede Rolle, die
-- bereits in der Matrix vorkommt; notes.manage zusaetzlich nur fuer it_admin
-- und gf). Direkte Inserts in role_permissions waeren beim naechsten Lauf von
-- apply_role_permission_matrix() inkonsistent, deshalb der Umweg ueber die
-- Funktion.
--
-- WICHTIG (Sicherheitsauflage aus Task 3, Review-Runde 9):
-- 20260801100100_notes_rls.sql widerruft am Ende bewusst EXECUTE auf allen
-- Schema-Funktionen von PUBLIC und von authenticated und vergibt es gezielt
-- an genau acht Funktionen zurueck (Fix fuer eine Luecke, ueber die ein
-- gewoehnlicher Nutzer per notes.ensure_rescue_folder() in fremden Mandanten
-- Zeilen anlegen konnte). Diese Migration vergibt daher NUR Schema-USAGE und
-- Tabellen-DML an authenticated, nichts fuer Funktionen und kein TRUNCATE
-- (das wuerde RLS umgehen).
--
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Berechtigungs-Katalog
-- ─────────────────────────────────────────────────────
insert into public.permissions (key, description)
values
  ('notes.read',   'Notizen lesen'),
  ('notes.write',  'Notizen anlegen und bearbeiten'),
  ('notes.manage', 'Unternehmensnotizen verwalten, Eigentum uebertragen')
on conflict (key) do nothing;

-- ─────────────────────────────────────────────────────
-- 2) Rollen-Matrix erweitern (unveraendert aus 20260726180000 uebernommen,
--    plus notes.read/write fuer jede vorhandene Rolle und notes.manage fuer
--    it_admin/gf)
-- ─────────────────────────────────────────────────────
create or replace function public.role_permission_matrix()
returns table (role_key text, permission_key text)
language sql
immutable
as $$
  values
    -- IT/Admin: Systemverwaltung. Behaelt die historisch vergebenen
    -- Schreibrechte auf Finanzen und HR — bewusst nichts entzogen.
    ('it_admin', 'users.manage'), ('it_admin', 'roles.manage'),
    ('it_admin', 'settings.manage'), ('it_admin', 'custom_fields.manage'),
    ('it_admin', 'audit.read'), ('it_admin', 'plus.manage'),
    ('it_admin', 'documents.platform.read'), ('it_admin', 'documents.platform.manage'),
    ('it_admin', 'mail.read'), ('it_admin', 'mail.write'), ('it_admin', 'mail.manage'),
    ('it_admin', 'calendar.read'), ('it_admin', 'contacts.read'),
    ('it_admin', 'projects.read'), ('it_admin', 'projects.write'),
    ('it_admin', 'finance.read'), ('it_admin', 'finance.write'),
    ('it_admin', 'hr.read'), ('it_admin', 'hr.write'),
    ('it_admin', 'crm.read'), ('it_admin', 'inventory.read'),
    ('it_admin', 'ai.assist'),
    ('it_admin', 'notes.read'), ('it_admin', 'notes.write'), ('it_admin', 'notes.manage'),

    -- Geschaeftsfuehrung: fachlich alles, ohne Systemverwaltung.
    ('gf', 'projects.manage'), ('gf', 'projects.read'), ('gf', 'projects.write'),
    ('gf', 'projects.sitelog.read'), ('gf', 'projects.sitelog.write'),
    ('gf', 'finance.manage'), ('gf', 'finance.read'), ('gf', 'finance.write'),
    ('gf', 'hr.manage'), ('gf', 'hr.read'), ('gf', 'hr.write'),
    ('gf', 'crm.manage'), ('gf', 'crm.read'), ('gf', 'crm.write'),
    ('gf', 'inventory.read'), ('gf', 'inventory.write'),
    ('gf', 'mail.read'), ('gf', 'mail.write'),
    ('gf', 'calendar.read'), ('gf', 'calendar.write'),
    ('gf', 'contacts.read'), ('gf', 'contacts.write'),
    ('gf', 'documents.platform.read'), ('gf', 'audit.read'),
    ('gf', 'ai.assist'),
    ('gf', 'notes.read'), ('gf', 'notes.write'), ('gf', 'notes.manage'),

    -- HR: hatte bisher NICHTS, nicht einmal Lesezugriff auf Personaldaten.
    ('hr', 'hr.manage'), ('hr', 'hr.read'), ('hr', 'hr.write'),
    ('hr', 'projects.read'),
    ('hr', 'mail.read'), ('hr', 'mail.write'),
    ('hr', 'calendar.read'), ('hr', 'contacts.read'),
    ('hr', 'documents.platform.read'),
    ('hr', 'ai.assist'),
    ('hr', 'notes.read'), ('hr', 'notes.write'),

    -- Finance
    ('finance', 'finance.manage'), ('finance', 'finance.read'), ('finance', 'finance.write'),
    ('finance', 'projects.read'), ('finance', 'crm.read'),
    ('finance', 'mail.read'), ('finance', 'mail.write'),
    ('finance', 'calendar.read'), ('finance', 'contacts.read'),
    ('finance', 'documents.platform.read'),
    ('finance', 'ai.assist'),
    ('finance', 'notes.read'), ('finance', 'notes.write'),

    -- Office/Innendienst
    ('office', 'crm.read'), ('office', 'crm.write'),
    ('office', 'contacts.read'), ('office', 'contacts.write'),
    ('office', 'calendar.read'), ('office', 'calendar.write'),
    ('office', 'mail.read'), ('office', 'mail.write'),
    ('office', 'inventory.read'), ('office', 'inventory.write'),
    ('office', 'projects.read'), ('office', 'finance.read'),
    ('office', 'documents.platform.read'),
    ('office', 'ai.assist'),
    ('office', 'notes.read'), ('office', 'notes.write'),

    -- Projektleiter: fuehrt Projekte inkl. Bautagebuch.
    ('project_lead', 'projects.manage'), ('project_lead', 'projects.read'),
    ('project_lead', 'projects.write'),
    ('project_lead', 'projects.sitelog.read'), ('project_lead', 'projects.sitelog.write'),
    ('project_lead', 'projects.sitelog.manage'), ('project_lead', 'sitelog.templates.manage'),
    ('project_lead', 'crm.read'), ('project_lead', 'finance.read'),
    ('project_lead', 'inventory.read'),
    ('project_lead', 'mail.read'), ('project_lead', 'mail.write'),
    ('project_lead', 'calendar.read'), ('project_lead', 'calendar.write'),
    ('project_lead', 'contacts.read'), ('project_lead', 'documents.platform.read'),
    ('project_lead', 'ai.assist'),
    ('project_lead', 'notes.read'), ('project_lead', 'notes.write'),

    -- Bauleiter/Polier: Baustelle und Bautagebuch — fehlte bisher komplett.
    ('site_manager', 'projects.read'), ('site_manager', 'projects.write'),
    ('site_manager', 'projects.sitelog.read'), ('site_manager', 'projects.sitelog.write'),
    ('site_manager', 'inventory.read'), ('site_manager', 'inventory.write'),
    ('site_manager', 'mail.read'), ('site_manager', 'mail.write'),
    ('site_manager', 'calendar.read'), ('site_manager', 'contacts.read'),
    ('site_manager', 'documents.platform.read'),
    ('site_manager', 'ai.assist'),
    ('site_manager', 'notes.read'), ('site_manager', 'notes.write'),

    -- Mitarbeiter: eigener Arbeitsbereich.
    ('employee', 'projects.read'),
    ('employee', 'mail.read'),
    ('employee', 'calendar.read'), ('employee', 'contacts.read'),
    ('employee', 'documents.platform.read'),
    ('employee', 'ai.assist'),
    ('employee', 'notes.read'), ('employee', 'notes.write');
$$;

comment on function public.role_permission_matrix() is
  'Einzige Quelle der Wahrheit fuer Rolle->Berechtigung. Neue Berechtigungen hier eintragen und apply_role_permission_matrix() aufrufen.';

-- Bestand nachziehen (rein additiv, siehe apply_role_permission_matrix()).
select public.apply_role_permission_matrix();

-- ─────────────────────────────────────────────────────
-- 3) Schema fuer PostgREST sichtbar machen
-- ─────────────────────────────────────────────────────
-- Bewusst kein GRANT EXECUTE auf Funktionen und kein TRUNCATE: die
-- Funktions-Rechte sind in 20260801100100_notes_rls.sql abschliessend
-- geregelt (acht benannte Funktionen), TRUNCATE wuerde RLS umgehen.
grant usage on schema notes to authenticated;
grant select, insert, update, delete on all tables in schema notes to authenticated;
alter default privileges in schema notes
  grant select, insert, update, delete on tables to authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Speicher-Bucket, nicht oeffentlich
-- ─────────────────────────────────────────────────────
-- Auslieferung laeuft ueber eine rechtepruefende Route (Task 10), nicht ueber
-- direkten Bucket-Zugriff.
insert into storage.buckets (id, name, public)
values ('notes', 'notes', false)
on conflict (id) do nothing;

commit;
