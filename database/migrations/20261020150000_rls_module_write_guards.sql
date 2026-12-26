-- Schreibrechte je Modul (Befund B-21, Oktober 2026)
-- File: 20261020150000_rls_module_write_guards.sql
--
-- Rund 70 Tabellen hatten Schreib-Policies, die nur den Mandanten prüfen: Jeder angemeldete
-- Mitarbeiter konnte über die Datenschnittstelle Gehälter, Lohndaten, Urlaubskonten,
-- Bewerber, Projekt-Meilensteine, Gutschriften usw. ändern und sich eigenen Urlaub selbst
-- genehmigen. Zusätzliche RESTRICTIVE-Policies (TO authenticated; mail_service und
-- service_role bleiben unberührt) verlangen jetzt das Modulrecht. Selbstbedienung bleibt:
-- eigener Urlaubs-/Gleitzeitantrag (anlegen, offen ändern, stornieren), Entscheidung durch
-- Vorgesetzte (nie über den eigenen Antrag), eigener Stundenzettel-Upload.
--
-- Außerdem:
--   - aggregate_period_data(p_pay_period_id) lief ohne jede Prüfung für jede Firma
--     (auch anon); jetzt nur eigene Firma und HR.
--   - planning_*_for_tenant(p_tenant) waren für anon/authenticated aufrufbar; nur noch
--     intern (Trigger/Definer-Funktionen).
--   - Protokolltabellen (employee_change_log, capability_grant_log, email_sync_logs)
--     schreiben nur noch Trigger und Dienste.
--
-- Offen (eigener Schritt): Support-Tickets (Hub-Abgleich schreibt heute als Nutzer).
--
-- Idempotent.

begin;

create or replace function public._b21_guard(
  p_table text,
  p_insert text,
  p_update_using text,
  p_update_check text,
  p_delete text
)
returns void
language plpgsql
as $$
begin
  execute format('drop policy if exists b21_insert_guard on %s', p_table);
  execute format('drop policy if exists b21_update_guard on %s', p_table);
  execute format('drop policy if exists b21_delete_guard on %s', p_table);
  execute format('create policy b21_insert_guard on %s as restrictive for insert to authenticated with check (%s)', p_table, p_insert);
  execute format('create policy b21_update_guard on %s as restrictive for update to authenticated using (%s) with check (%s)', p_table, p_update_using, p_update_check);
  execute format('create policy b21_delete_guard on %s as restrictive for delete to authenticated using (%s)', p_table, p_delete);
end;
$$;

do $$
declare
  t text;
  hr constant text := 'public.hr_core_can_manage()';
  inv constant text := '(public.has_permission(''inventory.write'') or public.has_permission(''inventory.manage'') or public.has_plus_admin())';
  proj_write constant text := '(public.has_permission(''projects.write'') or public.has_permission(''projects.manage'') or public.can_manage_project(project_id))';
  proj_manage constant text := '(public.has_permission(''projects.manage'') or public.has_tenant_role(array[''admin'',''office'']) or public.can_manage_project(project_id))';
  planning constant text := '(public.has_tenant_role(array[''admin'',''office'']) or public.has_permission(''settings.manage'') or public.has_plus_admin())';
  own_pending constant text := '(employee_id = public.current_employee_id() and status = ''PENDING'')';
  managed_by_me constant text := '(employee_id <> public.current_employee_id() and employee_id in (select e.id from public.hr_core_employees e where e.manager_employee_id = public.current_employee_id()))';
