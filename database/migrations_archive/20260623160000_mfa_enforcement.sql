-- =====================================================
-- TOTP-MFA Enforcement
-- =====================================================
-- Verpflichtende 2FA (TOTP) spaetestens 5 Tage nach "Registrierung".
-- Da es keinen Self-Service-Signup gibt, entspricht "Registrierung" der
-- Profil-Anlage (public.profiles). Der 5-Tage-Anker wird pro Profil
-- gespeichert; Bestandsprofile erhalten den Migrationszeitpunkt, damit sie
-- nicht sofort ausgesperrt werden, sondern eine faire Frist bekommen.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS mfa_grace_started_at timestamptz NOT NULL DEFAULT now();

-- Liefert den MFA-Status des aktuellen Users:
--   enrolled       = besitzt mindestens einen verifizierten TOTP-Faktor
--   deadline       = Zeitpunkt, ab dem 2FA verpflichtend ist
--   grace_expired  = Frist bereits ueberschritten
-- SECURITY DEFINER, da der Faktor-Status im auth-Schema (auth.mfa_factors)
-- liegt und fuer authenticated normalerweise nicht direkt lesbar ist.
-- plpgsql + to_regclass-Guard: GoTrue legt auth.mfa_factors erst beim Start an;
-- so scheitert weder die Migration noch der Aufruf, falls die Tabelle (noch)
-- fehlt.
CREATE OR REPLACE FUNCTION public.get_my_mfa_status()
RETURNS TABLE(enrolled boolean, deadline timestamptz, grace_expired boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_started timestamptz;
  v_enrolled boolean := false;
BEGIN
  SELECT p.mfa_grace_started_at INTO v_started
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_started IS NULL THEN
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
