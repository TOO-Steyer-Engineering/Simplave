-- Nummernkreise: Zugriff nur auf die eigene Firma (Befund B-16, Oktober 2026)
-- File: 20261020110000_core_number_sequences_tenant_guard.sql
--
-- core.next_number und core.next_number_or_null laufen als SECURITY DEFINER, nehmen die
-- Firma als Parameter und waren für anon und authenticated freigegeben; das Schema core
-- ist über PostgREST erreichbar. Damit konnte jeder, auch ohne Anmeldung, Rechnungs-,
-- Kunden- oder Lieferantennummern einer beliebigen Firma verbrauchen (Lücken im
-- Nummernkreis, GoBD). Dasselbe galt für die Wrapper
-- public.try_next_core_sequence_number_for_tenant und
-- public.seed_default_number_sequences_for_tenant.
--
-- Die Kernfunktionen werden nur noch von anderen Datenbankfunktionen (SECURITY DEFINER)
-- aufgerufen; die direkte Freigabe entfällt. Die Wrapper prüfen die Firma
-- (public.finance_assert_tenant_scope: Nutzer nur die eigene, service_role jede).
-- anon verliert alle Nummernfunktionen.
--
-- Idempotent.

begin;

revoke execute on function core.next_number(uuid, text, uuid) from public, anon, authenticated;
revoke execute on function core.next_number(uuid, text, uuid, jsonb) from public, anon, authenticated;
revoke execute on function core.next_number_or_null(uuid, text, uuid) from public, anon, authenticated;
revoke execute on function core.next_number_or_null(uuid, text, uuid, jsonb) from public, anon, authenticated;

-- Je zwei Überladungen (mit und ohne p_context, beide mit Defaults) machten jeden Aufruf
-- über PostgREST mehrdeutig (PGRST203): die App bekam nie eine Nummer aus dem Kreis und
-- fiel auf Zufallsnummern (RE-YYYY-xxxxxxxx) zurück. Die Variante mit p_context deckt
-- beide Aufrufe ab.
drop function if exists public.try_next_core_sequence_number_for_tenant(uuid, text, uuid);
drop function if exists public.try_next_core_sequence_number(text, uuid);

create or replace function public.try_next_core_sequence_number_for_tenant(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid default null::uuid,
  p_context jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = core, public
as $$
begin
  perform public.finance_assert_tenant_scope(p_tenant_id);
  return core.next_number_or_null(p_tenant_id, p_type, p_site_id, coalesce(p_context, '{}'::jsonb));
end;
$$;

create or replace function public.seed_default_number_sequences_for_tenant(p_tenant uuid default null::uuid)
returns void
language plpgsql
security definer
set search_path = core, public
as $$
declare
  v_tenant uuid;
begin
  v_tenant := coalesce(p_tenant, public.current_tenant_id());
  if v_tenant is null then
    return;
  end if;
  perform public.finance_assert_tenant_scope(v_tenant);
  perform core.seed_default_number_sequences_for_tenant(v_tenant);
  perform core.seed_inventory_number_sequences_for_tenant(v_tenant);
end;
$$;

revoke execute on function public.try_next_core_sequence_number_for_tenant(uuid, text, uuid, jsonb) from public, anon;
revoke execute on function public.seed_default_number_sequences_for_tenant(uuid) from public, anon;
revoke execute on function public.try_next_core_sequence_number(text, uuid, jsonb) from public, anon;
revoke execute on function public.finance_next_invoice_number(uuid, integer) from public, anon;
revoke execute on function public.finance_issue_invoice(uuid) from public, anon;
grant execute on function public.try_next_core_sequence_number_for_tenant(uuid, text, uuid, jsonb) to authenticated, service_role;
grant execute on function public.seed_default_number_sequences_for_tenant(uuid) to authenticated, service_role;

commit;

notify pgrst, 'reload schema';
