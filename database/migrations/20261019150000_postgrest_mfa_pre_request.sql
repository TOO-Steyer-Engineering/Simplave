-- Zwei-Faktor-Pflicht in der Datenschnittstelle (Befund B-12, Oktober 2026)
-- File: 20261019150000_postgrest_mfa_pre_request.sql
--
-- Bisher prüfte nur der Next-Proxy, ob eine Sitzung den zweiten Faktor bestätigt hat,
-- und der läuft nur für /dashboard, /company, /settings, /support. Mit Passwort allein
-- (aal1) kam man über /heute, Server-Actions auf anderen Pfaden und /api/database an
-- alle Daten. PostgREST ruft jetzt vor jeder Anfrage public.pgrst_pre_request() auf:
-- Hat das Konto einen bestätigten zweiten Faktor, aber das Token nur aal1, wird die
-- Anfrage mit 401 „mfa_required“ abgelehnt. Konten ohne zweiten Faktor sind nicht
-- betroffen; die Einrichtungspflicht (Kulanzzeit) bleibt Sache des Proxys.
--
-- Idempotent.

begin;

create or replace function public.pgrst_pre_request()
returns void
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_claims jsonb;
  v_uid uuid;
begin
  v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  if v_claims is null or coalesce(v_claims->>'role', '') <> 'authenticated' then
    return;
  end if;
  if coalesce(v_claims->>'aal', 'aal1') = 'aal2' then
    return;
  end if;
  v_uid := nullif(v_claims->>'sub', '')::uuid;
  if v_uid is null then
    return;
  end if;
  if exists (
    select 1 from auth.mfa_factors f
    where f.user_id = v_uid and f.status = 'verified'
  ) then
    raise exception 'mfa_required'
      using errcode = 'PT401',
            detail = 'Second factor not verified for this session.';
  end if;
end;
$$;

revoke all on function public.pgrst_pre_request() from public;
grant execute on function public.pgrst_pre_request() to anon, authenticated, service_role;

-- PostgREST liest pgrst.*-Einstellungen von der Rolle, mit der es sich verbindet
-- (je nach Installation postgres oder authenticator).
do $$
declare
  r text;
begin
  foreach r in array array['authenticator', 'postgres'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('alter role %I set pgrst.db_pre_request = %L', r, 'public.pgrst_pre_request');
    end if;
  end loop;
end;
$$;

commit;

notify pgrst, 'reload config';
