-- =====================================================
-- LEGAL CORE: Jurisdiction-aware Resolvers
-- Module: legal_multijurisdiction_hardening
-- Spec: easy_erp_p1_multijurisdiction_legal_profiles_cursor_spec.json
-- =====================================================

-- resolve_effective_jurisdiction(tenant_id, company_country_code, locale)
-- Reihenfolge: tenant_legal_profiles → company_country_code → default_locale_to_jurisdiction → Fallback GB/DE
CREATE OR REPLACE FUNCTION public.resolve_effective_jurisdiction(
  p_tenant_id uuid,
  p_company_country_code text,
  p_locale text
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_jurisdiction text;
  v_supported text[] := ARRAY['DE','AT','CH','GB','ES','FR','IT','NL','PL','RU'];
BEGIN
  -- 1. tenant_legal_profiles
  IF p_tenant_id IS NOT NULL THEN
    SELECT jurisdiction_code INTO v_jurisdiction
    FROM legal.tenant_legal_profiles
    WHERE tenant_id = p_tenant_id;
    IF v_jurisdiction IS NOT NULL THEN
      RETURN v_jurisdiction;
    END IF;
  END IF;

  -- 2. company_country_code (uppercase, supported)
  IF p_company_country_code IS NOT NULL AND upper(trim(p_company_country_code)) = ANY(v_supported) THEN
    RETURN upper(trim(p_company_country_code));
  END IF;

  -- 3. default_locale_to_jurisdiction
  v_jurisdiction := CASE lower(trim(coalesce(p_locale, 'en')))
    WHEN 'de' THEN 'DE'
    WHEN 'en' THEN 'GB'
    WHEN 'es' THEN 'ES'
    WHEN 'fr' THEN 'FR'
    WHEN 'it' THEN 'IT'
    WHEN 'nl' THEN 'NL'
    WHEN 'pl' THEN 'PL'
    WHEN 'ru' THEN 'RU'
    ELSE NULL
  END;

  IF v_jurisdiction IS NOT NULL THEN
    RETURN v_jurisdiction;
  END IF;

  -- 4. Fallback: en->GB, sonst DE
  IF lower(trim(coalesce(p_locale, ''))) = 'en' THEN
    RETURN 'GB';
  END IF;
  RETURN 'DE';
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_effective_jurisdiction(uuid, text, text) TO anon, authenticated, service_role;

-- get_current_legal_document(jurisdiction_code, document_kind, locale)
-- Returns current published locale content with fallback: locale -> jurisdiction.default_locale -> en -> de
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
  SELECT id, default_locale INTO v_doc_id, v_default_locale
  FROM legal.legal_documents ld
  JOIN legal.legal_jurisdictions lj ON lj.code = ld.jurisdiction_code
  WHERE ld.jurisdiction_code = p_jurisdiction_code
  AND ld.document_kind::text = p_document_kind
  AND ld.is_active = true;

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

  -- Preferred: requested locale, then jurisdiction default, then en, then de
  SELECT id, locale, title, summary, content_markdown, status
  INTO v_locale_row
  FROM legal.legal_document_locales
  WHERE legal_document_version_id = v_version_id
  AND status = 'published'
  AND locale IN (p_locale, v_default_locale, 'en', 'de')
  ORDER BY CASE
    WHEN locale = p_locale THEN 1
    WHEN locale = v_default_locale THEN 2
    WHEN locale = 'en' THEN 3
    WHEN locale = 'de' THEN 4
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

-- list_legal_documents_for_footer(locale, surface, jurisdiction_code)
-- Returns footer links with jurisdiction-specific labels from legal_glossary_entries
-- If p_jurisdiction_code is null, resolves from locale via default_locale_to_jurisdiction
CREATE OR REPLACE FUNCTION public.list_legal_documents_for_footer(
  p_locale text DEFAULT 'de',
  p_surface text DEFAULT 'settings',
  p_jurisdiction_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_result jsonb;
  v_locale text;
  v_jurisdiction text;
BEGIN
  v_jurisdiction := COALESCE(p_jurisdiction_code, public.resolve_effective_jurisdiction(NULL, NULL, p_locale));
  v_locale := COALESCE(
    (SELECT default_locale FROM legal.legal_jurisdictions WHERE code = v_jurisdiction),
    p_locale
  );

  SELECT jsonb_agg(
    jsonb_build_object(
      'slug', ld.slug,
      'document_type', ld.document_type::text,
      'document_kind', ld.document_kind::text,
      'label_key', 'legal.footer.' || ld.document_type::text,
      'label', COALESCE(
        (SELECT ge.label FROM legal.legal_glossary_entries ge
         WHERE ge.jurisdiction_code = v_jurisdiction
         AND ge.locale = v_locale
         AND ge.glossary_key = ld.document_kind::text
         LIMIT 1),
        ld.document_type::text
      ),
      'sort_order', ld.sort_order
    )
    ORDER BY ld.sort_order
  ) INTO v_result
  FROM legal.legal_documents ld
  WHERE ld.jurisdiction_code = v_jurisdiction
  AND ld.is_active = true
  AND ld.visibility_mode IN ('public', 'both');

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_legal_documents_for_footer(text, text, text) TO anon, authenticated, service_role;

-- Backward compat: update get_current_legal_document_by_type to use jurisdiction resolution
-- Maps document_type (imprint, privacy, etc.) to document_kind and resolves jurisdiction from locale
CREATE OR REPLACE FUNCTION public.get_current_legal_document_by_type(
  p_document_type text,
  p_locale text,
  p_surface text DEFAULT 'settings'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = legal, public
AS $$
DECLARE
  v_jurisdiction text;
  v_document_kind text;
BEGIN
  v_jurisdiction := public.resolve_effective_jurisdiction(NULL, NULL, p_locale);
  v_document_kind := CASE p_document_type
    WHEN 'imprint' THEN 'legal_notice'
    WHEN 'privacy' THEN 'privacy_notice'
    WHEN 'about' THEN 'about'
    WHEN 'terms' THEN 'terms'
    WHEN 'licenses' THEN 'licenses'
    WHEN 'accessibility' THEN 'accessibility'
    WHEN 'security' THEN 'security'
    ELSE p_document_type
  END;
  RETURN public.get_current_legal_document(v_jurisdiction, v_document_kind, p_locale);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_current_legal_document_by_type(text, text, text) TO anon, authenticated, service_role;
