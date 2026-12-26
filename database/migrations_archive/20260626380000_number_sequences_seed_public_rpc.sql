-- Public RPC wrapper so the app can idempotently ensure default Nummernkreise exist.

begin;

create or replace function public.seed_default_number_sequences_for_tenant(p_tenant uuid default null)
returns void
language plpgsql
security definer
set search_path = core, public
as $$
declare
  v_tenant uuid := coalesce(p_tenant, public.current_tenant_id());
begin
  if v_tenant is null then
    return;
  end if;
  perform core.seed_default_number_sequences_for_tenant(v_tenant);
end;
$$;

revoke all on function public.seed_default_number_sequences_for_tenant(uuid) from public;
grant execute on function public.seed_default_number_sequences_for_tenant(uuid) to authenticated;

commit;
