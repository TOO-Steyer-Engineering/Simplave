-- Access-Matrix folgt dem Sidebar-Baum: notes, files und calendar
-- fehlten in get_user_access und waren daher nicht uebersteuerbar.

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
    where p.key ~ '^(crm|projects|finance|inventory|hr|mail|settings|roles|users|audit|documents|ai|plus|templates|notifications|collections|chat|notes|files|calendar)\.'
       or p.key in (
         'crm.read','crm.write','crm.manage',
         'projects.read','projects.write','projects.manage',
         'finance.read','finance.write','finance.manage',
         'inventory.read','inventory.write','inventory.manage',
         'hr.read','hr.write','hr.manage',
         'mail.read','mail.write','mail.manage',
         'chat.use'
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
