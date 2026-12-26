-- Kanonische Rollen-Berechtigungs-Matrix
-- File: 20260726180000_role_permission_matrix.sql
--
-- AUSGANGSLAGE
-- 15 Migrationen vergeben Berechtigungen, jede als einmaliges INSERT gegen
-- Rollen*namen* zum damaligen Zeitpunkt. bootstrap_with_license vergibt gar
-- keine Rechte. Eine Rolle erhaelt damit nur die Berechtigungen jener
-- Migrationen, die zufaellig liefen, als sie schon existierte und exakt so
-- hiess. Folge im Bestand: 20 von 37 Berechtigungen haengen ausschliesslich am
-- Admin, 'HR' hat gar keine, 'site_manager' kein Bautagebuch. Bei einer
-- Neuinstallation bekommt ueberhaupt niemand ausser dem Admin etwas.
--
-- LOESUNG
-- Eine einzige Quelle der Wahrheit (role_permission_matrix) plus eine
-- idempotente Anwendung. Ein Trigger auf public.roles sorgt dafuer, dass jede
-- kuenftig angelegte Rolle ihre Rechte sofort erhaelt — damit muss
-- bootstrap_with_license nicht angefasst werden, und auch Demo-Seeds und
-- manuell angelegte Rollen sind abgedeckt.
--
-- Wird spaeter eine neue Berechtigung eingefuehrt, genuegt es, sie hier
-- einzutragen und apply_role_permission_matrix() erneut aufzurufen.
--
-- ai.assist steht bewusst bei JEDER Rolle: Der Assistent liest ueber den
-- RLS-Session-Client, und die Fachtabellen pruefen die jeweilige
-- Fachberechtigung selbst (finance_core_can_read() usw.). Wer keine
-- Finanzrechte hat, bekommt ueber den Assistenten auch keine Finanzdaten.
--
-- legal.admin und support.internal bleiben allein beim Admin — Betreiber-,
-- keine Kundenrechte.
--
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Rollennamen normalisieren
-- ─────────────────────────────────────────────────────
-- Historisch existieren Schreibvarianten: 'IT/Admin' und 'it_admin', 'HR' und
-- 'hr', 'Finance' und 'finance'. bootstrap_with_license legt kleingeschrieben
-- an, die Demo-Seeds gross.
create or replace function public.normalize_role_key(p_name text)
returns text
language sql
immutable
as $$
  select case lower(btrim(coalesce(p_name, '')))
    when 'admin' then 'admin'
    when 'it/admin' then 'it_admin'
    when 'it_admin' then 'it_admin'
    when 'gf' then 'gf'
    when 'hr' then 'hr'
    when 'finance' then 'finance'
    when 'office' then 'office'
    when 'project_lead' then 'project_lead'
    when 'projektleiter' then 'project_lead'
    when 'site_manager' then 'site_manager'
    when 'bauleiter' then 'site_manager'
    when 'polier' then 'site_manager'
    when 'employee' then 'employee'
    when 'mitarbeiter' then 'employee'
    else null
  end;
$$;

comment on function public.normalize_role_key(text) is
  'Bildet Schreibvarianten von Rollennamen auf den Matrix-Schluessel ab; NULL = unbekannte Rolle, bleibt unangetastet.';

