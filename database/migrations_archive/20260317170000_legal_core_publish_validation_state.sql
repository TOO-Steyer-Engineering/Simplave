-- =====================================================
-- LEGAL CORE: Publish Validation State
-- Module: legal_p11_jurisdiction_publish_validation_admin_exposure
-- Spec: easy_erp_p1_1_jurisdiction_publish_validation_admin_exposure_cursor_spec.json
-- =====================================================

-- Ensure publish_check_result, published_by, archived_by exist (from refactor)
ALTER TABLE legal.legal_document_versions
  ADD COLUMN IF NOT EXISTS publish_check_result jsonb,
  ADD COLUMN IF NOT EXISTS published_by uuid,
  ADD COLUMN IF NOT EXISTS archived_by uuid;

-- Fix existing rows: status=published requires published_at
UPDATE legal.legal_document_versions
SET published_at = COALESCE(published_at, created_at)
WHERE status = 'published' AND published_at IS NULL;

-- Constraint: status=published erfordert published_at not null
ALTER TABLE legal.legal_document_versions
  DROP CONSTRAINT IF EXISTS chk_legal_doc_versions_published_at;
ALTER TABLE legal.legal_document_versions
  ADD CONSTRAINT chk_legal_doc_versions_published_at
  CHECK (
    (status <> 'published') OR (published_at IS NOT NULL)
  );

-- Fix existing rows: is_current only allowed when status=published
UPDATE legal.legal_document_versions
SET is_current = false
WHERE is_current = true AND status <> 'published';

-- Constraint: is_current=true nur bei status=published
ALTER TABLE legal.legal_document_versions
  DROP CONSTRAINT IF EXISTS chk_legal_doc_versions_is_current_published;
ALTER TABLE legal.legal_document_versions
  ADD CONSTRAINT chk_legal_doc_versions_is_current_published
  CHECK (
    (NOT is_current) OR (status = 'published')
  );

-- ─────────────────────────────────────────────────────
-- RPC: publish_legal_document_version
-- Erfordert vorherige Validierung; setzt published_at, published_by, publish_check_result
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.publish_legal_document_version(
  p_version_id uuid,
  p_user_id uuid,
  p_publish_check_result jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_doc_id uuid;
  v_jurisdiction text;
  v_document_kind text;
  v_result jsonb;
BEGIN
  SELECT ldv.legal_document_id, ldv.jurisdiction_code, ld.document_kind::text
  INTO v_doc_id, v_jurisdiction, v_document_kind
  FROM legal.legal_document_versions ldv
  JOIN legal.legal_documents ld ON ld.id = ldv.legal_document_id
  WHERE ldv.id = p_version_id;

  IF v_doc_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'version_not_found');
  END IF;

  IF (p_publish_check_result->>'isPublishable')::boolean IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'error', 'validation_failed', 'result', p_publish_check_result);
  END IF;

  -- Unset previous current
  UPDATE legal.legal_document_versions
  SET is_current = false
  WHERE legal_document_id = v_doc_id AND is_current = true;

  -- Publish new version
  UPDATE legal.legal_document_versions
  SET
    status = 'published'::legal.document_status,
    is_current = true,
    published_at = now(),
    published_by = p_user_id,
    publish_check_result = p_publish_check_result
  WHERE id = p_version_id;

  v_result := jsonb_build_object(
    'ok', true,
    'version_id', p_version_id,
    'published_at', now()
  );
  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.publish_legal_document_version(uuid, uuid, jsonb) TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- RPC: archive_legal_document_version
-- Setzt archived_by; blockiert wenn einzige current published Version
-- ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.archive_legal_document_version(
  p_version_id uuid,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_doc_id uuid;
  v_is_current boolean;
  v_status text;
  v_other_published int;
BEGIN
  SELECT legal_document_id, is_current, status::text
  INTO v_doc_id, v_is_current, v_status
  FROM legal.legal_document_versions
  WHERE id = p_version_id;

  IF v_doc_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'version_not_found');
  END IF;

  IF v_is_current AND v_status = 'published' THEN
    SELECT count(*) INTO v_other_published
    FROM legal.legal_document_versions
    WHERE legal_document_id = v_doc_id
    AND id <> p_version_id
    AND status = 'published';
    IF v_other_published = 0 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'cannot_archive_only_published');
    END IF;
  END IF;

  UPDATE legal.legal_document_versions
  SET
    status = 'archived'::legal.document_status,
    is_current = false,
    archived_by = p_user_id
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true, 'version_id', p_version_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.archive_legal_document_version(uuid, uuid) TO authenticated, service_role;

-- RPC: store_publish_check_result – für Audit bei fehlgeschlagener Validierung
CREATE OR REPLACE FUNCTION public.store_publish_check_result(
  p_version_id uuid,
  p_publish_check_result jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
BEGIN
  UPDATE legal.legal_document_versions
  SET publish_check_result = p_publish_check_result
  WHERE id = p_version_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.store_publish_check_result(uuid, jsonb) TO authenticated, service_role;
