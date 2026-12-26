alter table if exists public.profiles
  add column if not exists locale text;

update public.profiles
set locale = 'de-AT'
where locale is null;

create or replace function public.current_locale()
returns text
language plpgsql
stable
as $$
declare
  has_user_id boolean;
  loc text;
begin
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'user_id'
  ) into has_user_id;

  if has_user_id then
    execute 'select locale from public.profiles where user_id = auth.uid()' into loc;
  else
    execute 'select locale from public.profiles where id = auth.uid()' into loc;
  end if;

  return coalesce(loc, 'de-AT');
end;
$$;

grant execute on function public.current_locale() to authenticated;
