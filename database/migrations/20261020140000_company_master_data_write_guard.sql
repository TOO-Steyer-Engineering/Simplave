-- Firmen-Stammdaten nur für Verwaltende (Befund B-20, Oktober 2026)
-- File: 20261020140000_company_master_data_write_guard.sql
--
-- Firmeneinstellungen, Bankkonten der Firma, Gesellschaften, Standorte, Branding und die
-- Rechnungszähler hatten Schreib-Policies, die nur den Mandanten prüfen; die Server-Actions
-- (Firmenprofil, Bankkonten, Sprache & Formate) prüfen kein Recht. Jeder Mitarbeiter konnte
-- so Firmenname, USt-IdNr, Sitzungs-Timeout oder die IBAN auf den Rechnungen ändern
-- (Zahlungen umleiten) und Rechnungsnummern verschieben.
--
-- Zusätzliche RESTRICTIVE-Policies (mit den bestehenden UND-verknüpft) verlangen fürs
-- Schreiben Admin, settings.manage oder finance.manage; in tenant_settings zusätzlich die
-- Modulrechte der Seiten, die dort eigene Spalten pflegen (Dokumente, Dateien, Mail-Signatur).
-- Lesen bleibt unverändert. Die Rechnungszähler schreibt nur noch die Nummernfunktion.
-- Server (service_role) ist nicht betroffen.
--
-- Idempotent.

begin;

create or replace function public.can_manage_company_master_data()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_plus_admin()
      or public.has_permission('settings.manage')
      or public.has_permission('finance.manage');
$$;

revoke all on function public.can_manage_company_master_data() from public;
grant execute on function public.can_manage_company_master_data() to authenticated, service_role;

do $$
declare
  t text;
  op text;
  pred text;
begin
  foreach t in array array[
    'public.company_bank_accounts',
    'public.company_bank_account_capabilities',
    'public.company_bank_account_correspondents',
    'public.company_bank_migration_review',
    'public.hr_core_legal_entities',
    'public.locations',
    'core.company_branding',
    'public.tenant_settings'
  ] loop
    pred := case
      when t = 'public.tenant_settings' then
        '(public.can_manage_company_master_data()'
        || ' or public.has_permission(''documents.platform.manage'')'
        || ' or public.has_permission(''files.manage'')'
        || ' or public.has_permission(''mail.manage''))'
      else 'public.can_manage_company_master_data()'
    end;
    foreach op in array array['insert', 'update', 'delete'] loop
      execute format('drop policy if exists %I on %s', 'master_data_' || op || '_guard', t);
      if op = 'insert' then
        execute format(
          'create policy %I on %s as restrictive for insert to authenticated with check (%s)',
          'master_data_' || op || '_guard', t, pred);
      elsif op = 'update' then
        execute format(
          'create policy %I on %s as restrictive for update to authenticated using (%s) with check (%s)',
          'master_data_' || op || '_guard', t, pred, pred);
      else
        execute format(
          'create policy %I on %s as restrictive for delete to authenticated using (%s)',
          'master_data_' || op || '_guard', t, pred);
      end if;
    end loop;
  end loop;
end;
$$;

-- Rechnungszähler: nur über finance_next_invoice_number (SECURITY DEFINER).
revoke insert, update, delete on public.finance_invoice_counters from authenticated, anon;

commit;
