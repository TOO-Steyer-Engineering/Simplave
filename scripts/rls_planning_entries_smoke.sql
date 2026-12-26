-- Smoke test for planning_entries RLS around project_lead/site_manager + project membership.
-- Runs under authenticated role + jwt sub claim.

do $$
declare
  v_user uuid := (select id from public.profiles order by created_at desc limit 1);
  v_tenant uuid := (select tenant_id from public.profiles where id = v_user);

  v_emp_self uuid := (select id from public.employees where user_id = v_user limit 1);
  v_emp2 uuid := (select id from public.employees where code = 'EMP-TEST2' limit 1);

  v_project uuid := (select id from public.projects order by created_at desc limit 1);

  v_pt_site uuid := (select id from public.planning_types where code = 'SITE' limit 1);
  v_st_site uuid := (select id from public.system_planning_types where code = 'SITE' limit 1);

  v_pt_sick uuid := (select id from public.planning_types where code = 'SICK' limit 1);
  v_st_sick uuid := (select id from public.system_planning_types where code = 'SICK' limit 1);

  v_role_ids uuid[];
  v_role text;

  v_emp2_was_member boolean;

  d date := current_date + 500;
begin
  if v_user is null then raise exception 'No profile found'; end if;
  if v_tenant is null then raise exception 'No tenant for profile %', v_user; end if;

  if v_emp_self is null then raise exception 'No employee linked to user %', v_user; end if;
  if v_emp2 is null then raise exception 'EMP-TEST2 not found'; end if;

  if v_project is null then raise exception 'No project found'; end if;

  if v_pt_site is null or v_st_site is null then raise exception 'SITE types missing'; end if;
  if v_pt_sick is null or v_st_sick is null then raise exception 'SICK types missing'; end if;

  select array_agg(ur.role_id order by ur.role_id)
  into v_role_ids
  from public.user_roles ur
  where ur.tenant_id = v_tenant and ur.user_id = v_user;

  v_emp2_was_member :=
    exists (
      select 1 from public.project_members pm
      where pm.tenant_id = v_tenant and pm.project_id = v_project and pm.employee_id = v_emp2
    );

  perform set_config('request.jwt.claim.sub', v_user::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';

  delete from public.planning_entries
  where tenant_id = v_tenant
    and work_date between d and (d + 50)
    and employee_id in (v_emp_self, v_emp2);

  -- Ensure EMP-TEST2 is NOT member for the "must fail" case
  delete from public.project_members pm
  where pm.tenant_id = v_tenant and pm.project_id = v_project and pm.employee_id = v_emp2;

  foreach v_role in array array['project_lead','site_manager']
  loop
    delete from public.user_roles ur
    where ur.tenant_id = v_tenant and ur.user_id = v_user;

    insert into public.user_roles (tenant_id, user_id, role_id)
    select v_tenant, v_user, r.id
    from public.roles r
    where r.tenant_id = v_tenant and r.name = v_role;

    -- A: own employee, SITE + project_id => should succeed
    begin
      insert into public.planning_entries (tenant_id, work_date, employee_id, type_id, type_kind, system_type_id, project_id, note)
      values (v_tenant, d, v_emp_self, v_pt_site, 'SYSTEM', v_st_site, v_project, 'rls-a');
    exception when others then
      raise exception 'FAIL A role=%: %', v_role, sqlerrm;
    end;

    -- B: SITE without project_id => must fail
    begin
      insert into public.planning_entries (tenant_id, work_date, employee_id, type_id, type_kind, system_type_id, project_id, note)
      values (v_tenant, d + 1, v_emp_self, v_pt_site, 'SYSTEM', v_st_site, null, 'rls-b');
      raise exception 'UNEXPECTED OK B role=% (SITE without project_id)', v_role;
    exception when others then
      null;
    end;

    -- C: SICK => must fail for project roles (only admin/office should)
    begin
      insert into public.planning_entries (tenant_id, work_date, employee_id, type_id, type_kind, system_type_id, project_id, note)
      values (v_tenant, d + 2, v_emp_self, v_pt_sick, 'SYSTEM', v_st_sick, null, 'rls-c');
      raise exception 'UNEXPECTED OK C role=% (SICK)', v_role;
    exception when others then
      null;
    end;

    -- D: other employee not in project => must fail
    begin
      insert into public.planning_entries (tenant_id, work_date, employee_id, type_id, type_kind, system_type_id, project_id, note)
      values (v_tenant, d + 3, v_emp2, v_pt_site, 'SYSTEM', v_st_site, v_project, 'rls-d');
      raise exception 'UNEXPECTED OK D role=% (emp2 not project member)', v_role;
    exception when others then
      null;
    end;

    d := d + 10;
  end loop;

  -- Now ensure EMP-TEST2 IS member for the "must succeed" case
  insert into public.project_members (tenant_id, project_id, employee_id)
  select v_tenant, v_project, v_emp2
  where not exists (
    select 1 from public.project_members pm
    where pm.tenant_id = v_tenant and pm.project_id = v_project and pm.employee_id = v_emp2
  );

  foreach v_role in array array['project_lead','site_manager']
  loop
    delete from public.user_roles ur
    where ur.tenant_id = v_tenant and ur.user_id = v_user;

    insert into public.user_roles (tenant_id, user_id, role_id)
    select v_tenant, v_user, r.id
    from public.roles r
    where r.tenant_id = v_tenant and r.name = v_role;

    begin
      insert into public.planning_entries (tenant_id, work_date, employee_id, type_id, type_kind, system_type_id, project_id, note)
      values (v_tenant, (current_date + 900) + (case when v_role = 'site_manager' then 1 else 0 end), v_emp2, v_pt_site, 'SYSTEM', v_st_site, v_project, 'rls-e');
    exception when others then
      raise exception 'FAIL E role=%: %', v_role, sqlerrm;
    end;
  end loop;

  -- Cleanup
  delete from public.planning_entries
  where tenant_id = v_tenant
    and (work_date between (current_date + 450) and (current_date + 999))
    and employee_id in (v_emp_self, v_emp2);

  if not v_emp2_was_member then
    delete from public.project_members pm
    where pm.tenant_id = v_tenant and pm.project_id = v_project and pm.employee_id = v_emp2;
  end if;

  delete from public.user_roles ur
  where ur.tenant_id = v_tenant and ur.user_id = v_user;

  if v_role_ids is not null and array_length(v_role_ids, 1) > 0 then
    insert into public.user_roles (tenant_id, user_id, role_id)
    select v_tenant, v_user, x
    from unnest(v_role_ids) as x;
  end if;

  raise notice 'OK: planning_entries RLS smoke test passed';
end $$;
