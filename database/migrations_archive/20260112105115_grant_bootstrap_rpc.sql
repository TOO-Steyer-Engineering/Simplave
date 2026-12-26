-- Allow PostgREST (anon) to see the RPC function in schema cache
grant execute on function public.bootstrap_with_license(text, text, text) to anon;
grant execute on function public.bootstrap_with_license(text, text, text) to authenticated;
