CREATE OR REPLACE FUNCTION public.get_current_legal_document(
  p_jurisdiction_code text,
  p_document_kind text,
  p_locale text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_doc_id uuid;
  v_version_id uuid;
  v_default_locale text;
  v_locale_row record;
  v_result jsonb;
BEGIN
  SELECT ld.id, lj.default_locale
  INTO v_doc_id, v_default_locale
  FROM legal.legal_documents AS ld
  JOIN legal.legal_jurisdictions AS lj
    ON lj.code = ld.jurisdiction_code
  WHERE ld.jurisdiction_code = p_jurisdiction_code
    AND ld.document_kind::text = p_document_kind
    AND ld.is_active = true
  LIMIT 1;

  IF v_doc_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT ldv.id
  INTO v_version_id
  FROM legal.legal_document_versions AS ldv
  WHERE ldv.legal_document_id = v_doc_id
    AND ldv.is_current = true
    AND ldv.status = 'published'
  LIMIT 1;

  IF v_version_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT ldl.id, ldl.locale, ldl.title, ldl.summary, ldl.content_markdown, ldl.status
  INTO v_locale_row
  FROM legal.legal_document_locales AS ldl
  WHERE ldl.legal_document_version_id = v_version_id
    AND ldl.status = 'published'
    AND ldl.locale IN (p_locale, v_default_locale, 'en', 'de')
  ORDER BY CASE
    WHEN ldl.locale = p_locale THEN 1
    WHEN ldl.locale = v_default_locale THEN 2
    WHEN ldl.locale = 'en' THEN 3
    WHEN ldl.locale = 'de' THEN 4
    ELSE 5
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
    'version_id', v_version_id,
    'jurisdiction_code', p_jurisdiction_code,
    'document_kind', p_document_kind
  );
  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_current_legal_document(text, text, text) TO anon, authenticated, service_role;