begin
  -- HR core: nur HR (hr.manage oder Rollen admin, IT/Admin, office, hr)
  foreach t in array array[
    'public.hr_core_payroll_inputs', 'public.hr_core_payroll_input_lines', 'public.hr_core_pay_periods',
    'public.hr_core_export_runs', 'public.hr_core_export_files', 'public.hr_core_export_errors',
    'public.hr_core_absence_aggregates_monthly', 'public.hr_core_time_aggregates_monthly',
    'public.hr_core_datev_targets', 'public.hr_core_datev_code_mappings', 'public.hr_core_employee_allowances',
    'public.hr_core_leave_balances', 'public.hr_core_overtime_balances', 'public.hr_core_minijob_tracking',
    'public.hr_core_salary_records', 'public.hr_core_salary_adjustments', 'public.hr_core_pay_grades',
    'public.hr_core_payroll_profiles', 'public.hr_core_payroll_validation_results', 'public.hr_core_payroll_approvals',
    'public.hr_core_payroll_input_codes', 'public.hr_core_integration_endpoints', 'public.hr_core_validation_rules',
    'public.hr_core_employee_work_schedules', 'public.hr_core_leave_types', 'public.departments',
    -- HR plus
    'public.hr_plus_candidates', 'public.hr_plus_candidate_activities', 'public.hr_plus_capability_definitions',
    'public.hr_plus_capability_grants', 'public.hr_plus_checklist_templates', 'public.hr_plus_checklist_template_items',
    'public.hr_plus_employee_checklists', 'public.hr_plus_employee_checklist_items', 'public.hr_plus_clothing_inventory',
    'public.hr_plus_clothing_issues', 'public.hr_plus_collective_agreements', 'public.hr_plus_pay_grade_definitions',
    'public.hr_plus_pay_grade_versions', 'public.hr_plus_pay_grade_values', 'public.hr_plus_employee_pay_assignments',
    'public.hr_plus_qualification_catalog', 'public.hr_plus_recruiting_pipelines'
  ] loop
    perform public._b21_guard(t, hr, hr, hr, hr);
  end loop;

  perform public._b21_guard('public.custom_field_values',
    '(' || hr || ' or public.has_permission(''hr.write''))',
    '(' || hr || ' or public.has_permission(''hr.write''))',
    '(' || hr || ' or public.has_permission(''hr.write''))',
    '(' || hr || ' or public.has_permission(''hr.write''))');
  perform public._b21_guard('public.custom_fields',
    '(public.has_permission(''custom_fields.manage'') or public.has_permission(''settings.manage'') or public.has_plus_admin())',
    '(public.has_permission(''custom_fields.manage'') or public.has_permission(''settings.manage'') or public.has_plus_admin())',
    '(public.has_permission(''custom_fields.manage'') or public.has_permission(''settings.manage'') or public.has_plus_admin())',
    '(public.has_permission(''custom_fields.manage'') or public.has_permission(''settings.manage'') or public.has_plus_admin())');

  -- Urlaub und Gleitzeit: eigener Antrag, Vorgesetzte, HR
  foreach t in array array['public.hr_core_leave_requests', 'public.hr_core_flextime_requests'] loop
    perform public._b21_guard(t,
      '(' || hr || ' or ' || own_pending || ')',
      '(' || hr || ' or ' || managed_by_me || ' or ' || own_pending || ')',
      '(' || hr || ' or ' || managed_by_me || ' or (employee_id = public.current_employee_id() and status in (''PENDING'', ''CANCELLED'')))',
      hr);
  end loop;

  perform public._b21_guard('public.hr_core_timesheet_uploads',
    '(' || hr || ' or employee_id = public.current_employee_id())', hr, hr, hr);

  -- Protokolle: nur Trigger/Dienste
  foreach t in array array['public.hr_core_employee_change_log', 'public.hr_plus_capability_grant_log', 'mail.email_sync_logs'] loop
    perform public._b21_guard(t, 'false', 'false', 'false', 'false');
  end loop;

  -- Inventar
  foreach t in array array['public.hr_core_assets', 'public.hr_core_asset_categories', 'public.hr_core_asset_assignments', 'public.hr_core_employee_clothing_sizes'] loop
    perform public._b21_guard(t, inv, inv, inv, inv);
  end loop;

  -- Mail
  perform public._b21_guard('mail.email_ai_file_runs',
    'mail.can_use_account(account_id)', 'mail.can_use_account(account_id)', 'mail.can_use_account(account_id)', 'mail.can_use_account(account_id)');
  perform public._b21_guard('mail.email_ai_file_suggestions',
    'exists (select 1 from mail.email_ai_file_runs r where r.id = run_id and mail.can_use_account(r.account_id))',
    'exists (select 1 from mail.email_ai_file_runs r where r.id = run_id and mail.can_use_account(r.account_id))',
    'exists (select 1 from mail.email_ai_file_runs r where r.id = run_id and mail.can_use_account(r.account_id))',
    'exists (select 1 from mail.email_ai_file_runs r where r.id = run_id and mail.can_use_account(r.account_id))');
  perform public._b21_guard('mail.email_events',
    '(actor_user_id = auth.uid() and (account_id is null or mail.can_use_account(account_id)))', 'false', 'false', 'false');
  perform public._b21_guard('mail.email_tags',
    '(public.has_permission(''mail.write'') or mail.can_manage_accounts())',
    '(public.has_permission(''mail.write'') or mail.can_manage_accounts())',
    '(public.has_permission(''mail.write'') or mail.can_manage_accounts())',
    '(public.has_permission(''mail.write'') or mail.can_manage_accounts())');
  foreach t in array array['mail.email_rules', 'mail.email_settings', 'mail.email_templates'] loop
    perform public._b21_guard(t, 'mail.can_manage_accounts()', 'mail.can_manage_accounts()', 'mail.can_manage_accounts()', 'mail.can_manage_accounts()');
  end loop;

  -- Projekte
  foreach t in array array['public.project_milestones', 'public.project_status_updates'] loop
    perform public._b21_guard(t, proj_write, proj_write, proj_write, proj_write);
  end loop;
  foreach t in array array['public.project_member_meta', 'public.project_assignments', 'public.project_external_resources'] loop
    perform public._b21_guard(t, proj_manage, proj_manage, proj_manage, proj_manage);
  end loop;

  -- Planung (Einstellungen)
  foreach t in array array['public.tenant_planning_type_settings', 'public.tenant_custom_planning_types', 'public.tenant_planning_settings'] loop
    perform public._b21_guard(t, planning, planning, planning, planning);
  end loop;
  perform public._b21_guard('public.planning_people',
    '(' || planning || ' or ' || hr || ')', '(' || planning || ' or ' || hr || ')',
    '(' || planning || ' or ' || hr || ')', '(' || planning || ' or ' || hr || ')');

  -- Finanzen
  perform public._b21_guard('finance.credit_notes',
    'public.finance_core_can_write()', 'public.finance_core_can_write()', 'public.finance_core_can_write()', 'public.finance_core_can_write()');
  perform public._b21_guard('public.finance_invoice_email_logs',
    '(created_by = auth.uid() and public.finance_core_can_read())', 'false', 'false', 'false');
