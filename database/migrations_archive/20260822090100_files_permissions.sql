-- Dateiablage (oCIS): Berechtigungen
-- File: 20260822090100_files_permissions.sql
--
-- Ergaenzt die Rollen-Matrix um files.read/write/share/manage. Die Tabellen und
-- RLS-Policies aus 20260822090000_files_core.sql bleiben unveraendert.
--
-- Rollen->Berechtigung hat genau eine Quelle der Wahrheit:
-- public.role_permission_matrix(). Die Funktion wird hier unveraendert aus
-- 20260801100200_notes_permissions.sql uebernommen -- dem letzten Stand, der sie
-- definiert -- und nur um die files-Paare je Rolle ergaenzt (files.read,
-- files.write und files.share fuer jede Rolle, die bereits in der Matrix
-- vorkommt; files.manage zusaetzlich nur fuer it_admin und gf). Direkte Inserts
-- in role_permissions waeren beim naechsten Lauf von
-- apply_role_permission_matrix() inkonsistent, deshalb der Umweg ueber die
-- Funktion.
--
-- files.share ist bewusst von files.write getrennt: Schreiben aendert Inhalt,
-- Freigeben aendert, wer den Inhalt ueberhaupt sieht.
--
-- Kein GRANT und kein Bucket: das Schema files ist in
-- 20260822090000_files_core.sql abschliessend berechtigt, und die Dateien selbst
-- liegen in oCIS, nicht in storage.buckets.
--
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Berechtigungs-Katalog
-- ─────────────────────────────────────────────────────
insert into public.permissions (key, description)
values
  ('files.read',   'Dateien sehen und herunterladen'),
  ('files.write',  'Dateien hochladen, Ordner anlegen, umbenennen, loeschen'),
  ('files.share',  'Dateien freigeben und Freigaben entziehen'),
  ('files.manage', 'Unternehmens-Ablage verwalten')
on conflict (key) do nothing;

-- ─────────────────────────────────────────────────────
-- 2) Rollen-Matrix erweitern (unveraendert aus 20260801100200 uebernommen,
--    plus files.read/write/share fuer jede vorhandene Rolle und files.manage
--    fuer it_admin/gf)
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
    ('it_admin', 'files.read'), ('it_admin', 'files.write'),
    ('it_admin', 'files.share'), ('it_admin', 'files.manage'),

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
    ('gf', 'files.read'), ('gf', 'files.write'),
    ('gf', 'files.share'), ('gf', 'files.manage'),

    -- HR: hatte bisher NICHTS, nicht einmal Lesezugriff auf Personaldaten.
    ('hr', 'hr.manage'), ('hr', 'hr.read'), ('hr', 'hr.write'),
    ('hr', 'projects.read'),
    ('hr', 'mail.read'), ('hr', 'mail.write'),
    ('hr', 'calendar.read'), ('hr', 'contacts.read'),
    ('hr', 'documents.platform.read'),
    ('hr', 'ai.assist'),
    ('hr', 'notes.read'), ('hr', 'notes.write'),
    ('hr', 'files.read'), ('hr', 'files.write'), ('hr', 'files.share'),

    -- Finance
    ('finance', 'finance.manage'), ('finance', 'finance.read'), ('finance', 'finance.write'),
    ('finance', 'projects.read'), ('finance', 'crm.read'),
    ('finance', 'mail.read'), ('finance', 'mail.write'),
    ('finance', 'calendar.read'), ('finance', 'contacts.read'),
    ('finance', 'documents.platform.read'),
    ('finance', 'ai.assist'),
    ('finance', 'notes.read'), ('finance', 'notes.write'),
    ('finance', 'files.read'), ('finance', 'files.write'), ('finance', 'files.share'),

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
    ('office', 'files.read'), ('office', 'files.write'), ('office', 'files.share'),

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
    ('project_lead', 'files.read'), ('project_lead', 'files.write'),
    ('project_lead', 'files.share'),

    -- Bauleiter/Polier: Baustelle und Bautagebuch — fehlte bisher komplett.
    ('site_manager', 'projects.read'), ('site_manager', 'projects.write'),
    ('site_manager', 'projects.sitelog.read'), ('site_manager', 'projects.sitelog.write'),
    ('site_manager', 'inventory.read'), ('site_manager', 'inventory.write'),
    ('site_manager', 'mail.read'), ('site_manager', 'mail.write'),
    ('site_manager', 'calendar.read'), ('site_manager', 'contacts.read'),
    ('site_manager', 'documents.platform.read'),
    ('site_manager', 'ai.assist'),
    ('site_manager', 'notes.read'), ('site_manager', 'notes.write'),
    ('site_manager', 'files.read'), ('site_manager', 'files.write'),
    ('site_manager', 'files.share'),

    -- Mitarbeiter: eigener Arbeitsbereich.
    ('employee', 'projects.read'),
    ('employee', 'mail.read'),
    ('employee', 'calendar.read'), ('employee', 'contacts.read'),
    ('employee', 'documents.platform.read'),
    ('employee', 'ai.assist'),
    ('employee', 'notes.read'), ('employee', 'notes.write'),
    ('employee', 'files.read'), ('employee', 'files.write'), ('employee', 'files.share');
$$;

comment on function public.role_permission_matrix() is
  'Einzige Quelle der Wahrheit fuer Rolle->Berechtigung. Neue Berechtigungen hier eintragen und apply_role_permission_matrix() aufrufen.';

-- Bestand nachziehen (rein additiv, siehe apply_role_permission_matrix()).
select public.apply_role_permission_matrix();

commit;
