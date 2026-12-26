-- SDLWC: db-lint Warnungen Legal-RPCs (ungenutzte Parameter/Variablen)
-- Signaturen unverändert. Siehe Report zu 2-Arg vs. 3-Arg list_legal_documents_for_footer.

begin;

-- Zwei Overloads: (text, text) aus 20260316155704 — p_locale/p_surface im Körper bisher ungenutzt.
create or replace function public.list_legal_documents_for_footer(
  p_locale text default 'de',
  p_surface text default 'settings'
)
returns jsonb
language plpgsql
security definer
set search_path = legal, public
as $$
declare
  v_result jsonb;
begin
  perform coalesce(p_locale, '') || coalesce(p_surface, '');

  select jsonb_agg(
    jsonb_build_object(
      'slug', ld.slug,
      'document_type', ld.document_type::text,
      'label_key', 'legal.footer.' || ld.document_type::text,
      'sort_order', ld.sort_order
    )
    order by ld.sort_order
  ) into v_result
  from legal.legal_documents ld
  where ld.is_active = true
  and ld.visibility_mode in ('public', 'both');

  return coalesce(v_result, '[]'::jsonb);
end;
$$;

grant execute on function public.list_legal_documents_for_footer(text, text) to anon, authenticated, service_role;

-- (text, text, text) aus 20260317163700 — p_surface im Körper bisher ungenutzt (p_locale wird verwendet).
create or replace function public.list_legal_documents_for_footer(
  p_locale text default 'de',
  p_surface text default 'settings',
  p_jurisdiction_code text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = legal, public
as $$
declare
  v_result jsonb;
  v_locale text;
  v_jurisdiction text;
begin
  perform coalesce(p_surface, '');

  v_jurisdiction := coalesce(p_jurisdiction_code, public.resolve_effective_jurisdiction(null, null, p_locale));
  v_locale := coalesce(
    (select default_locale from legal.legal_jurisdictions where code = v_jurisdiction),
    p_locale
  );

  select jsonb_agg(
    jsonb_build_object(
      'slug', ld.slug,
      'document_type', ld.document_type::text,
      'document_kind', ld.document_kind::text,
      'label_key', 'legal.footer.' || ld.document_type::text,
      'label', coalesce(
        (select ge.label from legal.legal_glossary_entries ge
         where ge.jurisdiction_code = v_jurisdiction
         and ge.locale = v_locale
         and ge.glossary_key = ld.document_kind::text
         limit 1),
        ld.document_type::text
      ),
      'sort_order', ld.sort_order
    )
    order by ld.sort_order
  ) into v_result
  from legal.legal_documents ld
  where ld.jurisdiction_code = v_jurisdiction
  and ld.is_active = true
  and ld.visibility_mode in ('public', 'both');

  return coalesce(v_result, '[]'::jsonb);
end;
$$;

grant execute on function public.list_legal_documents_for_footer(text, text, text) to anon, authenticated, service_role;

-- p_surface bisher ungenutzt (20260317163700 ersetzt 20260316155704 bei gleicher Signatur).
create or replace function public.get_current_legal_document_by_type(
  p_document_type text,
  p_locale text,
  p_surface text default 'settings'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = legal, public
as $$
declare
  v_jurisdiction text;
  v_document_kind text;
begin
  perform coalesce(p_surface, '');

  v_jurisdiction := public.resolve_effective_jurisdiction(null, null, p_locale);
  v_document_kind := case p_document_type
    when 'imprint' then 'legal_notice'
    when 'privacy' then 'privacy_notice'
    when 'about' then 'about'
    when 'terms' then 'terms'
    when 'licenses' then 'licenses'
    when 'accessibility' then 'accessibility'
    when 'security' then 'security'
    else p_document_type
  end;
  return public.get_current_legal_document(v_jurisdiction, v_document_kind, p_locale);
end;
$$;

grant execute on function public.get_current_legal_document_by_type(text, text, text) to anon, authenticated, service_role;

-- v_jurisdiction / v_document_kind aus SELECT nie gelesen (20260317170000).
create or replace function public.publish_legal_document_version(
  p_version_id uuid,
  p_user_id uuid,
  p_publish_check_result jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = legal, public
as $$
declare
  v_doc_id uuid;
  v_result jsonb;
begin
  select legal_document_id
  into v_doc_id
  from legal.legal_document_versions
  where id = p_version_id;

  if v_doc_id is null then
    return jsonb_build_object('ok', false, 'error', 'version_not_found');
  end if;

  if (p_publish_check_result->>'isPublishable')::boolean is not true then
    return jsonb_build_object('ok', false, 'error', 'validation_failed', 'result', p_publish_check_result);
  end if;

  update legal.legal_document_versions
  set is_current = false
  where legal_document_id = v_doc_id and is_current = true;

  update legal.legal_document_versions
  set
    status = 'published'::legal.document_status,
    is_current = true,
    published_at = now(),
    published_by = p_user_id,
    publish_check_result = p_publish_check_result
  where id = p_version_id;

  v_result := jsonb_build_object(
    'ok', true,
    'version_id', p_version_id,
    'published_at', now()
  );
  return v_result;
end;
$$;

grant execute on function public.publish_legal_document_version(uuid, uuid, jsonb) to authenticated, service_role;

commit;
