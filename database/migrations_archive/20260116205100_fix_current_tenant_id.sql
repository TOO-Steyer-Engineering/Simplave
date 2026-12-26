create or replace function public.current_tenant_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  key_col text := 'id';
  v_tenant uuid;
begin
  begin
    key_col := coalesce(public.profiles_key_column(), 'id');
  exception
    when undefined_function then
      key_col := 'id';
  end;

  if key_col = 'user_id' then
    select p.tenant_id into v_tenant
    from public.profiles p
    where p.user_id = auth.uid();
  else
    select p.tenant_id into v_tenant
    from public.profiles p
    where p.id = auth.uid();
  end if;

  return v_tenant;
end;
$$;

grant execute on function public.current_tenant_id() to authenticated;