-- ─────────────────────────────────────────────────────
-- 2) Die Matrix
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

    -- HR: hatte bisher NICHTS, nicht einmal Lesezugriff auf Personaldaten.
    ('hr', 'hr.manage'), ('hr', 'hr.read'), ('hr', 'hr.write'),
    ('hr', 'projects.read'),
    ('hr', 'mail.read'), ('hr', 'mail.write'),
    ('hr', 'calendar.read'), ('hr', 'contacts.read'),
    ('hr', 'documents.platform.read'),
    ('hr', 'ai.assist'),

    -- Finance
    ('finance', 'finance.manage'), ('finance', 'finance.read'), ('finance', 'finance.write'),
    ('finance', 'projects.read'), ('finance', 'crm.read'),
    ('finance', 'mail.read'), ('finance', 'mail.write'),
    ('finance', 'calendar.read'), ('finance', 'contacts.read'),
    ('finance', 'documents.platform.read'),
    ('finance', 'ai.assist'),

    -- Office/Innendienst
    ('office', 'crm.read'), ('office', 'crm.write'),
    ('office', 'contacts.read'), ('office', 'contacts.write'),
    ('office', 'calendar.read'), ('office', 'calendar.write'),
    ('office', 'mail.read'), ('office', 'mail.write'),
    ('office', 'inventory.read'), ('office', 'inventory.write'),
    ('office', 'projects.read'), ('office', 'finance.read'),
    ('office', 'documents.platform.read'),
    ('office', 'ai.assist'),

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

    -- Bauleiter/Polier: Baustelle und Bautagebuch — fehlte bisher komplett.
    ('site_manager', 'projects.read'), ('site_manager', 'projects.write'),
    ('site_manager', 'projects.sitelog.read'), ('site_manager', 'projects.sitelog.write'),
    ('site_manager', 'inventory.read'), ('site_manager', 'inventory.write'),
    ('site_manager', 'mail.read'), ('site_manager', 'mail.write'),
    ('site_manager', 'calendar.read'), ('site_manager', 'contacts.read'),
    ('site_manager', 'documents.platform.read'),
    ('site_manager', 'ai.assist'),

    -- Mitarbeiter: eigener Arbeitsbereich.
    ('employee', 'projects.read'),
    ('employee', 'mail.read'),
    ('employee', 'calendar.read'), ('employee', 'contacts.read'),
    ('employee', 'documents.platform.read'),
    ('employee', 'ai.assist');
$$;

comment on function public.role_permission_matrix() is
  'Einzige Quelle der Wahrheit fuer Rolle->Berechtigung. Neue Berechtigungen hier eintragen und apply_role_permission_matrix() aufrufen.';

-- ─────────────────────────────────────────────────────
-- 3) Anwendung — idempotent, entzieht nichts
-- ─────────────────────────────────────────────────────
-- Bewusst nur additiv: bestehende, manuell vergebene Rechte bleiben erhalten.
-- Ein Entzug waere ein eigener, ausdruecklicher Schritt.
create or replace function public.apply_role_permission_matrix(p_role_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin integer;
  v_matrix integer;
begin
  -- Admin bekommt grundsaetzlich alles — auch kuenftige Berechtigungen.
  insert into public.role_permissions (role_id, permission_id)
  select r.id, p.id
  from public.roles r
  cross join public.permissions p
  where public.normalize_role_key(r.name) = 'admin'
    and (p_role_id is null or r.id = p_role_id)
  on conflict do nothing;

  get diagnostics v_admin = row_count;

  insert into public.role_permissions (role_id, permission_id)
  select r.id, p.id
  from public.roles r
  join public.role_permission_matrix() m
    on m.role_key = public.normalize_role_key(r.name)
  join public.permissions p on p.key = m.permission_key
  where p_role_id is null or r.id = p_role_id
  on conflict do nothing;

  get diagnostics v_matrix = row_count;
  return v_admin + v_matrix;
end;
$$;

comment on function public.apply_role_permission_matrix(uuid) is
  'Traegt fehlende Rechte laut Matrix nach. Rein additiv, idempotent. Ohne Argument fuer alle Rollen aller Mandanten.';

-- ─────────────────────────────────────────────────────
-- 4) Automatik fuer kuenftige Rollen
-- ─────────────────────────────────────────────────────
-- Greift fuer bootstrap_with_license, Demo-Seeds und manuell angelegte Rollen
-- gleichermassen — deshalb ein Trigger statt einer Aenderung am Bootstrap.
create or replace function public.trg_apply_role_permission_matrix()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.apply_role_permission_matrix(new.id);
  return new;
end;
$$;

drop trigger if exists apply_role_permission_matrix_on_insert on public.roles;
create trigger apply_role_permission_matrix_on_insert
after insert on public.roles
for each row execute function public.trg_apply_role_permission_matrix();

-- ─────────────────────────────────────────────────────
-- 5) Bestand nachziehen
-- ─────────────────────────────────────────────────────
select public.apply_role_permission_matrix();

commit;
