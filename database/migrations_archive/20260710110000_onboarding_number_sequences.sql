-- Persistierte Nummernkreis-Einstellungen aus dem First-Run-Onboarding.
-- Unabhaengig von core.number_sequences (Werk-Defaults), damit z. B. „Jahreszahl
-- einbinden“ ohne eigenes Praefix zuverlaessig wiederhergestellt wird.

ALTER TABLE public.tenant_settings
  ADD COLUMN IF NOT EXISTS onboarding_number_sequences jsonb NULL;

COMMENT ON COLUMN public.tenant_settings.onboarding_number_sequences IS
  'First-Run-Onboarding: offer/order/invoice — { prefix, includeYear } je Typ.';
