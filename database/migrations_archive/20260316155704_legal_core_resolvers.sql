-- =====================================================
-- LEGAL CORE: Resolver RPCs (in public for Supabase RPC)
-- Module: legal_compliance
-- Spec: easy_erp_legal_compliance_initial_cursor_spec.json
-- =====================================================

-- getCurrentLegalDocumentByType(documentType, locale, surface)
-- Returns current published locale content with fallback: locale -> en -> de
CREATE OR REPLACE FUNCTION public.get_current_legal_document_by_type(
  p_document_type text,
  p_locale text,
  p_surface text DEFAULT 'settings'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_locale text;
  v_result jsonb;
  v_doc_id uuid;
  v_version_id uuid;
  v_locale_row record;
BEGIN
  SELECT id INTO v_doc_id
  FROM legal.legal_documents
  WHERE document_type::text = p_document_type
  AND is_active = true;

  IF v_doc_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT id INTO v_version_id
  FROM legal.legal_document_versions
  WHERE legal_document_id = v_doc_id
  AND is_current = true
  AND status = 'published';

  IF v_version_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Preferred: requested locale, then en, then de
  SELECT id, locale, title, summary, content_markdown, status
  INTO v_locale_row
  FROM legal.legal_document_locales
  WHERE legal_document_version_id = v_version_id
  AND status = 'published'
  AND locale IN (p_locale, 'en', 'de')
  ORDER BY CASE
    WHEN locale = p_locale THEN 1
    WHEN locale = 'en' THEN 2
    WHEN locale = 'de' THEN 3
    ELSE 4
  END
  LIMIT 1;

  IF v_locale_row.id IS NULL THEN
    RETURN NULL;
  END IF;

  v_result := jsonb_build_object(
    'id', v_locale_row.id,
    'locale', v_locale_row.locale,
    'title', v_locale_row.title,
    'summary', v_locale_row.summary,
    'content_markdown', v_locale_row.content_markdown,
    'status', v_locale_row.status,
    'version_id', v_version_id
  );
  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_current_legal_document_by_type(text, text, text) TO anon, authenticated, service_role;

-- listLegalDocumentsForFooter(locale, surface)
CREATE OR REPLACE FUNCTION public.list_legal_documents_for_footer(
  p_locale text DEFAULT 'de',
  p_surface text DEFAULT 'settings'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'slug', ld.slug,
      'document_type', ld.document_type::text,
      'label_key', 'legal.footer.' || ld.document_type::text,
      'sort_order', ld.sort_order
    )
    ORDER BY ld.sort_order
  ) INTO v_result
  FROM legal.legal_documents ld
  WHERE ld.is_active = true
  AND ld.visibility_mode IN ('public', 'both');

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_legal_documents_for_footer(text, text) TO anon, authenticated, service_role;

-- mustAcceptCurrentVersion(userId, documentType)
-- Returns { must_accept: boolean, version_id: uuid, document_type: text } or null
CREATE OR REPLACE FUNCTION public.must_accept_current_version(
  p_user_id uuid,
  p_document_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_doc record;
  v_has_acceptance boolean;
BEGIN
  SELECT ld.id, ld.acceptance_requirement_mode, ldv.id AS version_id
  INTO v_doc
  FROM legal.legal_documents ld
  JOIN legal.legal_document_versions ldv ON ldv.legal_document_id = ld.id AND ldv.is_current AND ldv.status = 'published'
  WHERE ld.document_type::text = p_document_type
  AND ld.is_active
  AND ld.acceptance_requirement_mode != 'none';

  IF v_doc.id IS NULL THEN
    RETURN jsonb_build_object('must_accept', false, 'version_id', null, 'document_type', p_document_type);
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM legal.legal_acceptance_events
    WHERE user_id = p_user_id
    AND legal_document_version_id = v_doc.version_id
  ) INTO v_has_acceptance;

  RETURN jsonb_build_object(
    'must_accept', NOT v_has_acceptance,
    'version_id', v_doc.version_id,
    'document_type', p_document_type,
    'acceptance_requirement_mode', v_doc.acceptance_requirement_mode::text
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.must_accept_current_version(uuid, text) TO authenticated, service_role;

-- recordLegalAcceptance(userId, tenantId, documentVersionId, locale, surface)
-- Idempotent: no duplicate for same userId + documentVersionId
CREATE OR REPLACE FUNCTION public.record_legal_acceptance(
  p_user_id uuid,
  p_tenant_id uuid,
  p_document_version_id uuid,
  p_locale text,
  p_surface text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_existing_id uuid;
  v_new_id uuid;
BEGIN
  SELECT id INTO v_existing_id
  FROM legal.legal_acceptance_events
  WHERE user_id = p_user_id
  AND legal_document_version_id = p_document_version_id
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RETURN v_existing_id;
  END IF;

  INSERT INTO legal.legal_acceptance_events (
    user_id, tenant_id, legal_document_version_id, locale, acceptance_surface
  ) VALUES (
    p_user_id, p_tenant_id, p_document_version_id, p_locale,
    CASE p_surface
      WHEN 'login_blocking' THEN 'login_blocking'::legal.acceptance_surface
      WHEN 'signup' THEN 'signup'::legal.acceptance_surface
      WHEN 'admin_preview' THEN 'admin_preview'::legal.acceptance_surface
      WHEN 'manual' THEN 'manual'::legal.acceptance_surface
      ELSE 'settings'::legal.acceptance_surface
    END
  )
  RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_legal_acceptance(uuid, uuid, uuid, text, text) TO authenticated, service_role;
