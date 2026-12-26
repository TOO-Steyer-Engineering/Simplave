-- Interne Nachrichten: notifications.write
-- File: 20260828120000_notifications_write_permission.sql
--
-- Neue Berechtigung, damit Admins/HR (und per Access-Override einzelne Personen)
-- Rundschreiben an Kollegen senden koennen. Eintraege landen in
-- hr_core_notifications (Glocke + Live-Toast).
--
-- Rollen->Berechtigung hat genau eine Quelle der Wahrheit:
-- public.role_permission_matrix(). Die Funktion wird unveraendert aus
-- 20260822090100_files_permissions.sql uebernommen und nur um
-- notifications.write fuer it_admin, gf und hr ergaenzt.
--
-- get_user_access muss notifications.* kennen, sonst erscheint die Zeile
-- in der Access-Matrix nicht und der Admin kann niemandem die Freigabe geben.
--
-- Idempotent.

begin;

insert into public.permissions (key, description)
values
  ('notifications.write', 'Interne Nachrichten an Kollegen senden')
on conflict (key) do nothing;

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
    ('it_admin', 'notifications.write'),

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
    ('gf', 'notifications.write'),

    -- HR: hatte bisher NICHTS, nicht einmal Lesezugriff auf Personaldaten.
    ('hr', 'hr.manage'), ('hr', 'hr.read'), ('hr', 'hr.write'),
    ('hr', 'projects.read'),
    ('hr', 'mail.read'), ('hr', 'mail.write'),
    ('hr', 'calendar.read'), ('hr', 'contacts.read'),
    ('hr', 'documents.platform.read'),
    ('hr', 'ai.assist'),
    ('hr', 'notes.read'), ('hr', 'notes.write'),
    ('hr', 'files.read'), ('hr', 'files.write'), ('hr', 'files.share'),
    ('hr', 'notifications.write'),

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

select public.apply_role_permission_matrix();

create or replace function public.get_user_access(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
  v_result jsonb := '[]'::jsonb;
  v_perm record;
  v_granted boolean;
  v_source text;
begin
  if not public.has_permission('roles.manage') then
    raise exception 'roles.manage required';
  end if;

  v_tenant := public.current_tenant_id();
  if v_tenant is null then
    return '[]'::jsonb;
  end if;

  for v_perm in
    select p.id, p.key
    from public.permissions p
    where p.key ~ '^(crm|projects|finance|inventory|hr|mail|settings|roles|users|audit|documents|ai|plus|templates|notifications)\.'
       or p.key in (
         'crm.read','crm.write','crm.manage',
         'projects.read','projects.write','projects.manage',
         'finance.read','finance.write','finance.manage',
         'inventory.read','inventory.write','inventory.manage',
         'hr.read','hr.write','hr.manage',
         'mail.read','mail.write','mail.manage'
       )
    order by p.key
  loop
    v_source := 'none';
    v_granted := false;

    if exists (
      select 1
      from public.user_permission_overrides upo
      where upo.user_id = p_user_id
        and upo.tenant_id = v_tenant
        and upo.permission_id = v_perm.id
        and upo.is_granted = false
        and (upo.valid_until is null or upo.valid_until > now())
    ) then
      v_granted := false;
      v_source := 'override_deny';
    elsif exists (
      select 1
      from public.user_permission_overrides upo
      where upo.user_id = p_user_id
        and upo.tenant_id = v_tenant
        and upo.permission_id = v_perm.id
        and upo.is_granted = true
        and (upo.valid_until is null or upo.valid_until > now())
    ) then
      v_granted := true;
      v_source := 'override_grant';
    elsif exists (
      select 1
      from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      join public.role_permissions rp on rp.role_id = r.id
      where ur.user_id = p_user_id
        and ur.tenant_id = v_tenant
        and r.tenant_id = v_tenant
        and rp.permission_id = v_perm.id
    ) then
      v_granted := true;
      v_source := 'role';
    end if;

    v_result := v_result || jsonb_build_array(
      jsonb_build_object(
        'permission_key', v_perm.key,
        'permission_id', v_perm.id,
        'granted', v_granted,
        'source', v_source
      )
    );
  end loop;

  return v_result;
end;
$$;

grant execute on function public.get_user_access(uuid) to authenticated;

commit;
