-- P6-11: RPC/Trigger derive_email_completion_state (evidence-based)
-- Completion true when: mode != disabled, at least one identity, logging_bcc set,
-- and provider connected if mode=provider.
-- manual_override remains supported as fallback.

CREATE OR REPLACE FUNCTION public.derive_email_completion_state(p_tenant_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mode text;
  v_logging_bcc text;
  v_identity_count int;
  v_provider_connected boolean;
  v_completed boolean := false;
  v_evidence jsonb;
BEGIN
  SELECT mode, logging_bcc INTO v_mode, v_logging_bcc
  FROM public.mail_settings
  WHERE tenant_id = p_tenant_id
  LIMIT 1;

  IF v_mode IS NULL OR v_mode = 'disabled' THEN
    v_evidence := jsonb_build_object('reason', 'mode_disabled_or_missing');
  ELSE
    SELECT count(*) INTO v_identity_count
    FROM public.mail_identities
    WHERE tenant_id = p_tenant_id AND archived = false;

    IF v_identity_count = 0 THEN
      v_evidence := jsonb_build_object('reason', 'no_identity', 'mode', v_mode);
    ELSIF v_logging_bcc IS NULL OR trim(v_logging_bcc) = '' THEN
      v_evidence := jsonb_build_object('reason', 'logging_bcc_missing', 'mode', v_mode, 'identity_count', v_identity_count);
    ELSIF v_mode = 'provider' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.mail_provider_connections pc
        JOIN public.mail_identities mi ON mi.id = pc.identity_id
        WHERE mi.tenant_id = p_tenant_id AND mi.archived = false
          AND pc.status = 'connected'
      ) INTO v_provider_connected;
      IF NOT v_provider_connected THEN
        v_evidence := jsonb_build_object('reason', 'provider_not_connected', 'mode', v_mode);
      ELSE
        v_completed := true;
        v_evidence := jsonb_build_object('mode', v_mode, 'identity_count', v_identity_count, 'provider_connected', true);
      END IF;
    ELSE
      v_completed := true;
      v_evidence := jsonb_build_object('mode', v_mode, 'identity_count', v_identity_count);
    END IF;
  END IF;

  INSERT INTO public.plus_completion_states (tenant_id, addon_id, section_id, completed, completed_at, evidence)
  VALUES (
    p_tenant_id,
    'email_plus',
    'email_settings',
    v_completed,
    CASE WHEN v_completed THEN now() ELSE NULL END,
    v_evidence
  )
  ON CONFLICT (tenant_id, addon_id, section_id)
  DO UPDATE SET
    completed = EXCLUDED.completed,
    completed_at = CASE WHEN EXCLUDED.completed THEN now() ELSE NULL END,
    evidence = EXCLUDED.evidence,
    updated_at = now();
END;
$$;

GRANT EXECUTE ON FUNCTION public.derive_email_completion_state(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.trg_derive_email_completion_state()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  v_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);
  IF v_tenant_id IS NOT NULL THEN
    PERFORM public.derive_email_completion_state(v_tenant_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_mail_settings_derive_completion ON public.mail_settings;
CREATE TRIGGER trg_mail_settings_derive_completion
  AFTER INSERT OR UPDATE OR DELETE ON public.mail_settings
  FOR EACH ROW EXECUTE FUNCTION public.trg_derive_email_completion_state();

DROP TRIGGER IF EXISTS trg_mail_identities_derive_completion ON public.mail_identities;
CREATE TRIGGER trg_mail_identities_derive_completion
  AFTER INSERT OR UPDATE OR DELETE ON public.mail_identities
  FOR EACH ROW EXECUTE FUNCTION public.trg_derive_email_completion_state();

DROP TRIGGER IF EXISTS trg_mail_provider_connections_derive_completion ON public.mail_provider_connections;
CREATE TRIGGER trg_mail_provider_connections_derive_completion
  AFTER INSERT OR UPDATE OR DELETE ON public.mail_provider_connections
  FOR EACH ROW EXECUTE FUNCTION public.trg_derive_email_completion_state();
