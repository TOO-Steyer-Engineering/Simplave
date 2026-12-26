BEGIN;

CREATE INDEX IF NOT EXISTS audit_log_managed_user_lookup_idx
  ON public.audit_log (tenant_id, entity_key, entity_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.revoke_auth_user_sessions(p_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM auth.sessions WHERE user_id = p_user_id;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_auth_user_sessions(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_auth_user_sessions(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.revoke_auth_user_sessions(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_auth_user_sessions(uuid) TO service_role;

COMMIT;
