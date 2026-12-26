-- =====================================================
-- TOTP-MFA: Bypass fuer Entwicklungs-User
-- =====================================================
-- Der reine Entwicklungs-Account 'test-admin@local.test.invalid' soll von der
-- 2FA-Pflicht ausgenommen sein (kein Erinnerungs-Banner, keine Erzwingung im
-- Proxy). Die Login-Code-Abfrage (AAL2) bleibt davon unberuehrt, greift aber
-- ohnehin nur, wenn ein verifizierter Faktor existiert.
--
-- Umsetzung zentral in get_my_mfa_status(), da Banner UND proxy.ts ausschliesslich
-- diese RPC auswerten: fuer den Dev-User wird enrolled=true / grace_expired=false
-- zurueckgegeben.

CREATE OR REPLACE FUNCTION public.get_my_mfa_status()
RETURNS TABLE(enrolled boolean, deadline timestamptz, grace_expired boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_started timestamptz;
  v_enrolled boolean := false;
  v_email text;
BEGIN
  SELECT p.mfa_grace_started_at INTO v_started
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_started IS NULL THEN
    RETURN;
  END IF;

  -- Dev-User: von der 2FA-Pflicht ausnehmen.
  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = auth.uid();
  IF lower(coalesce(v_email, '')) = 'test-admin@local.test.invalid' THEN
    enrolled := true;
    deadline := v_started + interval '5 days';
    grace_expired := false;
    RETURN NEXT;
    RETURN;
  END IF;

  IF to_regclass('auth.mfa_factors') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = $1 AND f.status = ''verified'')'
      INTO v_enrolled
      USING auth.uid();
  END IF;

  enrolled := v_enrolled;
  deadline := v_started + interval '5 days';
  grace_expired := now() > (v_started + interval '5 days');
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_mfa_status() TO authenticated;