end;
$$;

drop function public._b21_guard(text, text, text, text, text);

-- Projektfotos im Speicher: Schreiben nur mit Projektrecht (andere Buckets unberührt)
drop policy if exists b21_project_photos_write_guard on storage.objects;
drop policy if exists b21_project_photos_update_guard on storage.objects;
drop policy if exists b21_project_photos_delete_guard on storage.objects;
create policy b21_project_photos_write_guard on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'project-photos' or public.has_permission('projects.write') or public.has_permission('projects.manage'));
create policy b21_project_photos_update_guard on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'project-photos' or public.has_permission('projects.write') or public.has_permission('projects.manage'));
create policy b21_project_photos_delete_guard on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'project-photos' or public.has_permission('projects.write') or public.has_permission('projects.manage'));

-- Vorlagen-Dokumente: kein Code schreibt sie als Nutzer
revoke insert, update, delete on templates_core.generated_documents from authenticated, anon;

-- Planungs-Seeds mit Firmenparameter: nur intern
revoke execute on function public.planning_people_sync_from_employees_for_tenant(uuid) from public, anon, authenticated;
revoke execute on function public.planning_seed_defaults_for_tenant(uuid) from public, anon, authenticated;

-- Lohn-Aggregation: eigene Firma, nur HR
do $$
declare
  d text;
begin
  d := pg_get_functiondef('public.aggregate_period_data(uuid)'::regprocedure);
  if position('b21_guard' in d) = 0 then
    if position('IF v_tenant_id IS NULL THEN RETURN; END IF;' in d) = 0 then
      raise exception 'aggregate_period_data: Einstiegspunkt für die Prüfung nicht gefunden';
    end if;
    d := replace(d, 'IF v_tenant_id IS NULL THEN RETURN; END IF;',
      'IF v_tenant_id IS NULL THEN RETURN; END IF;
  -- b21_guard: nur eigene Firma und HR; Server (service_role) ausgenommen
  PERFORM public.finance_assert_tenant_scope(v_tenant_id);
  IF coalesce(auth.role(), ''anon'') IN (''authenticated'', ''anon'') AND NOT public.hr_core_can_manage() THEN
    RAISE EXCEPTION ''Permission denied: HR required'' USING ERRCODE = ''42501'';
  END IF;');
    execute d;
  end if;
end;
$$;
revoke execute on function public.aggregate_period_data(uuid) from public, anon;
grant execute on function public.aggregate_period_data(uuid) to authenticated, service_role;

commit;

notify pgrst, 'reload schema';
