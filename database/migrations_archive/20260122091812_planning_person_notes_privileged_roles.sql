create or replace function public.is_hr_or_ceo()
returns boolean
language sql
stable
as $$
  select public.has_role_any(array['hr','ceo','admin']);
$$;
