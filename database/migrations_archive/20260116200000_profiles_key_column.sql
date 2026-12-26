create or replace function public.profiles_key_column()
returns text
language sql
stable
as $$
  select case
    when exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'profiles'
        and column_name = 'user_id'
    ) then 'user_id'
    else 'id'
  end;
$$;

grant execute on function public.profiles_key_column() to authenticated;
