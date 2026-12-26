-- P3-00: plus_completion_states - tenant/addon/section completion tracking
-- Spec: p3_plus_module_integration_badges_setup_tasks

CREATE TABLE IF NOT EXISTS public.plus_completion_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_id text NOT NULL,
  section_id text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  evidence jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_plus_completion_states UNIQUE (tenant_id, addon_id, section_id)
);

CREATE INDEX IF NOT EXISTS idx_plus_completion_states_tenant_addon
  ON public.plus_completion_states(tenant_id, addon_id);

CREATE TRIGGER plus_completion_states_updated_at
  BEFORE UPDATE ON public.plus_completion_states
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.plus_completion_states ENABLE ROW LEVEL SECURITY;

CREATE POLICY plus_completion_states_tenant_admin ON public.plus_completion_states
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_plus_admin())
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_plus_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.plus_completion_states TO authenticated;

-- RPC: plus_set_completion_state - plus_admin only
CREATE OR REPLACE FUNCTION public.plus_set_completion_state(
  p_addon_id text,
  p_section_id text,
  p_completed boolean,
  p_evidence jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
BEGIN
  IF NOT public.has_plus_admin() THEN
    RAISE EXCEPTION 'plus_set_completion_state: plus_admin required';
  END IF;

  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'plus_set_completion_state: no tenant context';
  END IF;

  INSERT INTO public.plus_completion_states (tenant_id, addon_id, section_id, completed, completed_at, evidence)
  VALUES (
    v_tenant_id,
    p_addon_id,
    p_section_id,
    p_completed,
    CASE WHEN p_completed THEN now() ELSE NULL END,
    p_evidence
  )
  ON CONFLICT (tenant_id, addon_id, section_id)
  DO UPDATE SET
    completed = EXCLUDED.completed,
    completed_at = CASE WHEN EXCLUDED.completed THEN now() ELSE NULL END,
    evidence = EXCLUDED.evidence,
    updated_at = now();
END;
$$;

GRANT EXECUTE ON FUNCTION public.plus_set_completion_state(text, text, boolean, jsonb) TO authenticated;
