-- delete_tenant_task_status: completed_at beim Retarget setzen
-- File: 20260908120100_tenant_task_status_delete_completed_at.sql
-- Idempotent.

begin;

create or replace function public.delete_tenant_task_status(
  p_source_key text,
  p_target_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_source_kind text;
  v_target_exists boolean;
  v_remaining_active int;
begin
  if not public.has_tenant_role(ARRAY['admin', 'IT/Admin', 'office']::text[]) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select kind
    into v_source_kind
  from public.tenant_task_statuses
  where tenant_id = v_tenant_id
    and status_key = p_source_key;

  if v_source_kind is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_source_kind <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'system');
  end if;

  if p_source_key = p_target_key then
    return jsonb_build_object('ok', false, 'error', 'same_target');
  end if;

  select exists (
    select 1
    from public.tenant_task_statuses
    where tenant_id = v_tenant_id
      and status_key = p_target_key
  )
  into v_target_exists;

  if not v_target_exists then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  select count(*)::int
    into v_remaining_active
  from public.tenant_task_statuses
  where tenant_id = v_tenant_id
    and kind = 'active'
    and status_key <> p_source_key;

  if v_remaining_active = 0 then
    return jsonb_build_object('ok', false, 'error', 'last_active');
  end if;

  update public.tenant_tasks t
  set
    status = p_target_key,
    completed_at = case when target.kind = 'done' then now() else null end
  from public.tenant_task_statuses target
  where t.tenant_id = v_tenant_id
    and t.status = p_source_key
    and target.tenant_id = v_tenant_id
    and target.status_key = p_target_key;

  delete from public.tenant_task_statuses
  where tenant_id = v_tenant_id
    and status_key = p_source_key;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.delete_tenant_task_status(text, text) to authenticated;

commit;
