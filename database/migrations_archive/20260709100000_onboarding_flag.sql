-- =====================================================
-- Onboarding-Assistent (First-Run): Abschluss-Flag
-- Der Assistent erscheint NUR, wenn der Tenant jungfraeulich ist
-- (kein primaerer Rechtstraeger, keine Bankverbindung, keine HQ-Location)
-- UND dieses Flag noch nicht gesetzt wurde.
-- =====================================================

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz NULL;

-- Jungfraeulichkeits-Check als eine Abfrage (SECURITY DEFINER,
-- damit der Dashboard-Gate-Check billig und RLS-unabhaengig konsistent ist).
CREATE OR REPLACE FUNCTION public.onboarding_state(p_tenant_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'completed_at', (SELECT ts.onboarding_completed_at
                       FROM public.tenant_settings ts
                      WHERE ts.tenant_id = p_tenant_id),
    'has_primary_legal_entity', EXISTS (
      SELECT 1 FROM public.hr_core_legal_entities le
       WHERE le.tenant_id = p_tenant_id AND le.is_primary
    ),
    'has_bank_account', EXISTS (
      SELECT 1 FROM public.company_bank_accounts ba
       WHERE ba.tenant_id = p_tenant_id AND ba.is_active
    ),
    'has_hq_location', EXISTS (
      SELECT 1 FROM public.locations l
       WHERE l.tenant_id = p_tenant_id AND l.type = 'hq'
    )
  );
$$;
GRANT EXECUTE ON FUNCTION public.onboarding_state(uuid) TO authenticated, service_role;
