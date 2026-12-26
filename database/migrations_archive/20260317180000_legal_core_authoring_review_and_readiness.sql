-- =====================================================
-- LEGAL CORE: Authoring, Review & Release Readiness
-- Module: legal_p12_authoring_acceptance_release_readiness
-- Spec: easy_erp_p1_2_legal_authoring_acceptance_release_readiness_cursor_spec.json
-- =====================================================

-- legal_document_versions: Review-Metadaten, Placeholder-Flags
ALTER TABLE legal.legal_document_versions
  ADD COLUMN IF NOT EXISTS reviewed_by uuid,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS contains_placeholder_content boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS authoring_status_note text;

-- Fix existing: status=published requires change_summary
UPDATE legal.legal_document_versions
SET change_summary = COALESCE(change_summary, 'Initial release')
WHERE status = 'published' AND (change_summary IS NULL OR trim(change_summary) = '');

-- Constraint: status=published erfordert non-empty change_summary
ALTER TABLE legal.legal_document_versions
  DROP CONSTRAINT IF EXISTS chk_legal_doc_versions_change_summary_published;
ALTER TABLE legal.legal_document_versions
  ADD CONSTRAINT chk_legal_doc_versions_change_summary_published
  CHECK (
    (status <> 'published') OR (change_summary IS NOT NULL AND trim(change_summary) <> '')
  );

-- legal_document_locales: Placeholder-Flags, Review-Note
ALTER TABLE legal.legal_document_locales
  ADD COLUMN IF NOT EXISTS contains_placeholder_content boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS review_note text;

-- third_party_notices: source_type, is_placeholder
ALTER TABLE legal.third_party_notices
  ADD COLUMN IF NOT EXISTS source_type text,
  ADD COLUMN IF NOT EXISTS is_placeholder boolean NOT NULL DEFAULT false;

-- RPC: mark_legal_document_version_for_review
CREATE OR REPLACE FUNCTION public.mark_legal_document_version_for_review(
  p_version_id uuid,
  p_review_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_status text;
BEGIN
  SELECT status::text INTO v_status
  FROM legal.legal_document_versions
  WHERE id = p_version_id;

  IF v_status IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'version_not_found');
  END IF;

  IF v_status <> 'draft' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'only_draft_can_move_to_review');
  END IF;

  UPDATE legal.legal_document_versions
  SET status = 'review'::legal.document_status,
      authoring_status_note = COALESCE(p_review_note, authoring_status_note)
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true, 'version_id', p_version_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_legal_document_version_for_review(uuid, text) TO authenticated, service_role;

-- RPC: approve_legal_document_version_review
CREATE OR REPLACE FUNCTION public.approve_legal_document_version_review(
  p_version_id uuid,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_status text;
BEGIN
  SELECT status::text INTO v_status
  FROM legal.legal_document_versions
  WHERE id = p_version_id;

  IF v_status IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'version_not_found');
  END IF;

  IF v_status NOT IN ('draft', 'review') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'version_not_in_review');
  END IF;

  UPDATE legal.legal_document_versions
  SET reviewed_by = p_user_id,
      reviewed_at = now()
  WHERE id = p_version_id;

  RETURN jsonb_build_object('ok', true, 'version_id', p_version_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.approve_legal_document_version_review(uuid, uuid) TO authenticated, service_role;
